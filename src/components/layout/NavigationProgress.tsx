"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

function NavigationProgressInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isNavigating, setIsNavigating] = useState(false);
  const [progress, setProgress] = useState(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastRouteRef = useRef("");

  const clearTimers = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const startNavigation = useCallback(() => {
    clearTimers();
    setIsNavigating(true);
    setProgress(20);

    intervalRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) return prev;
        return prev + Math.max(2, (90 - prev) * 0.15);
      });
    }, 200);

    // Safety fallback agar overlay tidak tersangkut jika navigasi dibatalkan
    timeoutRef.current = setTimeout(() => {
      clearTimers();
      setIsNavigating(false);
      setProgress(0);
    }, 15000);
  }, [clearTimers]);

  // Selesaikan loading setiap kali URL (pathname / query params) berubah
  useEffect(() => {
    const query = searchParams.toString();
    lastRouteRef.current = `${pathname}${query ? `?${query}` : ""}`;

    clearTimers();
    setProgress(100);
    const doneTimer = setTimeout(() => {
      setIsNavigating(false);
      setProgress(0);
    }, 150);

    return () => clearTimeout(doneTimer);
  }, [pathname, searchParams, clearTimers]);

  // Deteksi klik pada Link internal & tombol back/forward browser
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href) return;
      if (
        anchor.target === "_blank" ||
        anchor.hasAttribute("download") ||
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:")
      ) {
        return;
      }

      try {
        const nextUrl = new URL(anchor.href, window.location.href);
        const currentUrl = new URL(window.location.href);

        if (nextUrl.origin !== currentUrl.origin) return;
        if (
          nextUrl.pathname === currentUrl.pathname &&
          nextUrl.search === currentUrl.search
        ) {
          return;
        }

        startNavigation();
      } catch {
        // Abaikan URL yang tidak valid
      }
    };

    const handlePopState = () => {
      const nextRoute = `${window.location.pathname}${window.location.search}`;
      if (nextRoute !== lastRouteRef.current) {
        startNavigation();
      }
    };

    const handleNavigationStart = () => {
      startNavigation();
    };

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("eduvibe:navigation-start", handleNavigationStart);

    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("eduvibe:navigation-start", handleNavigationStart);
      clearTimers();
    };
  }, [startNavigation, clearTimers]);

  if (!isNavigating) return null;

  return (
    <>
      {/* Progress Bar Atas */}
      <div className="fixed top-0 left-0 right-0 z-[100] h-1 bg-slate-200/60 pointer-events-none">
        <div
          className="h-full bg-gradient-to-r from-brand-500 via-emerald-500 to-purple-600 transition-all duration-200 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Loading Page Overlay */}
      <div
        className="fixed inset-0 z-[90] bg-white/70 backdrop-blur-[2px] flex items-center justify-center p-4"
        role="status"
        aria-live="polite"
      >
        <div className="bg-white border border-slate-200 shadow-xl rounded-2xl px-6 py-5 flex items-center gap-3.5">
          <Loader2 className="w-6 h-6 text-brand-600 animate-spin shrink-0" />
          <div>
            <p className="text-sm font-bold text-slate-900">Memuat halaman...</p>
            <p className="text-xs text-slate-500">
              Mohon tunggu sebentar, sedang menyiapkan data.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

export default function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <NavigationProgressInner />
    </Suspense>
  );
}
