import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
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

    const tx = await getMidtransTransactionStatus(orderId);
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
      return NextResponse.json({
        status: tx.transaction_status.toUpperCase(),
        message: "Pembayaran masih diproses atau belum selesai.",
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
