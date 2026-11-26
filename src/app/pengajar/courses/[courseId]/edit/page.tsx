import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import CourseForm from "@/components/courses/CourseForm";
import { ArrowLeft } from "lucide-react";

interface EditCoursePageProps {
  params: {
    courseId: string;
  };
}

export const dynamic = "force-dynamic";

export default async function EditCoursePage({ params }: EditCoursePageProps) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "PENGAJAR" && user.role !== "ADMIN")) {
    redirect("/login");
  }

  const [course, categories] = await Promise.all([
    prisma.course.findUnique({
      where: { id: params.courseId },
    }),
    prisma.category.findMany({
      orderBy: { name: "asc" },
    }),
  ]);

  if (!course) {
    notFound();
  }

  if (course.instructorId !== user.id && user.role !== "ADMIN") {
    redirect("/pengajar/dashboard");
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <Link
            href="/pengajar/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-brand-600 mb-3 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Studio Pengajar</span>
          </Link>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">
            Edit Data Kursus
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Perbarui informasi kursus seperti judul, harga, kategori, thumbnail, atau deskripsi.
          </p>
        </div>

        <div className="bg-white p-8 sm:p-10 rounded-3xl border border-slate-200 shadow-sm">
          <CourseForm categories={categories} initialData={course} />
        </div>
      </div>
    </div>
  );
}

