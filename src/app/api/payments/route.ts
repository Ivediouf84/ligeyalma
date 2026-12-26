import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { LIGEYALMA_PLANS } from "@/lib/senegal";
import { getAppSettings } from "@/lib/quotas";
import {
  checkMaintenanceBlock,
  checkRateLimit,
  formatCanonicalPhone,
  getClientIp,
  isValidSenegalOrIntlPhone,
} from "@/lib/security";

const paymentSchema = z.object({
  planCode: z.enum(["TALENT_1000", "PARTICULIER_1000", "PASS_2000_5M", "ENTREPRISE_5000"]),
  provider: z.enum(["SASPAY", "WAVE", "ORANGE_MONEY", "YAS_FREE", "PAYTECH_FREE_API"]),
  phone: z.string().trim().min(8, "Numéro de téléphone Sénégal requis (ex: 77 123 45 67)").max(30),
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
      take: 50,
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

    const maintenanceMsg = await checkMaintenanceBlock(user);
    if (maintenanceMsg) {
      return NextResponse.json({ error: maintenanceMsg }, { status: 503 });
    }

    const rl = checkRateLimit(`pay:${user.id}:${getClientIp(req)}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop de tentatives de paiement. Réessayez dans quelques minutes." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données de paiement invalides" },
        { status: 400 }
      );
    }

    if (!isValidSenegalOrIntlPhone(parsed.data.phone)) {
      return NextResponse.json(
        { error: "Numéro de téléphone Mobile Money invalide." },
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
        : plan.code === "PASS_2000_5M"
        ? plan.priceFcfa
        : settings.priceEntrepriseFcfa;

    const refSuffix = crypto.randomBytes(4).toString("hex").toUpperCase();
    const reference = `LIG-SN-${Date.now().toString().slice(-6)}-${refSuffix}`;

    const saspayApiKey = process.env.SASPAY_API_KEY;
    const saspayBaseUrl = (process.env.SASPAY_BASE_URL || "https://api.saspay.me/api/v1").replace(
      /\/$/,
      ""
    );
    const paytechApiKey = process.env.PAYTECH_API_KEY;
    const paytechApiSecret = process.env.PAYTECH_API_SECRET;
    let checkoutUrl: string | null = null;
    let gatewayMode: "saspay_live" | "paytech_live" | "manual_verification_pending" =
      "manual_verification_pending";

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://ligeyalma.netlify.app").replace(
      /\/$/,
      ""
    );
    const canonicalPhone = formatCanonicalPhone(parsed.data.phone);

    if (parsed.data.provider === "SASPAY") {
      if (!saspayApiKey) {
        return NextResponse.json(
          {
            error:
              "La passerelle SasPay n'est pas encore activée (SASPAY_API_KEY manquante). Choisissez Wave ou Orange Money ci-dessous.",
          },
          { status: 503 }
        );
      }

      const customerEmail =
        user.email && user.email.includes("@") ? user.email : `client-${user.id}@ligeyalma.sn`;

      try {
        const spRes = await fetch(`${saspayBaseUrl}/checkout-sessions/`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${saspayApiKey}`,
            "Content-Type": "application/json",
            "Idempotency-Key": reference,
          },
          body: JSON.stringify({
            amount: livePriceFcfa.toFixed(2),
            currency: "XOF",
            description: `Ligéyalma — ${plan.name}`,
            customer_email: customerEmail,
            customer_name: user.fullName || "Client Ligéyalma",
            return_url: `${appUrl}/paiement?plan=${plan.code}&status=success&ref=${encodeURIComponent(reference)}&gateway=saspay`,
            cancel_url: `${appUrl}/paiement?plan=${plan.code}&status=cancel&ref=${encodeURIComponent(reference)}&gateway=saspay`,
            metadata: {
              ligeyalma_reference: reference,
              user_id: user.id,
              plan_code: plan.code,
              phone: canonicalPhone,
            },
          }),
          signal: AbortSignal.timeout(12_000),
        });

        const spData = (await spRes.json().catch(() => null)) as {
          checkout_url?: string;
          message?: string;
          error?: { message?: string };
          data?: { checkout_url?: string };
        } | null;

        if (!spRes.ok) {
          const detail =
            spData?.error?.message ||
            spData?.message ||
            "La passerelle SasPay est momentanément indisponible. Réessayez plus tard.";
          return NextResponse.json({ error: detail }, { status: 502 });
        }

        checkoutUrl = spData?.data?.checkout_url || spData?.checkout_url || null;
        if (!checkoutUrl) {
          return NextResponse.json(
            { error: "Impossible d'initialiser la session de paiement SasPay." },
            { status: 502 }
          );
        }
        gatewayMode = "saspay_live";
      } catch {
        return NextResponse.json(
          { error: "Erreur de connexion à la passerelle SasPay. Aucun montant débité." },
          { status: 502 }
        );
      }
    }

    if (parsed.data.provider === "PAYTECH_FREE_API") {
      if (!paytechApiKey || !paytechApiSecret) {
        return NextResponse.json(
          {
            error:
              "La passerelle PayTech n'est pas encore activée. Choisissez SasPay, Wave ou Orange Money.",
          },
          { status: 503 }
        );
      }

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
            env: process.env.PAYTECH_ENV || "prod",
            ipn_url: `${appUrl}/api/payments/webhook`,
            success_url: `${appUrl}/paiement?plan=${plan.code}&status=success&ref=${encodeURIComponent(reference)}`,
            cancel_url: `${appUrl}/paiement?plan=${plan.code}&status=cancel&ref=${encodeURIComponent(reference)}`,
          }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!ptRes.ok) {
          return NextResponse.json(
            { error: "La passerelle PayTech est momentanément indisponible. Réessayez plus tard." },
            { status: 502 }
          );
        }
        const ptData = (await ptRes.json()) as { redirect_url?: string };
        checkoutUrl = ptData.redirect_url || null;
        if (!checkoutUrl) {
          return NextResponse.json(
            { error: "Impossible d'initialiser le lien de paiement PayTech." },
            { status: 502 }
          );
        }
        gatewayMode = "paytech_live";
      } catch {
        return NextResponse.json(
          { error: "Erreur de connexion à la passerelle PayTech. Aucun montant débité." },
          { status: 502 }
        );
      }
    }

    // Security Fix C-02: NEVER auto-complete payments without verified webhook or Admin approval!
    const payment = await prisma.payment.create({
      data: {
        userId: user.id,
        reference,
        planCode: plan.code,
        planLabel: plan.name,
        amountFcfa: livePriceFcfa,
        provider: parsed.data.provider,
        phone: canonicalPhone,
        status: "PENDING",
      },
    });

    return NextResponse.json(
      {
        payment,
        checkoutUrl,
        mode: gatewayMode,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/payments error:", error);
    return NextResponse.json({ error: "Erreur lors du paiement" }, { status: 500 });
  }
}
