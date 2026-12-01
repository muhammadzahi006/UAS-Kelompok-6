import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const lessonId = params.id;
    const body = await req.json().catch(() => ({}));
    const isCompleted = body.isCompleted !== undefined ? body.isCompleted : true;
    if (typeof isCompleted !== "boolean") {
      return NextResponse.json({ error: "isCompleted harus berupa boolean" }, { status: 400 });
    }

    // Get lesson and section to find courseId
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        section: {
          select: {
            courseId: true,
            course: { select: { isPublished: true, instructorId: true } },
          },
        },
      },
    });

    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    const courseId = lesson.section.courseId;
    const isStaffOwner =
      user.role === "ADMIN" || lesson.section.course.instructorId === user.id;
    if (!lesson.section.course.isPublished && !isStaffOwner) {
      return NextResponse.json({ error: "Kursus belum dipublikasikan" }, { status: 403 });
    }

    const existingEnrollment = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId: user.id,
          courseId,
        },
      },
    });

    if (!existingEnrollment && !isStaffOwner) {
      return NextResponse.json({ error: "Anda belum terdaftar di kursus ini" }, { status: 403 });
    }

    // Upsert lesson progress
    const progressRecord = await prisma.lessonProgress.upsert({
      where: {
        userId_lessonId: {
          userId: user.id,
          lessonId: lesson.id,
        },
      },
      update: {
        isCompleted,
      },
      create: {
        userId: user.id,
        lessonId: lesson.id,
        isCompleted,
      },
    });

    // Count all lessons in course
    const totalLessons = await prisma.lesson.count({
      where: {
        section: { courseId },
      },
    });

    // Count completed lessons by this user for this course
    const completedCount = await prisma.lessonProgress.count({
      where: {
        userId: user.id,
        isCompleted: true,
        lesson: {
          section: { courseId },
        },
      },
    });

    const progressPercentage =
      totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;
    const isCourseCompleted = progressPercentage >= 100;

    // Update enrollment progress (jangan hapus isCompleted jika sudah lulus sertifikat)
    if (existingEnrollment) {
      const keepCompleted = existingEnrollment.isCompleted || isCourseCompleted;
      await prisma.enrollment.update({
        where: {
          userId_courseId: {
            userId: user.id,
            courseId,
          },
        },
        data: {
          progress: progressPercentage,
          isCompleted: keepCompleted,
          completedAt: keepCompleted
            ? existingEnrollment.completedAt ?? new Date()
            : null,
        },
      });
    }

    // Peraturan Baru: Sertifikat HANYA dikeluarkan melalui Kuis dengan nilai >= 75%
    // Di sini hanya mengembalikan sertifikat jika sudah pernah didapatkan dari kuis sebelumnya.
    const existingCert = await prisma.certificate.findUnique({
      where: {
        userId_courseId: {
          userId: user.id,
          courseId,
        },
      },
    });

    return NextResponse.json({
      success: true,
      lessonProgress: progressRecord,
      courseProgress: progressPercentage,
      isCourseCompleted,
      certificateCode: existingCert?.certificateCode || null,
      quizRequiredForCertificate: true,
    });
  } catch (error: any) {
    console.error("Lesson progress error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status pelajaran." },
      { status: 500 }
    );
  }
}
