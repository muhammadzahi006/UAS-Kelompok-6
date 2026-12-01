import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { z } from "zod";

const CreateQuizSchema = z.object({
  title: z.string().min(3, "Judul minimal 3 karakter").max(200),
  description: z.string().optional(),
  passingScore: z.number().min(0).max(100).default(70),
  price: z.coerce.number().min(0, "Harga tidak boleh negatif").default(0),
  courseId: z.string().min(1, "courseId wajib diisi"),
});

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "PENGAJAR" && user.role !== "ADMIN")) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = CreateQuizSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validasi gagal", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { title, description, passingScore, price, courseId } = parsed.data;

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, instructorId: true },
    });

    if (!course) {
      return NextResponse.json({ error: "Kursus tidak ditemukan" }, { status: 404 });
    }
    if (course.instructorId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Kursus bukan milik Anda" }, { status: 403 });
    }

    const quiz = await prisma.quiz.create({
      data: {
        title,
        description,
        passingScore: passingScore ?? 70,
        price: price ?? 0,
        courseId,
      },
    });

    return NextResponse.json(quiz, { status: 201 });
  } catch (error) {
    console.error("POST /api/quizzes error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan server" }, { status: 500 });
  }
}
