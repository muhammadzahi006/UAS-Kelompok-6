import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { z } from "zod";

const UpdateQuestionSchema = z.object({
  text: z.string().trim().min(1, "Teks pertanyaan wajib diisi"),
  explanation: z.string().optional(),
  weight: z.number().int().min(1).max(100).default(1),
  options: z
    .array(
      z.object({
        text: z.string().min(1, "Teks pilihan wajib diisi"),
        isCorrect: z.boolean(),
      })
    )
    .length(4, "Kuis pilihan ganda harus memiliki 4 pilihan"),
});

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "PENGAJAR" && user.role !== "ADMIN")) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }

    const question = await prisma.question.findUnique({
      where: { id: params.id },
      include: { quiz: { include: { course: true } } },
    });

    if (!question || (user.role !== "ADMIN" && question.quiz.course.instructorId !== user.id)) {
      return NextResponse.json(
        { error: "Pertanyaan tidak ditemukan atau bukan milik Anda" },
        { status: 404 }
      );
    }

    const body = await req.json();
    const parsed = UpdateQuestionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validasi gagal", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { text, explanation, options, weight } = parsed.data;
    const correctCount = options.filter((o) => o.isCorrect).length;
    if (correctCount !== 1) {
      return NextResponse.json(
        { error: "Harus ada tepat satu jawaban yang benar" },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.option.deleteMany({ where: { questionId: params.id } });
      return tx.question.update({
        where: { id: params.id },
        data: {
          text,
          explanation: explanation || null,
          weight,
          options: {
            create: options.map((o) => ({
              text: o.text,
              isCorrect: o.isCorrect,
            })),
          },
        },
        include: { options: true },
      });
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/questions/[id] error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan server" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "PENGAJAR" && user.role !== "ADMIN")) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }

    const question = await prisma.question.findUnique({
      where: { id: params.id },
      include: { quiz: { include: { course: true } } },
    });

    if (!question || (user.role !== "ADMIN" && question.quiz.course.instructorId !== user.id)) {
      return NextResponse.json(
        { error: "Pertanyaan tidak ditemukan atau bukan milik Anda" },
        { status: 404 }
      );
    }

    await prisma.question.delete({ where: { id: params.id } });
    return NextResponse.json({ message: "Pertanyaan berhasil dihapus" });
  } catch (error) {
    console.error("DELETE /api/questions/[id] error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan server" }, { status: 500 });
  }
}

