import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { LIGEYALMA_PLANS } from "@/lib/senegal";
import { getAppSettings } from "@/lib/quotas";

const paymentSchema = z.object({
  planCode: z.enum(["TALENT_1000", "PARTICULIER_1000", "ENTREPRISE_5000"]),
  provider: z.enum(["WAVE", "ORANGE_MONEY", "YAS_FREE", "PAYTECH_FREE_API"]),
  phone: z.string().min(8, "Numéro de téléphone Sénégal requis (ex: 77 123 45 67)"),
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ payments: [] });
    }

    const payments = await prisma.payment.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ payments });
  } catch (error) {
    console.error("GET /api/payments error:", error);
    return NextResponse.json({ error: "Erreur chargement paiements" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Connectez-vous pour effectuer un paiement" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Données de paiement invalides" },
        { status: 400 }
      );
    }

    const plan = LIGEYALMA_PLANS.find((p) => p.code === parsed.data.planCode);
    if (!plan) {
      return NextResponse.json({ error: "Forfait inconnu" }, { status: 400 });
    }

    const settings = await getAppSettings();
    const livePriceFcfa =
      plan.code === "TALENT_1000"
        ? settings.priceTalentFcfa
        : plan.code === "PARTICULIER_1000"
        ? settings.priceParticulierFcfa
        : settings.priceEntrepriseFcfa;

    const refSuffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    const reference = `LIG-SN-${Date.now().toString().slice(-5)}-${refSuffix}`;

    // Optional live PayTech / PayDunya free-tier gateway hook if merchant keys are configured
    const paytechApiKey = process.env.PAYTECH_API_KEY;
    const paytechApiSecret = process.env.PAYTECH_API_SECRET;
    let checkoutUrl: string | null = null;

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    if (
      parsed.data.provider === "PAYTECH_FREE_API" &&
      paytechApiKey &&
      paytechApiSecret
    ) {
      try {
        const ptRes = await fetch("https://paytech.sn/api/payment/request-payment", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            API_KEY: paytechApiKey,
            API_SECRET: paytechApiSecret,
          },
          body: JSON.stringify({
            item_name: plan.name,
            item_price: livePriceFcfa,
            currency: "XOF",
            ref_command: reference,
            command_name: `Ligéyalma — ${plan.name}`,
            env: process.env.PAYTECH_ENV || "test",
            ipn_url: `${appUrl}/api/payments/webhook`,
            success_url: `${appUrl}/paiement?plan=${plan.code}&status=success`,
            cancel_url: `${appUrl}/paiement?plan=${plan.code}&status=cancel`,
          }),
        });
        if (ptRes.ok) {
          const ptData = (await ptRes.json()) as { redirect_url?: string };
          checkoutUrl = ptData.redirect_url || null;
        }
      } catch {
        // Fall back seamlessly to local instant sandbox confirmation
      }
    }

    const payment = await prisma.payment.create({
      data: {
        userId: user.id,
        reference,
        planCode: plan.code,
        planLabel: plan.name,
        amountFcfa: livePriceFcfa,
        provider: parsed.data.provider,
        phone: parsed.data.phone.trim(),
        status: checkoutUrl ? "PENDING" : "COMPLETED",
      },
    });

    // Activate plan immediately in free sandbox / direct mobile money confirmation mode
    if (!checkoutUrl) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          plan: plan.code,
          isVerified: true,
        },
      });
    }

    return NextResponse.json(
      {
        payment,
        checkoutUrl,
        mode: checkoutUrl ? "paytech_live" : "free_sandbox_direct",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/payments error:", error);
    return NextResponse.json({ error: "Erreur lors du paiement" }, { status: 500 });
  }
}
