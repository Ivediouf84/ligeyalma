import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { safeEqualStrings } from "@/lib/security";

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

/**
 * Webhook IPN gratuit pour PayTech.sn (Wave, Orange Money, Free/Yas Money).
 * PayTech appelle cette route en POST dès qu'un paiement mobile est réellement encaissé.
 */
export async function POST(req: Request) {
  try {
    const apiKey = process.env.PAYTECH_API_KEY;
    const apiSecret = process.env.PAYTECH_API_SECRET;
    if (!apiKey || !apiSecret) {
      return NextResponse.json(
        { error: "Passerelle IPN non configurée" },
        { status: 500 }
      );
    }

    const contentType = req.headers.get("content-type") || "";
    let payload: Record<string, string> = {};

    if (contentType.includes("application/json")) {
      payload = (await req.json()) as Record<string, string>;
    } else {
      const formData = await req.formData();
      formData.forEach((v, k) => {
        payload[k] = String(v);
      });
    }

    // Constant-time cryptographic verification (H-07)
    const expectedKeyHash = sha256(apiKey);
    const expectedSecretHash = sha256(apiSecret);

    if (
      !safeEqualStrings(payload.api_key_sha256, expectedKeyHash) ||
      !safeEqualStrings(payload.api_secret_sha256, expectedSecretHash)
    ) {
      return NextResponse.json({ error: "Signature IPN invalide" }, { status: 403 });
    }

    const refCommand = payload.ref_command?.trim();
    const typeEvent = payload.type_event?.trim();

    if (!refCommand || !typeEvent) {
      return NextResponse.json({ error: "Paramètres IPN manquants" }, { status: 400 });
    }

    const payment = await prisma.payment.findUnique({
      where: { reference: refCommand },
    });

    if (!payment) {
      return NextResponse.json({ error: "Transaction introuvable" }, { status: 404 });
    }

    // Idempotency guard: already finalized payments are never overwritten
    if (payment.status === "COMPLETED") {
      return NextResponse.json({ ok: true, idempotent: true });
    }

    if (typeEvent === "sale_complete") {
      // Verify paid amount & currency match server-side record (H-07)
      const paidPrice = Number(payload.item_price);
      const currency = (payload.currency || "XOF").toUpperCase();
      if (!Number.isFinite(paidPrice) || paidPrice !== payment.amountFcfa || currency !== "XOF") {
        console.error("PayTech IPN mismatch:", {
          refCommand,
          expected: payment.amountFcfa,
          received: paidPrice,
          currency,
        });
        return NextResponse.json({ error: "Montant ou devise incohérents" }, { status: 400 });
      }

      await prisma.$transaction([
        prisma.payment.update({
          where: { id: payment.id },
          data: { status: "COMPLETED" },
        }),
        prisma.user.update({
          where: { id: payment.userId },
          data: {
            plan: payment.planCode,
            isVerified: true,
          },
        }),
      ]);
    } else if (typeEvent === "sale_canceled" && payment.status === "PENDING") {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: "REFUNDED" },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/payments/webhook error:", error);
    return NextResponse.json({ error: "Erreur webhook paiement" }, { status: 500 });
  }
}
