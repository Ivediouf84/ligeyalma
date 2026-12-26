import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

interface SasPayWebhookPayload {
  event?: string;
  data?: {
    id?: string;
    reference?: string;
    status?: string;
    amount?: string | number;
    currency?: string;
    metadata?: {
      ligeyalma_reference?: string;
      reference?: string;
      user_id?: string;
      plan_code?: string;
    };
  };
  metadata?: {
    ligeyalma_reference?: string;
    reference?: string;
  };
}

function timingSafeHexEquals(aHex: string, bHex: string): boolean {
  const cleanA = aHex.trim().toLowerCase().replace(/^sha256=/, "");
  const cleanB = bHex.trim().toLowerCase().replace(/^sha256=/, "");
  if (!cleanA || cleanA.length !== cleanB.length) return false;
  try {
    const bufA = Buffer.from(cleanA, "utf8");
    const bufB = Buffer.from(cleanB, "utf8");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    const webhookSecret = process.env.SASPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.error("SasPay webhook rejected: SASPAY_WEBHOOK_SECRET is not configured");
      return NextResponse.json({ error: "Webhook secret non configuré" }, { status: 503 });
    }

    const signatureHeader = req.headers.get("x-webhook-signature") || "";
    const timestampHeader = req.headers.get("x-webhook-timestamp") || "";
    const eventHeader = req.headers.get("x-webhook-event") || "";

    if (!signatureHeader || !timestampHeader) {
      return NextResponse.json({ error: "En-têtes de signature SasPay manquants" }, { status: 400 });
    }

    const timestampSeconds = Number.parseInt(timestampHeader, 10);
    if (!Number.isFinite(timestampSeconds)) {
      return NextResponse.json({ error: "Horodatage webhook invalide" }, { status: 400 });
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSeconds - timestampSeconds) > 300) {
      return NextResponse.json({ error: "Webhook expiré" }, { status: 400 });
    }

    const rawBody = await req.text();
    const signedPayload = `${timestampHeader}.${rawBody}`;
    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(signedPayload, "utf8")
      .digest("hex");

    if (!timingSafeHexEquals(signatureHeader, expectedSignature)) {
      return NextResponse.json({ error: "Signature SasPay invalide" }, { status: 401 });
    }

    let payload: SasPayWebhookPayload;
    try {
      payload = JSON.parse(rawBody) as SasPayWebhookPayload;
    } catch {
      return NextResponse.json({ error: "JSON webhook invalide" }, { status: 400 });
    }

    const eventType = String(payload.event || eventHeader || "").toLowerCase();
    const txStatus = String(payload.data?.status || "").toUpperCase();
    const ligeyalmaReference = String(
      payload.data?.metadata?.ligeyalma_reference ||
        payload.data?.metadata?.reference ||
        payload.metadata?.ligeyalma_reference ||
        payload.metadata?.reference ||
        payload.data?.reference ||
        ""
    ).trim();

    if (!ligeyalmaReference) {
      return NextResponse.json({ received: true, matched: false });
    }

    const payment = await prisma.payment.findUnique({
      where: { reference: ligeyalmaReference },
    });

    if (!payment) {
      return NextResponse.json({ received: true, matched: false });
    }

    const isSuccessEvent =
      eventType === "transaction.success" ||
      eventType === "checkout.session.completed" ||
      txStatus === "SUCCESS" ||
      txStatus === "COMPLETED" ||
      txStatus === "PAID";

    if (!isSuccessEvent) {
      return NextResponse.json({
        received: true,
        event: eventType || txStatus || "ignored",
        status: payment.status,
      });
    }

    const paidAmount = Number(payload.data?.amount ?? 0);
    const currency = String(payload.data?.currency || "XOF").toUpperCase();
    if (currency !== "XOF" || !Number.isFinite(paidAmount) || paidAmount + 0.01 < payment.amountFcfa) {
      return NextResponse.json(
        { error: "Montant ou devise SasPay incohérent" },
        { status: 400 }
      );
    }

    if (payment.status === "COMPLETED") {
      return NextResponse.json({
        received: true,
        alreadyCompleted: true,
        reference: payment.reference,
      });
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

    return NextResponse.json({
      received: true,
      status: "COMPLETED",
      reference: payment.reference,
      planCode: payment.planCode,
    });
  } catch (error) {
    console.error("POST /api/payments/saspay-webhook error:", error);
    return NextResponse.json({ error: "Erreur traitement webhook SasPay" }, { status: 500 });
  }
}
