import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  fulfillMidtransOrder,
  isMidtransSuccessStatus,
  MidtransItemType,
  verifyMidtransSignature,
} from "@/lib/midtrans";

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json().catch(() => ({}));
    const orderId = String(payload.order_id || "");
    const statusCode = String(payload.status_code || "");
    const grossAmount = String(payload.gross_amount || "");
    const signatureKey = String(payload.signature_key || "");
    const transactionStatus = String(payload.transaction_status || "");
    const fraudStatus = payload.fraud_status ? String(payload.fraud_status) : undefined;
    const paymentType = payload.payment_type ? String(payload.payment_type) : undefined;
    const itemType = payload.custom_field1 as MidtransItemType | undefined;
    const itemId = payload.custom_field2 ? String(payload.custom_field2) : "";
    const userId = payload.custom_field3 ? String(payload.custom_field3) : "";

    if (
      !verifyMidtransSignature({
        orderId,
        statusCode,
        grossAmount,
        signatureKey,
      })
    ) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
    }

    if (!itemType || !itemId || !userId) {
      return NextResponse.json({ received: true });
    }

    if (isMidtransSuccessStatus(transactionStatus, fraudStatus)) {
      await fulfillMidtransOrder({
        itemType,
        itemId,
        userId,
        orderId,
        grossAmount: Number(grossAmount) || 0,
        paymentType,
      });
    } else if (
      transactionStatus === "deny" ||
      transactionStatus === "cancel" ||
      transactionStatus === "expire"
    ) {
      if (itemType === "QUIZ") {
        await prisma.quizPurchase.updateMany({
          where: { userId, quizId: itemId, status: "PENDING" },
          data: { status: "REJECTED" },
        });
      } else if (itemType === "COURSE") {
        await prisma.coursePurchase.updateMany({
          where: { userId, courseId: itemId, status: "PENDING" },
          data: { status: "REJECTED" },
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("POST /api/midtrans/webhook error:", error);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
