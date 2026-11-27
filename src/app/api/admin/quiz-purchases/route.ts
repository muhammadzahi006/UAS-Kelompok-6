import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { z } from "zod";

const UpdatePurchaseStatusSchema = z.object({
  purchaseId: z.string().min(1),
  status: z.enum(["PAID", "REJECTED"]),
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "ADMIN" && user.role !== "PENGAJAR")) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }

    const purchases = await prisma.quizPurchase.findMany({
      where:
        user.role === "ADMIN"
          ? undefined
          : {
              quiz: {
                course: {
                  instructorId: user.id,
                },
              },
            },
      include: {
        user: { select: { id: true, name: true, email: true } },
        quiz: {
          select: {
            id: true,
            title: true,
            price: true,
            course: { select: { id: true, title: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(purchases);
  } catch (error) {
    console.error("GET /api/admin/quiz-purchases error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan server" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "ADMIN" && user.role !== "PENGAJAR")) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = UpdatePurchaseStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data tidak valid" }, { status: 400 });
    }

    const { purchaseId, status } = parsed.data;

    const existing = await prisma.quizPurchase.findUnique({
      where: { id: purchaseId },
      include: {
        quiz: {
          include: {
            course: { select: { instructorId: true } },
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }

    if (user.role === "PENGAJAR" && existing.quiz.course.instructorId !== user.id) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }

    const updated = await prisma.quizPurchase.update({
      where: { id: purchaseId },
      data: {
        status,
        paidAt: status === "PAID" ? new Date() : null,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        quiz: {
          select: {
            id: true,
            title: true,
            price: true,
            course: { select: { id: true, title: true } },
          },
        },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/admin/quiz-purchases error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan server" }, { status: 500 });
  }
}

