import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import PortalSidebar, { SidebarItem } from "@/components/layout/PortalSidebar";

export const dynamic = "force-dynamic";

export default async function PengajarLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?callbackUrl=/pengajar/dashboard");
  }
  if (user.role !== "PENGAJAR" && user.role !== "ADMIN") {
    redirect("/");
  }

  const totalStudents = await prisma.enrollment.count({
    where: {
      course: {
        instructorId: user.id,
      },
    },
  });

  const pengajarItems: SidebarItem[] = [
    {
      label: "Dashboard Pengajar",
      href: "/pengajar/dashboard",
      icon: "dashboard",
      iconColor: "text-emerald-600",
    },
    {
      label: "Daftar Kursus Saya",
      href: "/pengajar/dashboard?tab=courses",
      icon: "courses",
      iconColor: "text-emerald-600",
      matchTab: "courses",
    },
    {
      label: "Buat Kursus Baru",
      href: "/pengajar/courses/create",
      icon: "create",
      iconColor: "text-emerald-600",
    },
    {
      label: "Peserta & Progres",
      href: "/pengajar/dashboard?tab=students",
      icon: "students",
      iconColor: "text-blue-600",
      matchTab: "students",
    },
    {
      label: "Rekap Nilai Kuis",
      href: "/pengajar/dashboard?tab=results",
      icon: "results",
      iconColor: "text-purple-600",
      matchTab: "results",
    },
    {
      label: "Pendapatan",
      href: "/pengajar/dashboard?tab=revenue",
      icon: "purchases",
      iconColor: "text-emerald-600",
      matchTab: "revenue",
    },
  ];

  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <PortalSidebar
        user={{
          name: user.name,
          email: user.email,
          role: user.role,
          avatar: user.avatar,
        }}
        portalTitle="Studio Pengajar"
        items={pengajarItems}
        footerText={`Murid Terdaftar: ${totalStudents}`}
      >
        {children}
      </PortalSidebar>
    </Suspense>
  );
}
