"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { loadMidtransSnap } from "@/lib/loadMidtransSnap";
import { PlayCircle, ArrowRight, Loader2, CreditCard } from "lucide-react";

interface EnrollButtonProps {
  courseId: string;
  isEnrolled: boolean;
  price: number;
}

export default function EnrollButton({
  courseId,
  isEnrolled,
  price,
}: EnrollButtonProps) {
  const { user } = useAuth();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [statusText, setStatusText] = useState("");

  const handleEnroll = async () => {
    if (!user) {
      const currentPath =
        typeof window !== "undefined" ? window.location.pathname : "/courses";
      router.push(`/login?callbackUrl=${encodeURIComponent(currentPath)}`);
      return;
    }

    if (isEnrolled) {
      router.push(`/murid/courses/${courseId}/learn`);
      return;
    }

    setIsLoading(true);
    setStatusText(
      price > 0 ? "Menyiapkan pembayaran Midtrans..." : "Mendaftarkan kursus..."
    );

    try {
      if (price > 0) {
        const txRes = await fetch("/api/midtrans/create-transaction", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "COURSE", itemId: courseId }),
        });

        const txData = await txRes.json();
        if (!txRes.ok) {
          alert(txData.error || "Gagal memulai pembayaran Midtrans.");
          setIsLoading(false);
          return;
        }

        const snap = await loadMidtransSnap(
          txData.clientKey,
          Boolean(txData.isProduction)
        );

        snap.pay(txData.token, {
          onSuccess: async () => {
            setStatusText("Memverifikasi pembayaran...");
            const verifyRes = await fetch("/api/midtrans/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ orderId: txData.orderId }),
            });
            if (verifyRes.ok) {
              setStatusText("Pembayaran berhasil! Mengalihkan ke kelas...");
              router.push(`/murid/courses/${courseId}/learn`);
              router.refresh();
            } else {
              alert("Pembayaran diterima. Silakan refresh halaman dalam beberapa detik.");
              setIsLoading(false);
            }
          },
          onPending: () => {
            alert(
              "Pembayaran menunggu diselesaikan. Setelah Anda transfer/bayar, akses kursus akan otomatis terbuka."
            );
            setIsLoading(false);
          },
          onError: () => {
            alert("Pembayaran gagal diproses. Silakan coba lagi.");
            setIsLoading(false);
          },
          onClose: () => {
            setIsLoading(false);
          },
        });
        return;
      }

      const res = await fetch(`/api/courses/${courseId}/enroll`, {
        method: "POST",
      });

      if (!res.ok) {
        const errorData = await res.json();
        alert(errorData.error || "Gagal mendaftar");
        setIsLoading(false);
        return;
      }

      setStatusText("Pendaftaran berhasil! Mengalihkan ke kelas...");
      setTimeout(() => {
        router.push(`/murid/courses/${courseId}/learn`);
        router.refresh();
      }, 800);
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat pendaftaran."
      );
      setIsLoading(false);
    }
  };

  if (isEnrolled) {
    return (
      <button
        onClick={handleEnroll}
        className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-600/20 transition-all group"
      >
        <PlayCircle className="w-5 h-5" />
        <span>Lanjutkan Pembelajaran</span>
        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
      </button>
    );
  }

  return (
    <button
      onClick={handleEnroll}
      disabled={isLoading}
      className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl font-bold text-white bg-brand-500 hover:bg-brand-600 shadow-lg shadow-brand-500/25 transition-all disabled:opacity-50 group"
    >
      {isLoading ? (
        <>
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>{statusText || "Memproses..."}</span>
        </>
      ) : (
        <>
          {price > 0 && <CreditCard className="w-4 h-4" />}
          <span>
            {price === 0 ? "Daftar Kursus Gratis Sekarang" : "Bayar via Midtrans & Daftar"}
          </span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </>
      )}
    </button>
  );
}

