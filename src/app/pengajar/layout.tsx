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
    { label: "Home", href: "/", icon: "home", iconColor: "text-slate-700" },
    {
      label: "Dashboard Pengajar",
      href: "/pengajar/dashboard",
      icon: "dashboard",
      iconColor: "text-emerald-600",
    },
    {
      label: "Buat Kursus Baru",
      href: "/pengajar/courses/create",
      icon: "create",
      iconColor: "text-emerald-600",
    },
    {
      label: "Daftar Kursus Saya",
      href: "/pengajar/dashboard#daftar-kursus",
      icon: "courses",
      iconColor: "text-emerald-600",
    },
    {
      label: "Katalog Publik",
      href: "/courses",
      icon: "catalog",
      iconColor: "text-indigo-600",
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
