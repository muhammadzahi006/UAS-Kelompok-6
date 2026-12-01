import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const quiz = await prisma.quiz.findUnique({
      where: { id: params.id },
      include: {
        questions: {
          include: { options: true },
          orderBy: { order: "asc" },
        },
        course: { select: { title: true, slug: true, instructorId: true } },
      },
    });

    if (!quiz) {
      return NextResponse.json({ error: "Kuis tidak ditemukan" }, { status: 404 });
    }

    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Login diperlukan" }, { status: 401 });
    const instructor = user.role === "ADMIN" || (user.role === "PENGAJAR" && quiz.course.instructorId === user.id);
    if (!instructor) {
      const enrollment = await prisma.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: quiz.courseId } } });
      if (!enrollment) {
        return NextResponse.json({ error: "Daftar kursus untuk mengakses kuis" }, { status: 403 });
      }

      if (quiz.price > 0) {
        const purchase = await prisma.quizPurchase.findUnique({
          where: { userId_quizId: { userId: user.id, quizId: quiz.id } },
        });
        if (!purchase || purchase.status !== "PAID") {
          return NextResponse.json(
            {
              error: "Kuis ini berbayar. Silakan selesaikan pembayaran untuk mengakses soal.",
              paymentRequired: true,
              quiz: {
                id: quiz.id,
                title: quiz.title,
                description: quiz.description,
                passingScore: quiz.passingScore,
                price: quiz.price,
                course: quiz.course,
              },
              purchase,
            },
            { status: 402 }
          );
        }
      }
    }
    return NextResponse.json({
      ...quiz,
      questions: quiz.questions.map((question) => ({
        ...question,
        options: question.options.map(({ id, text, isCorrect }) => ({ id, text, ...(instructor ? { isCorrect } : {}) })),
      })),
    });
  } catch (error) {
    console.error("GET /api/quizzes/[id] error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan server" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "PENGAJAR" && user.role !== "ADMIN")) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }

    const quiz = await prisma.quiz.findUnique({ where: { id: params.id }, include: { course: true } });
    if (!quiz || (user.role !== "ADMIN" && quiz.course.instructorId !== user.id)) {
      return NextResponse.json({ error: "Kuis tidak ditemukan atau bukan milik Anda" }, { status: 404 });
    }

    const { title, description, passingScore, price } = await req.json();
    if (!title || !String(title).trim()) {
      return NextResponse.json({ error: "Judul kuis wajib diisi" }, { status: 400 });
    }

    const parsedPrice = price !== undefined ? Number(price) : quiz.price;
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      return NextResponse.json({ error: "Harga kuis tidak valid" }, { status: 400 });
    }

    const parsedPassingScore =
      passingScore !== undefined ? Number(passingScore) : quiz.passingScore;
    if (!Number.isFinite(parsedPassingScore) || parsedPassingScore < 0 || parsedPassingScore > 100) {
      return NextResponse.json({ error: "Passing grade harus antara 0 hingga 100" }, { status: 400 });
    }

    const updated = await prisma.quiz.update({
      where: { id: params.id },
      data: {
        title: String(title).trim(),
        description: description !== undefined ? (description || null) : quiz.description,
        passingScore: parsedPassingScore,
        price: parsedPrice,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/quizzes/[id] error:", error);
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

    const quiz = await prisma.quiz.findUnique({ where: { id: params.id }, include: { course: true } });
    if (!quiz || (user.role !== "ADMIN" && quiz.course.instructorId !== user.id)) {
      return NextResponse.json({ error: "Kuis tidak ditemukan atau bukan milik Anda" }, { status: 404 });
    }
    await prisma.quiz.delete({ where: { id: params.id } });
    return NextResponse.json({ message: "Kuis berhasil dihapus" });
  } catch (error) {
    console.error("DELETE /api/quizzes/[id] error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan server" }, { status: 500 });
  }
}
