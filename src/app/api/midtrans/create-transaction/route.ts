import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { createMidtransSnapTransaction } from "@/lib/midtrans";

const CreateTransactionSchema = z.object({
  type: z.enum(["COURSE", "QUIZ"]),
  itemId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = CreateTransactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data transaksi tidak valid." },
        { status: 400 }
      );
    }

    const { type, itemId } = parsed.data;
    const shortTs = Date.now().toString(36).toUpperCase();
    const rand = Math.floor(1000 + Math.random() * 9000);

    if (type === "COURSE") {
      const course = await prisma.course.findUnique({
        where: { id: itemId },
        select: { id: true, title: true, price: true, isPublished: true },
      });

      if (!course || !course.isPublished) {
        return NextResponse.json({ error: "Kursus tidak ditemukan." }, { status: 404 });
      }
      if (course.price <= 0) {
        return NextResponse.json(
          { error: "Kursus ini gratis, tidak memerlukan pembayaran." },
          { status: 400 }
        );
      }

      const existingEnrollment = await prisma.enrollment.findUnique({
        where: { userId_courseId: { userId: user.id, courseId: course.id } },
      });
      if (existingEnrollment) {
        return NextResponse.json(
          { error: "Anda sudah terdaftar di kursus ini." },
          { status: 400 }
        );
      }

      const orderId = `EDV-CRS-${shortTs}-${rand}`;
      const snap = await createMidtransSnapTransaction({
        orderId,
        grossAmount: course.price,
        itemName: course.title,
        itemType: "COURSE",
        itemId: course.id,
        userId: user.id,
        customerName: user.name,
        customerEmail: user.email,
      });

      await prisma.coursePurchase.upsert({
        where: { userId_courseId: { userId: user.id, courseId: course.id } },
        create: {
          userId: user.id,
          courseId: course.id,
          orderId,
          amount: course.price,
          status: "PENDING",
          paymentMethod: "MIDTRANS",
          paymentNote: `Midtrans Order: ${orderId}`,
        },
        update: {
          orderId,
          status: "PENDING",
          paymentMethod: "MIDTRANS",
          paymentNote: `Midtrans Order: ${orderId}`,
        },
      });

      return NextResponse.json(snap);
    }

    // type === "QUIZ"
    const quiz = await prisma.quiz.findUnique({
      where: { id: itemId },
      select: { id: true, title: true, price: true, courseId: true },
    });

    if (!quiz) {
      return NextResponse.json({ error: "Kuis tidak ditemukan." }, { status: 404 });
    }
    if (quiz.price <= 0) {
      return NextResponse.json(
        { error: "Kuis ini gratis, tidak memerlukan pembayaran." },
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

    const existingPurchase = await prisma.quizPurchase.findUnique({
      where: { userId_quizId: { userId: user.id, quizId: quiz.id } },
    });
    if (existingPurchase?.status === "PAID") {
      return NextResponse.json(
        { error: "Pembayaran kuis ini sudah lunas." },
        { status: 400 }
      );
    }

    const orderId = `EDV-QUZ-${shortTs}-${rand}`;
    const snap = await createMidtransSnapTransaction({
      orderId,
      grossAmount: quiz.price,
      itemName: quiz.title,
      itemType: "QUIZ",
      itemId: quiz.id,
      userId: user.id,
      customerName: user.name,
      customerEmail: user.email,
    });

    await prisma.quizPurchase.upsert({
      where: { userId_quizId: { userId: user.id, quizId: quiz.id } },
      create: {
        userId: user.id,
        quizId: quiz.id,
        amount: quiz.price,
        status: "PENDING",
        paymentMethod: "MIDTRANS",
        paymentNote: `Midtrans Order: ${orderId}`,
      },
      update: {
        status: "PENDING",
        paymentMethod: "MIDTRANS",
        paymentNote: `Midtrans Order: ${orderId}`,
      },
    });

    return NextResponse.json(snap);
  } catch (error) {
    console.error("POST /api/midtrans/create-transaction error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memulai pembayaran Midtrans.",
      },
      { status: 500 }
    );
  }
}
