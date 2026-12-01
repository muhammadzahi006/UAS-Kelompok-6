"use client";

import { useState, useEffect } from "react";
import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Home,
  LayoutDashboard,
  Users,
  BookOpen,
  FolderTree,
  CreditCard,
  PlusCircle,
  Compass,
  ChevronLeft,
  Menu,
  X,
  GraduationCap,
  Shield,
  BarChart3,
} from "lucide-react";

export interface SidebarItem {
  label: string;
  href: string;
  icon:
    | "home"
    | "dashboard"
    | "users"
    | "courses"
    | "categories"
    | "purchases"
    | "create"
    | "catalog"
    | "students"
    | "results";
  iconColor?: string;
  matchTab?: string;
}

interface PortalSidebarProps {
  user: {
    name: string;
    email?: string;
    role: "ADMIN" | "PENGAJAR" | "MURID";
    avatar?: string | null;
  };
  portalTitle: string;
  items: SidebarItem[];
  footerText: string;
  children: React.ReactNode;
}

const ICON_MAP = {
  home: Home,
  dashboard: LayoutDashboard,
  users: Users,
  courses: BookOpen,
  categories: FolderTree,
  purchases: CreditCard,
  create: PlusCircle,
  catalog: Compass,
  students: Users,
  results: BarChart3,
};

// Panel sidebar terpisah di level modul agar tidak remount saat state/rute berubah
function SidebarPanel({
  user,
  portalTitle,
  items,
  footerText,
  isItemActive,
  onNavigate,
}: {
  user: PortalSidebarProps["user"];
  portalTitle: string;
  items: SidebarItem[];
  footerText: string;
  isItemActive: (item: SidebarItem) => boolean;
  onNavigate: () => void;
}) {
  return (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 select-none">
      {/* Top User Profile Header */}
      <div className="p-5 border-b border-slate-100 flex items-center gap-3.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={
            user.avatar ||
            `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
              user.name
            )}`
          }
          alt={user.name}
          className="w-12 h-12 rounded-full object-cover border-2 border-slate-200 shadow-sm shrink-0 bg-slate-100"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black text-slate-900 uppercase tracking-wide truncate">
            {user.name}
          </p>
          <span
            className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
              user.role === "ADMIN"
                ? "bg-purple-100 text-purple-700"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {user.role === "ADMIN" ? (
              <Shield className="w-3 h-3" />
            ) : (
              <GraduationCap className="w-3 h-3" />
            )}
            {portalTitle}
          </span>
        </div>
      </div>

      {/* Menu Utama */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          MENU UTAMA
        </div>

        {items.map((item) => {
          const IconComponent = ICON_MAP[item.icon];
          const active = isItemActive(item);

          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={onNavigate}
              className={`group flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 ${
                active
                  ? "bg-emerald-50 text-emerald-800 shadow-sm border border-emerald-200/70"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <IconComponent
                  className={`w-4 h-4 shrink-0 ${
                    item.iconColor || "text-emerald-600"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </div>
              <ChevronLeft
                className={`w-4 h-4 shrink-0 transition-transform ${
                  active
                    ? "text-emerald-600 -rotate-90"
                    : "text-slate-400 group-hover:text-slate-600"
                }`}
              />
            </Link>
          );
        })}
      </div>

      {/* Bottom Status Footer */}
      <div className="p-4 border-t border-slate-200 bg-slate-50/70">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
          <span>{footerText}</span>
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
        </div>
      </div>
    </div>
  );
}

// Komponen inner yang membaca searchParams — wajib dibungkus Suspense
function SidebarInner({
  user,
  portalTitle,
  items,
  footerText,
  mobileOpen,
  setMobileOpen,
}: Omit<PortalSidebarProps, "children"> & {
  mobileOpen: boolean;
  setMobileOpen: (v: boolean) => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Baca currentTab dari URL — gunakan useEffect + window.location sebagai
  // sumber kebenaran agar selalu sinkron setelah client navigation
  const [currentTab, setCurrentTab] = useState<string | null>(() => {
    // Initial value dari searchParams (tersedia saat hydration)
    return searchParams.get("tab");
  });

  useEffect(() => {
    // Setelah navigasi, paksa baca ulang dari window.location agar tidak stale
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      setCurrentTab(params.get("tab"));
    }
  }, [pathname, searchParams]);

  const isItemActive = (item: SidebarItem) => {
    const baseHref = item.href.split("?")[0].split("#")[0];

    if (item.matchTab) {
      // Item dengan tab: hanya aktif jika pathname EXACT cocok DAN tab cocok
      return pathname === baseHref && currentTab === item.matchTab;
    }

    // Item tanpa matchTab (mis. Dashboard Admin utama): aktif HANYA jika tidak ada currentTab
    if (baseHref === "/admin/dashboard" || baseHref === "/pengajar/dashboard") {
      return pathname === baseHref && !currentTab;
    }

    if (baseHref === "/") {
      return pathname === "/";
    }

    return pathname === baseHref || pathname.startsWith(`${baseHref}/`);
  };

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:block w-64 xl:w-72 shrink-0 sticky top-16 h-[calc(100vh-4rem)]">
        <SidebarPanel
          user={user}
          portalTitle={portalTitle}
          items={items}
          footerText={footerText}
          isItemActive={isItemActive}
          onNavigate={() => setMobileOpen(false)}
        />
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full bg-white shadow-2xl z-10 flex flex-col">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Tutup Menu"
            >
              <X className="w-5 h-5" />
            </button>
            <SidebarPanel
              user={user}
              portalTitle={portalTitle}
              items={items}
              footerText={footerText}
              isItemActive={isItemActive}
              onNavigate={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}

export default function PortalSidebar({
  user,
  portalTitle,
  items,
  footerText,
  children,
}: PortalSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-[calc(100vh-4rem)] flex bg-slate-50">
      {/* Sidebar dibungkus Suspense tersendiri agar useSearchParams selalu fresh */}
      <Suspense
        fallback={
          <aside className="hidden lg:block w-64 xl:w-72 shrink-0 sticky top-16 h-[calc(100vh-4rem)] bg-white border-r border-slate-200" />
        }
      >
        <SidebarInner
          user={user}
          portalTitle={portalTitle}
          items={items}
          footerText={footerText}
          mobileOpen={mobileOpen}
          setMobileOpen={setMobileOpen}
        />
      </Suspense>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Sidebar Toggle Bar */}
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => setMobileOpen(true)}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
          >
            <Menu className="w-4 h-4" />
            <span>Menu {portalTitle}</span>
          </button>
          <span className="text-xs font-bold text-slate-500 truncate max-w-[160px]">
            {user.name}
          </span>
        </div>

        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
