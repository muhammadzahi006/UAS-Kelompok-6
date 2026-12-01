import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  fulfillMidtransOrder,
  getMidtransTransactionStatus,
  isMidtransSuccessStatus,
  MidtransItemType,
} from "@/lib/midtrans";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
    if (!orderId) {
      return NextResponse.json({ error: "orderId wajib diisi." }, { status: 400 });
    }

    let tx;
    try {
      tx = await getMidtransTransactionStatus(orderId);
    } catch (err) {
      return NextResponse.json({
        status: "NOT_STARTED",
        orderId,
        message:
          err instanceof Error
            ? err.message
            : "Transaksi belum dipilih metodenya atau belum tercatat di Midtrans.",
      });
    }

    const itemType = tx.custom_field1 as MidtransItemType | undefined;
    const itemId = tx.custom_field2;
    const txUserId = tx.custom_field3;

    if (!itemType || !itemId || txUserId !== user.id) {
      return NextResponse.json(
        { error: "Transaksi tidak cocok dengan akun Anda." },
        { status: 403 }
      );
    }

    if (!isMidtransSuccessStatus(tx.transaction_status, tx.fraud_status)) {
      const normalized = tx.transaction_status.toUpperCase();
      if (
        tx.transaction_status === "cancel" ||
        tx.transaction_status === "expire" ||
        tx.transaction_status === "deny"
      ) {
        if (itemType === "QUIZ") {
          await prisma.quizPurchase.updateMany({
            where: { userId: user.id, quizId: itemId, status: "PENDING" },
            data: { status: "REJECTED" },
          });
        } else if (itemType === "COURSE") {
          await prisma.coursePurchase.updateMany({
            where: { userId: user.id, courseId: itemId, status: "PENDING" },
            data: { status: "REJECTED" },
          });
        }
      }

      const messageMap: Record<string, string> = {
        PENDING: "Pembayaran masih menunggu diselesaikan (Pending).",
        EXPIRE: "Batas waktu pembayaran sudah habis (Expired). Silakan buat transaksi baru.",
        CANCEL: "Pembayaran telah dibatalkan.",
        DENY: "Pembayaran ditolak oleh penyedia pembayaran.",
      };

      return NextResponse.json({
        status: normalized,
        orderId: tx.order_id,
        paymentType: tx.payment_type || null,
        message: messageMap[normalized] || `Status pembayaran: ${normalized}`,
      });
    }

    await fulfillMidtransOrder({
      itemType,
      itemId,
      userId: user.id,
      orderId: tx.order_id,
      grossAmount: Number(tx.gross_amount) || 0,
      paymentType: tx.payment_type,
    });

    return NextResponse.json({
      status: "PAID",
      itemType,
      itemId,
      orderId: tx.order_id,
      paymentType: tx.payment_type || null,
      message: "Pembayaran berhasil diverifikasi dan lunas!",
    });
  } catch (error) {
    console.error("POST /api/midtrans/verify error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memverifikasi transaksi Midtrans.",
      },
      { status: 500 }
    );
  }
}
