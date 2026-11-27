import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { z } from "zod";

const PurchaseQuizSchema = z.object({
  paymentMethod: z.string().min(1).max(50).default("MANUAL_TRANSFER"),
  paymentNote: z.string().max(500).optional(),
  proofUrl: z.string().max(500).optional(),
  simulateInstantPay: z.boolean().optional().default(false),
});

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Login diperlukan" }, { status: 401 });
    }

    const quiz = await prisma.quiz.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        title: true,
        price: true,
        courseId: true,
      },
    });

    if (!quiz) {
      return NextResponse.json({ error: "Kuis tidak ditemukan" }, { status: 404 });
    }

    const purchase = await prisma.quizPurchase.findUnique({
      where: { userId_quizId: { userId: user.id, quizId: quiz.id } },
    });

    return NextResponse.json({ quiz, purchase });
  } catch (error) {
    console.error("GET /api/quizzes/[id]/purchase error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan server" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Login diperlukan" }, { status: 401 });
    }

    const quiz = await prisma.quiz.findUnique({
      where: { id: params.id },
      include: {
        course: { select: { id: true, title: true } },
      },
    });

    if (!quiz) {
      return NextResponse.json({ error: "Kuis tidak ditemukan" }, { status: 404 });
    }

    if (quiz.price <= 0) {
      return NextResponse.json(
        { error: "Kuis ini gratis dan tidak memerlukan pembayaran." },
        { status: 400 }
      );
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId: quiz.courseId } },
    });
    if (!enrollment) {
      return NextResponse.json(
        { error: "Daftar ke kursus terlebih dahulu sebelum membeli kuis." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = PurchaseQuizSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data pembayaran tidak valid", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { paymentMethod, paymentNote, proofUrl, simulateInstantPay } = parsed.data;

    const existing = await prisma.quizPurchase.findUnique({
      where: { userId_quizId: { userId: user.id, quizId: quiz.id } },
    });

    if (existing?.status === "PAID") {
      return NextResponse.json({
        message: "Pembayaran kuis ini sudah lunas.",
        purchase: existing,
      });
    }

    const status = simulateInstantPay ? "PAID" : "PENDING";
    const paidAt = simulateInstantPay ? new Date() : null;

    const purchase = await prisma.quizPurchase.upsert({
      where: { userId_quizId: { userId: user.id, quizId: quiz.id } },
      create: {
        userId: user.id,
        quizId: quiz.id,
        amount: quiz.price,
        status,
        paymentMethod: simulateInstantPay ? "SIMULASI_INSTAN" : paymentMethod,
        paymentNote: paymentNote || (simulateInstantPay ? "Simulasi pembayaran instan berhasil" : null),
        proofUrl: proofUrl || null,
        paidAt,
      },
      update: {
        amount: quiz.price,
        status,
        paymentMethod: simulateInstantPay ? "SIMULASI_INSTAN" : paymentMethod,
        paymentNote: paymentNote || (simulateInstantPay ? "Simulasi pembayaran instan berhasil" : null),
        proofUrl: proofUrl || null,
        paidAt,
      },
    });

    return NextResponse.json(
      {
        message: simulateInstantPay
          ? "Simulasi pembayaran berhasil! Kuis sekarang dapat diakses."
          : "Konfirmasi pembayaran dikirim. Menunggu verifikasi admin.",
        purchase,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/quizzes/[id]/purchase error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan server" }, { status: 500 });
  }
}

