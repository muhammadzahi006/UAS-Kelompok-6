import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import PortalSidebar, { SidebarItem } from "@/components/layout/PortalSidebar";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    redirect("/login?callbackUrl=/admin/dashboard");
  }

  const totalUsers = await prisma.user.count();

  const adminItems: SidebarItem[] = [
    { label: "Home", href: "/", icon: "home", iconColor: "text-slate-700" },
    {
      label: "Dashboard Admin",
      href: "/admin/dashboard",
      icon: "dashboard",
      iconColor: "text-emerald-600",
    },
    {
      label: "Kelola Pengguna",
      href: "/admin/dashboard?tab=users",
      icon: "users",
      iconColor: "text-emerald-600",
      matchTab: "users",
    },
    {
      label: "Moderasi Kursus",
      href: "/admin/dashboard?tab=courses",
      icon: "courses",
      iconColor: "text-emerald-600",
      matchTab: "courses",
    },
    {
      label: "Kategori Kurikulum",
      href: "/admin/dashboard?tab=categories",
      icon: "categories",
      iconColor: "text-emerald-600",
      matchTab: "categories",
    },
    {
      label: "Pembayaran Kuis",
      href: "/admin/dashboard?tab=purchases",
      icon: "purchases",
      iconColor: "text-indigo-600",
      matchTab: "purchases",
    },
    {
      label: "Katalog Publik",
      href: "/courses",
      icon: "catalog",
      iconColor: "text-brand-600",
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
        portalTitle="Administrator"
        items={adminItems}
        footerText={`Total Pengguna: ${totalUsers}`}
      >
        {children}
      </PortalSidebar>
    </Suspense>
  );
}
