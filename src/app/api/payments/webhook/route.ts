import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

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
        { error: "PAYTECH_API_KEY / PAYTECH_API_SECRET non configurées" },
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

    // Verify PayTech cryptographic authenticity
    const expectedKeyHash = sha256(apiKey);
    const expectedSecretHash = sha256(apiSecret);

    if (
      payload.api_key_sha256 !== expectedKeyHash ||
      payload.api_secret_sha256 !== expectedSecretHash
    ) {
      return NextResponse.json({ error: "Signature IPN invalide" }, { status: 403 });
    }

    const refCommand = payload.ref_command;
    const typeEvent = payload.type_event;

    if (!refCommand) {
      return NextResponse.json({ error: "ref_command manquant" }, { status: 400 });
    }

    const payment = await prisma.payment.findUnique({
      where: { reference: refCommand },
    });

    if (!payment) {
      return NextResponse.json({ error: "Transaction introuvable" }, { status: 404 });
    }

    if (typeEvent === "sale_complete") {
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
    } else if (typeEvent === "sale_canceled") {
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
