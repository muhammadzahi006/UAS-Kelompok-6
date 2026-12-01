import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { z } from "zod";

const SubmitQuizSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1, "questionId wajib diisi"),
        selectedOptionId: z.string().min(1, "selectedOptionId wajib diisi"),
      })
    )
    .min(1, "Harus menjawab minimal 1 soal"),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Login diperlukan" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = SubmitQuizSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validasi gagal", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { answers } = parsed.data;

    // Ambil quiz dengan questions dan options
    const quiz = await prisma.quiz.findUnique({
      where: { id: params.id },
      include: {
        questions: {
          include: { options: true },
        },
        course: {
          select: { id: true, title: true, instructorId: true },
        },
      },
    });

    if (!quiz) {
      return NextResponse.json({ error: "Kuis tidak ditemukan" }, { status: 404 });
    }

    const isInstructorOrAdmin =
      user.role === "ADMIN" || (user.role === "PENGAJAR" && quiz.course.instructorId === user.id);

    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId: quiz.courseId } },
    });
    if (!enrollment && !isInstructorOrAdmin) {
      return NextResponse.json({ error: "Anda belum terdaftar di kursus ini" }, { status: 403 });
    }

    if (quiz.price > 0 && !isInstructorOrAdmin) {
      const purchase = await prisma.quizPurchase.findUnique({
        where: { userId_quizId: { userId: user.id, quizId: quiz.id } },
      });
      if (!purchase || purchase.status !== "PAID") {
        return NextResponse.json(
          { error: "Kuis ini berbayar. Selesaikan pembayaran terlebih dahulu." },
          { status: 402 }
        );
      }
    }

    const expectedIds = new Set(quiz.questions.map((question) => question.id));
    if (
      answers.length !== expectedIds.size ||
      new Set(answers.map((answer) => answer.questionId)).size !== answers.length ||
      answers.some((answer) => !expectedIds.has(answer.questionId))
    ) {
      return NextResponse.json({ error: "Jawab setiap soal tepat satu kali" }, { status: 400 });
    }
    if (quiz.questions.length === 0) {
      return NextResponse.json({ error: "Kuis belum memiliki soal" }, { status: 400 });
    }

    let correctCount = 0;
    let earnedWeight = 0;
    const totalWeight = quiz.questions.reduce((sum, question) => sum + question.weight, 0);

    for (const answer of answers) {
      const question = quiz.questions.find((q) => q.id === answer.questionId);
      if (!question) continue;

      const selectedOption = question.options.find(
        (o) => o.id === answer.selectedOptionId
      );
      if (selectedOption?.isCorrect) {
        correctCount++;
        earnedWeight += question.weight;
      }
    }

    const score = totalWeight > 0 ? (earnedWeight / totalWeight) * 100 : 0;
    const isPassed = score >= quiz.passingScore;

    // Simpan QuizAttempt + QuizAnswer
    const attempt = await prisma.quizAttempt.create({
      data: {
        userId: user.id,
        quizId: params.id,
        score,
        isPassed,
        answers: {
          create: answers.map((a) => ({
            questionId: a.questionId,
            selectedOptionId: a.selectedOptionId,
          })),
        },
      },
      include: {
        answers: true,
        quiz: {
          select: {
            title: true,
            passingScore: true,
            courseId: true,
          },
        },
      },
    });

    // Syarat kelulusan: Jika nilai >= 75%, terbitkan sertifikat resmi!
    let certificate = null;
    if (isPassed) {
      const existingCert = await prisma.certificate.findUnique({
        where: {
          userId_courseId: {
            userId: user.id,
            courseId: quiz.courseId,
          },
        },
      });

      if (!existingCert) {
        const certCode = `EDUVIBE-${Date.now().toString(36).toUpperCase()}-${Math.floor(
          1000 + Math.random() * 9000
        )}`;
        try {
          certificate = await prisma.certificate.create({
            data: {
              userId: user.id,
              courseId: quiz.courseId,
              certificateCode: certCode,
            },
          });
        } catch (err) {
          if ((err as { code?: string }).code !== "P2002") throw err;
          certificate = await prisma.certificate.findUnique({
            where: {
              userId_courseId: {
                userId: user.id,
                courseId: quiz.courseId,
              },
            },
          });
        }
      } else {
        certificate = existingCert;
      }

      // Tandai juga enrollment selesai jika user punya enrollment (aman untuk pengajar/admin)
      await prisma.enrollment.updateMany({
        where: {
          userId: user.id,
          courseId: quiz.courseId,
        },
        data: {
          isCompleted: true,
          completedAt: new Date(),
        },
      });
    }

    // Enqueue notification
    try {
      await prisma.notificationQueue.create({
        data: {
          title: isPassed
            ? "🎉 Selamat! Anda Lulus Kuis & Meraih Sertifikat!"
            : "📝 Hasil Kuis Tersedia",
          body: `Nilai Anda: ${Math.round(score)}% pada kuis "${quiz.title}". ${isPassed
              ? "Lulus dengan predikat memuaskan! Sertifikat telah diterbitkan."
              : `Nilai minimum kelulusan adalah ${quiz.passingScore}%. Pelajari kembali materi dan coba lagi!`
            }`,
          url: isPassed && certificate ? `/certificate/${certificate.certificateCode}` : `/murid/dashboard`,
          targetUserId: user.id,
          status: "PENDING",
        },
      });
    } catch {
      // notifikasi gagal tidak blocker
    }

    return NextResponse.json({
      score: Math.round(score),
      isPassed,
      correctCount,
      totalQuestions: quiz.questions.length,
      passingScore: quiz.passingScore,
      attemptId: attempt.id,
      certificateCode: certificate?.certificateCode || null,
    });
  } catch (error) {
    console.error("POST /api/quizzes/[id]/submit error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan server" }, { status: 500 });
  }
}
