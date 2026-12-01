import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  cancelMidtransTransaction,
  fulfillMidtransOrder,
  getMidtransTransactionStatus,
  isMidtransSuccessStatus,
  MidtransItemType,
} from "@/lib/midtrans";

const CancelSchema = z.object({
  orderId: z.string().optional(),
  type: z.enum(["COURSE", "QUIZ"]),
  itemId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = CancelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data pembatalan tidak valid." }, { status: 400 });
    }

    const { orderId, type, itemId } = parsed.data;

    if (orderId) {
      try {
        const tx = await getMidtransTransactionStatus(orderId);
        if (tx.custom_field3 && tx.custom_field3 !== user.id) {
          return NextResponse.json(
            { error: "Transaksi tidak cocok dengan akun Anda." },
            { status: 403 }
          );
        }

        // Jika ternyata sudah dibayar, jangan dibatalkan — langsung aktifkan
        if (isMidtransSuccessStatus(tx.transaction_status, tx.fraud_status)) {
          await fulfillMidtransOrder({
            itemType: (tx.custom_field1 as MidtransItemType) || type,
            itemId: tx.custom_field2 || itemId,
            userId: user.id,
            orderId: tx.order_id,
            grossAmount: Number(tx.gross_amount) || 0,
            paymentType: tx.payment_type,
          });
          return NextResponse.json({
            alreadyPaid: true,
            message: "Pembayaran ternyata sudah lunas! Akses Anda sudah diaktifkan.",
          });
        }

        if (tx.transaction_status === "pending") {
          await cancelMidtransTransaction(orderId);
        }
      } catch {
        // Jika transaksi belum tercatat di Midtrans (user tutup Snap sebelum pilih metode), lanjut hapus state lokal
      }
    }

    if (type === "COURSE") {
      await prisma.coursePurchase.deleteMany({
        where: {
          userId: user.id,
          courseId: itemId,
          status: { in: ["PENDING", "REJECTED"] },
        },
      });
    } else if (type === "QUIZ") {
      await prisma.quizPurchase.deleteMany({
        where: {
          userId: user.id,
          quizId: itemId,
          status: { in: ["PENDING", "REJECTED"] },
        },
      });
    }

    return NextResponse.json({
      cancelled: true,
      message: "Pembayaran dibatalkan. Silakan pilih metode pembayaran baru.",
    });
  } catch (error) {
    console.error("POST /api/midtrans/cancel error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal membatalkan pembayaran.",
      },
      { status: 500 }
    );
  }
}
