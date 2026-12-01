import { redirect, notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import CoursePlayer from "@/components/player/CoursePlayer";

interface LearnPageProps {
  params: {
    courseId: string;
  };
}

export const dynamic = "force-dynamic";

export default async function LearnPage({ params }: LearnPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?callbackUrl=/murid/courses/${params.courseId}/learn`);
  }

  // Get course with sections, lessons, and quizzes
  const course = await prisma.course.findUnique({
    where: { id: params.courseId },
    include: {
      instructor: {
        select: { name: true },
      },
      sections: {
        orderBy: { order: "asc" },
        include: {
          lessons: {
            orderBy: { order: "asc" },
          },
        },
      },
      quizzes: {
        select: {
          id: true,
          title: true,
          passingScore: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!course) {
    notFound();
  }

  const isStaffOwner = user.role === "ADMIN" || course.instructorId === user.id;
  if (!course.isPublished && !isStaffOwner) {
    notFound();
  }

  // Get or create enrollment (only auto-enroll for free published courses)
  let enrollment = await prisma.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId: user.id,
        courseId: course.id,
      },
    },
  });

  if (!enrollment) {
    if (course.price > 0 && !isStaffOwner) {
      redirect(`/courses/${course.slug}`);
    }
    enrollment = await prisma.enrollment.create({
      data: {
        userId: user.id,
        courseId: course.id,
        progress: 0,
      },
    });
  }

  // Fetch all completed lessons for this user
  const lessonProgressRecords = await prisma.lessonProgress.findMany({
    where: {
      userId: user.id,
      lesson: {
        section: {
          courseId: course.id,
        },
      },
    },
  });

  const progressMap: Record<string, boolean> = {};
  lessonProgressRecords.forEach((rec) => {
    progressMap[rec.lessonId] = rec.isCompleted;
  });

  // Certificate if exists
  const cert = await prisma.certificate.findUnique({
    where: {
      userId_courseId: {
        userId: user.id,
        courseId: course.id,
      },
    },
  });

  return (
    <CoursePlayer
      course={course}
      initialProgressMap={progressMap}
      initialCourseProgress={Math.round(enrollment.progress)}
      initialCertCode={cert?.certificateCode}
    />
  );
}

