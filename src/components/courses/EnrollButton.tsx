"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { loadMidtransSnap } from "@/lib/loadMidtransSnap";
import {
  PlayCircle,
  ArrowRight,
  Loader2,
  CreditCard,
  RefreshCw,
  XCircle,
} from "lucide-react";

interface EnrollButtonProps {
  courseId: string;
  isEnrolled: boolean;
  price: number;
}

interface PendingOrder {
  orderId: string;
  token: string;
  clientKey: string;
  isProduction: boolean;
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
  const [pendingOrder, setPendingOrder] = useState<PendingOrder | null>(null);
  const [paymentMessage, setPaymentMessage] = useState("");

  const storageKey = user
    ? `eduvibe_pending_course_${courseId}_${user.id}`
    : null;

  useEffect(() => {
    if (!storageKey || isEnrolled || price <= 0) {
      setPendingOrder(null);
      return;
    }
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        setPendingOrder(JSON.parse(saved) as PendingOrder);
      }
    } catch {
      // Abaikan error localStorage
    }
  }, [storageKey, isEnrolled, price]);

  const savePendingOrder = (order: PendingOrder | null) => {
    setPendingOrder(order);
    if (!storageKey) return;
    try {
      if (order) {
        localStorage.setItem(storageKey, JSON.stringify(order));
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // Abaikan error localStorage
    }
  };

  const openSnapPopup = async (order: PendingOrder) => {
    const snap = await loadMidtransSnap(order.clientKey, order.isProduction);
    snap.pay(order.token, {
      onSuccess: async () => {
        setIsLoading(true);
        setStatusText("Memverifikasi pembayaran...");
        const verifyRes = await fetch("/api/midtrans/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: order.orderId }),
        });
        const verifyData = await verifyRes.json().catch(() => ({}));
        if (verifyRes.ok && verifyData.status === "PAID") {
          savePendingOrder(null);
          setStatusText("Pembayaran berhasil! Mengalihkan ke kelas...");
          router.push(`/murid/courses/${courseId}/learn`);
          router.refresh();
        } else {
          setPaymentMessage(
            verifyData.message ||
              "Pembayaran diterima. Klik Cek Status Pembayaran dalam beberapa detik."
          );
          setIsLoading(false);
        }
      },
      onPending: () => {
        setPaymentMessage(
          "Menunggu pembayaran diselesaikan. Anda dapat cek status atau membatalkan untuk ganti metode."
        );
        setIsLoading(false);
      },
      onError: () => {
        setPaymentMessage(
          "Pembayaran gagal diproses. Silakan batalkan dan pilih metode pembayaran lain."
        );
        setIsLoading(false);
      },
      onClose: () => {
        setPaymentMessage(
          "Pop-up pembayaran ditutup. Klik Lanjutkan Pembayaran, Cek Status, atau Batalkan untuk ganti metode."
        );
        setIsLoading(false);
      },
    });
  };

  const handleCheckStatus = async () => {
    if (!pendingOrder) return;
    setIsLoading(true);
    setStatusText("Mengecek status pembayaran...");
    setPaymentMessage("");
    try {
      const res = await fetch("/api/midtrans/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: pendingOrder.orderId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === "PAID") {
        savePendingOrder(null);
        setStatusText("Pembayaran lunas! Mengalihkan ke kelas...");
        router.push(`/murid/courses/${courseId}/learn`);
        router.refresh();
        return;
      }
      if (data.status === "EXPIRE" || data.status === "CANCEL" || data.status === "DENY") {
        savePendingOrder(null);
      }
      setPaymentMessage(data.message || data.error || "Status belum lunas.");
    } catch {
      setPaymentMessage("Gagal mengecek status pembayaran.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelPayment = async () => {
    if (!pendingOrder) return;
    setIsLoading(true);
    setStatusText("Membatalkan transaksi...");
    setPaymentMessage("");
    try {
      const res = await fetch("/api/midtrans/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: pendingOrder.orderId,
          type: "COURSE",
          itemId: courseId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.alreadyPaid) {
        savePendingOrder(null);
        router.push(`/murid/courses/${courseId}/learn`);
        router.refresh();
        return;
      }
      savePendingOrder(null);
      setPaymentMessage(
        data.message || "Pembayaran dibatalkan. Silakan pilih metode pembayaran baru."
      );
    } catch {
      setPaymentMessage("Gagal membatalkan pembayaran.");
    } finally {
      setIsLoading(false);
    }
  };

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
    setPaymentMessage("");
    setStatusText(
      price > 0 ? "Menyiapkan pembayaran Midtrans..." : "Mendaftarkan kursus..."
    );

    try {
      if (price > 0) {
        if (pendingOrder) {
          await openSnapPopup(pendingOrder);
          return;
        }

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

        const newOrder: PendingOrder = {
          orderId: txData.orderId,
          token: txData.token,
          clientKey: txData.clientKey,
          isProduction: Boolean(txData.isProduction),
        };
        savePendingOrder(newOrder);
        await openSnapPopup(newOrder);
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
    <div className="space-y-3">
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
              {price === 0
                ? "Daftar Kursus Gratis Sekarang"
                : pendingOrder
                ? "Lanjutkan Pembayaran Midtrans"
                : "Bayar via Midtrans & Daftar"}
            </span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </>
        )}
      </button>

      {pendingOrder && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2 text-amber-900">
            <span className="font-bold">Transaksi Aktif</span>
            <span className="font-mono text-[11px] truncate">
              {pendingOrder.orderId}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={handleCheckStatus}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold hover:bg-amber-100 transition-colors disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Cek Status</span>
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={handleCancelPayment}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white border border-red-200 text-red-600 font-bold hover:bg-red-50 transition-colors disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Batalkan</span>
            </button>
          </div>
        </div>
      )}

      {paymentMessage && (
        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
          {paymentMessage}
        </p>
      )}
    </div>
  );
}
