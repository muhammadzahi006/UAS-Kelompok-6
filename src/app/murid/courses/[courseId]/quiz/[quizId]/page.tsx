"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  CheckCircle,
  XCircle,
  AlertCircle,
  ChevronLeft,
  Trophy,
  RefreshCw,
  Clock,
  Award,
  Lock,
  CreditCard,
} from "lucide-react";
import { formatRupiah } from "@/lib/utils";
import { loadMidtransSnap } from "@/lib/loadMidtransSnap";
import LoadingOverlay from "@/components/ui/LoadingOverlay";

interface Option {
  id: string;
  text: string;
  isCorrect?: boolean;
}

interface Question {
  id: string;
  text: string;
  explanation?: string;
  order: number;
  options: Option[];
}

interface Quiz {
  id: string;
  title: string;
  description?: string;
  passingScore: number;
  questions: Question[];
  course: { title: string; slug: string };
}

interface QuizResult {
  score: number;
  isPassed: boolean;
  correctCount: number;
  totalQuestions: number;
  passingScore: number;
  attemptId: string;
  certificateCode?: string | null;
}

interface PaymentGateData {
  quiz: {
    id: string;
    title: string;
    description?: string;
    passingScore: number;
    price: number;
    course: { title: string; slug: string };
  };
  purchase?: {
    id: string;
    status: "PENDING" | "PAID" | "REJECTED";
    paymentMethod: string;
    paymentNote?: string | null;
    createdAt: string;
  } | null;
}

export default function QuizPage({
  params,
}: {
  params: { courseId: string; quizId: string };
}) {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [paymentGate, setPaymentGate] = useState<PaymentGateData | null>(null);
  const [paymentNote, setPaymentNote] = useState("");
  const [paying, setPaying] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState("");
  const [currentQ, setCurrentQ] = useState(0);

  const loadQuiz = async () => {
    setLoading(true);
    setError("");
    try {
      const r = await fetch(`/api/quizzes/${params.quizId}`);
      const data = await r.json();
      if (r.status === 402 && data.paymentRequired) {
        setPaymentGate({ quiz: data.quiz, purchase: data.purchase });
        setQuiz(null);
      } else if (data.error) {
        setError(data.error);
      } else if (data.courseId && data.courseId !== params.courseId) {
        setError("Kuis tidak ditemukan pada kursus ini.");
        setQuiz(null);
      } else {
        setPaymentGate(null);
        setQuiz(data);
      }
    } catch {
      setError("Gagal memuat kuis");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuiz();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.quizId]);

  const handleCheckMidtransStatus = async (orderId: string) => {
    setPaying(true);
    setError("");
    setPaymentMessage("");
    try {
      const res = await fetch("/api/midtrans/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === "PAID") {
        await loadQuiz();
        return;
      }
      setPaymentMessage(data.message || data.error || "Status pembayaran belum lunas.");
      if (data.status === "EXPIRE" || data.status === "CANCEL" || data.status === "DENY") {
        await loadQuiz();
      }
    } catch {
      setError("Gagal mengecek status pembayaran.");
    } finally {
      setPaying(false);
    }
  };

  const handleCancelMidtrans = async (orderId?: string) => {
    setPaying(true);
    setError("");
    setPaymentMessage("");
    try {
      const res = await fetch("/api/midtrans/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          type: "QUIZ",
          itemId: params.quizId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Gagal membatalkan pembayaran.");
        return;
      }
      if (data.alreadyPaid) {
        await loadQuiz();
        return;
      }
      setPaymentMessage(
        data.message || "Pembayaran dibatalkan. Silakan pilih metode pembayaran baru."
      );
      setPaymentGate((prev) => (prev ? { ...prev, purchase: null } : prev));
    } catch {
      setError("Gagal membatalkan pembayaran.");
    } finally {
      setPaying(false);
    }
  };

  const handleMidtransPay = async () => {
    setPaying(true);
    setError("");
    setPaymentMessage("");
    try {
      const txRes = await fetch("/api/midtrans/create-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "QUIZ", itemId: params.quizId }),
      });
      const txData = await txRes.json();
      if (!txRes.ok) {
        setError(txData.error || "Gagal memulai pembayaran Midtrans");
        setPaying(false);
        return;
      }

      const snap = await loadMidtransSnap(
        txData.clientKey,
        Boolean(txData.isProduction)
      );

      snap.pay(txData.token, {
        onSuccess: async () => {
          const verifyRes = await fetch("/api/midtrans/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: txData.orderId }),
          });
          if (verifyRes.ok) {
            await loadQuiz();
          } else {
            setPaymentMessage("Pembayaran berhasil. Silakan muat ulang halaman.");
          }
          setPaying(false);
        },
        onPending: () => {
          setPaymentMessage(
            "Menunggu penyelesaian pembayaran Midtrans. Anda dapat cek status atau batalkan untuk ganti metode."
          );
          void loadQuiz();
          setPaying(false);
        },
        onError: () => {
          setError("Pembayaran Midtrans gagal diproses.");
          setPaying(false);
        },
        onClose: () => {
          void loadQuiz();
          setPaying(false);
        },
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat pembayaran Midtrans."
      );
      setPaying(false);
    }
  };

  const handlePurchase = async (simulateInstantPay: boolean) => {
    setPaying(true);
    setError("");
    setPaymentMessage("");
    try {
      const res = await fetch(`/api/quizzes/${params.quizId}/purchase`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethod: simulateInstantPay ? "SIMULASI_INSTAN" : "MANUAL_TRANSFER",
          paymentNote: paymentNote.trim() || undefined,
          simulateInstantPay,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memproses pembayaran");
        return;
      }
      if (simulateInstantPay || data.purchase?.status === "PAID") {
        await loadQuiz();
      } else {
        setPaymentMessage(data.message || "Konfirmasi pembayaran dikirim. Menunggu verifikasi admin.");
        setPaymentGate((prev) => (prev ? { ...prev, purchase: data.purchase } : prev));
      }
    } catch {
      setError("Terjadi kesalahan saat memproses pembayaran");
    } finally {
      setPaying(false);
    }
  };

  const handleAnswer = (questionId: string, optionId: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
  };

  const handleSubmit = async () => {
    if (!quiz) return;

    const unanswered = quiz.questions.filter((q) => !answers[q.id]);
    if (unanswered.length > 0) {
      setError(`Masih ada ${unanswered.length} soal yang belum dijawab.`);
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const payload = quiz.questions.map((q) => ({
        questionId: q.id,
        selectedOptionId: answers[q.id],
      }));

      const res = await fetch(`/api/quizzes/${params.quizId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: payload }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mengirim jawaban");
        return;
      }

      setResult(data);
    } catch {
      setError("Terjadi kesalahan. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-slate-600 font-semibold text-sm">Memuat soal kuis evaluasi...</p>
        </div>
      </div>
    );
  }

  if (paymentGate) {
    const isPending = paymentGate.purchase?.status === "PENDING";
    const isRejected = paymentGate.purchase?.status === "REJECTED";
    const midtransOrderMatch = paymentGate.purchase?.paymentNote?.match(
      /Midtrans Order:\s*([A-Za-z0-9-]+)/
    );
    const midtransOrderId = midtransOrderMatch?.[1];
    const isMidtransPending =
      isPending &&
      Boolean(midtransOrderId) &&
      paymentGate.purchase?.paymentMethod?.startsWith("MIDTRANS");

    return (
      <div className="min-h-screen bg-slate-50 py-12 px-4 flex items-center justify-center">
        <LoadingOverlay
          show={paying}
          title="Memproses pembayaran kuis..."
          subtitle="Mohon tunggu sebentar, sedang menghubungi server."
        />
        <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 shadow-sm p-8 space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold uppercase mb-1">
                Kuis Berbayar
              </span>
              <h1 className="text-xl font-black text-slate-900">{paymentGate.quiz.title}</h1>
              <p className="text-xs text-slate-500 mt-0.5">{paymentGate.quiz.course.title}</p>
            </div>
          </div>

          {paymentGate.quiz.description && (
            <p className="text-sm text-slate-600 bg-slate-50 rounded-2xl p-4 border border-slate-100">
              {paymentGate.quiz.description}
            </p>
          )}

          <div className="flex items-center justify-between bg-brand-50 border border-brand-200 rounded-2xl p-4">
            <span className="text-sm font-semibold text-slate-700">Biaya Akses Kuis</span>
            <span className="text-2xl font-black text-brand-600">
              {formatRupiah(paymentGate.quiz.price)}
            </span>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs text-slate-600">
            <p className="font-bold text-slate-800 flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-brand-500" />
              Instruksi Transfer Manual (Simulasi)
            </p>
            <p>Bank BCA: <span className="font-mono font-bold text-slate-900">1234-5678-90</span> a.n. CourseraID</p>
            <p>Setelah transfer, masukkan catatan/nomor referensi lalu kirim konfirmasi, atau gunakan tombol simulasi instan untuk demo.</p>
          </div>

          {isPending && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3 text-xs text-amber-900">
              <div className="font-medium">
                {isMidtransPending ? (
                  <>
                    Status: <strong>Menunggu Pembayaran Midtrans</strong>{" "}
                    <span className="font-mono text-[11px]">({midtransOrderId})</span>.
                    Selesaikan pembayaran atau klik Cek Status / Batalkan untuk ganti metode.
                  </>
                ) : (
                  <>
                    Status: <strong>Menunggu Verifikasi Admin</strong>. Anda juga dapat menekan tombol simulasi instan di bawah jika ingin langsung membuka kuis untuk demo.
                  </>
                )}
              </div>

              {isMidtransPending && midtransOrderId && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={paying}
                    onClick={() => handleCheckMidtransStatus(midtransOrderId)}
                    className="py-2 px-3 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold hover:bg-amber-100 transition-colors disabled:opacity-60 flex items-center justify-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Cek Status Pembayaran</span>
                  </button>
                  <button
                    type="button"
                    disabled={paying}
                    onClick={() => handleCancelMidtrans(midtransOrderId)}
                    className="py-2 px-3 rounded-xl bg-white border border-red-200 text-red-600 font-bold hover:bg-red-50 transition-colors disabled:opacity-60 flex items-center justify-center gap-1.5"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Batalkan & Ganti Metode</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {isRejected && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs text-red-700 font-medium">
              Pembayaran sebelumnya ditolak. Silakan kirim ulang konfirmasi pembayaran.
            </div>
          )}

          {paymentMessage && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-xs text-emerald-700 font-medium">
              {paymentMessage}
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={paying}
              onClick={handleMidtransPay}
              className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20"
            >
              <CreditCard className="w-4 h-4" />
              <span>
                {paying
                  ? "Menghubungkan Midtrans..."
                  : "Bayar via Midtrans (QRIS / VA / E-Wallet)"}
              </span>
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-200" />
              <span className="shrink mx-3 text-[11px] font-semibold uppercase text-slate-400">
                atau transfer manual
              </span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan / Referensi Transfer (opsional)
              </label>
              <input
                type="text"
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder="Contoh: Transfer BCA a.n. Budi - Ref #8821"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-300"
              />
            </div>

            <button
              type="button"
              disabled={paying}
              onClick={() => handlePurchase(false)}
              className="w-full py-3 bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-xl text-sm transition-colors disabled:opacity-60"
            >
              {paying ? "Memproses..." : "Kirim Konfirmasi Pembayaran (Manual)"}
            </button>

            <button
              type="button"
              disabled={paying}
              onClick={() => handlePurchase(true)}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm transition-colors disabled:opacity-60"
            >
              {paying ? "Memproses..." : "Simulasi Bayar Instan (Mode Demo)"}
            </button>

            <Link
              href={`/murid/courses/${params.courseId}/learn`}
              className="block text-center text-xs font-semibold text-slate-500 hover:text-slate-800 pt-1"
            >
              ← Kembali ke Materi Kursus
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (error && !quiz) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-4 max-w-md bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto" />
          <p className="text-slate-800 font-bold">{error}</p>
          <Link
            href="/murid/dashboard"
            className="inline-block px-5 py-2.5 bg-brand-500 text-white font-bold rounded-xl text-xs hover:bg-brand-600 transition-all hover:scale-[1.02] active:scale-95"
          >
            ← Kembali ke Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!quiz) return null;

  // Tampilan Hasil
  if (result) {
    return (
      <div className="min-h-screen bg-slate-50 py-12 px-4">
        <div className="max-w-2xl mx-auto">
          <div
            className={`rounded-3xl p-8 sm:p-10 text-center shadow-xl border ${result.isPassed
                ? "bg-emerald-50/90 border-emerald-300"
                : "bg-red-50/90 border-red-300"
              }`}
          >
            <div className="flex justify-center mb-4">
              {result.isPassed ? (
                <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shadow-md">
                  <Trophy className="w-10 h-10 text-amber-500" />
                </div>
              ) : (
                <div className="w-20 h-20 rounded-full bg-red-100 flex items-center justify-center text-red-600 shadow-md">
                  <XCircle className="w-10 h-10" />
                </div>
              )}
            </div>

            <h2 className="text-3xl font-black text-slate-900 mb-2">
              {result.isPassed ? "🎉 Selamat! Anda Lulus Kuis" : "Belum Memenuhi Passing Grade"}
            </h2>
            <p className="text-slate-600 text-sm mb-6 max-w-lg mx-auto">
              {result.isPassed
                ? `Luar biasa! Anda mencapai nilai ${result.score}% (di atas batas minimum ${result.passingScore ?? quiz.passingScore}%). Sertifikat resmi kelulusan telah diterbitkan!`
                : `Anda memperoleh nilai ${result.score}%. Syarat kelulusan sertifikat adalah minimal ${result.passingScore ?? quiz.passingScore}%. Pelajari kembali materi modul dan ulangi kuis.`}
            </p>

            <div className="grid grid-cols-3 gap-4 mb-8">
              <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
                <p className="text-3xl font-black text-slate-900">{result.score}%</p>
                <p className="text-xs text-slate-500 mt-1 font-medium">Nilai Anda</p>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
                <p className="text-3xl font-black text-emerald-600">{result.correctCount} / {result.totalQuestions}</p>
                <p className="text-xs text-slate-500 mt-1 font-medium">Jawaban Benar</p>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
                <p className="text-3xl font-black text-slate-700">{result.passingScore ?? quiz.passingScore}%</p>
                <p className="text-xs text-slate-500 mt-1 font-medium">Passing Grade</p>
              </div>
            </div>

            <div className="flex gap-3 justify-center flex-wrap pt-2">
              {result.isPassed && result.certificateCode && (
                <Link
                  href={`/certificate/${result.certificateCode}`}
                  className="px-6 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-xl text-sm shadow-md transition-all duration-200 hover:scale-[1.03] active:scale-95 flex items-center gap-2"
                >
                  <Award className="w-5 h-5 text-amber-950" />
                  <span>Buka Sertifikat Kelulusan</span>
                </Link>
              )}

              <Link
                href="/murid/dashboard"
                className="px-5 py-3 bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-xl text-sm shadow-md transition-all duration-200 hover:scale-[1.02] active:scale-95"
              >
                Dashboard Siswa
              </Link>

              {!result.isPassed && (
                <button
                  onClick={() => {
                    setResult(null);
                    setAnswers({});
                    setCurrentQ(0);
                  }}
                  className="px-5 py-3 bg-white text-slate-700 font-bold rounded-xl text-sm border border-slate-300 hover:bg-slate-50 shadow-sm transition-all duration-200 hover:scale-[1.02] active:scale-95 flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  Coba Kuis Lagi
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const totalQ = quiz.questions.length;
  if (totalQ === 0) {
    return (
      <div className="min-h-screen bg-slate-50 py-16 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 text-center shadow-sm space-y-4">
          <h1 className="text-xl font-black text-slate-900">{quiz.title}</h1>
          <p className="text-sm text-slate-500">
            Kuis ini belum memiliki soal. Silakan kembali ke materi kursus atau hubungi pengajar.
          </p>
          <Link
            href={`/murid/courses/${params.courseId}/learn`}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold rounded-xl"
          >
            <ChevronLeft className="w-4 h-4" />
            Kembali ke Materi
          </Link>
        </div>
      </div>
    );
  }

  const question = quiz.questions[currentQ];
  const answered = Object.keys(answers).length;
  const progress = (answered / totalQ) * 100;

  return (
    <div className="min-h-screen bg-slate-50 py-10">
      <LoadingOverlay
        show={submitting}
        title="Mengirim & menilai jawaban kuis..."
        subtitle="Mohon tunggu sebentar, sistem sedang menghitung nilai Anda."
      />
      <div className="max-w-3xl mx-auto px-4 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Link
            href={`/murid/courses/${params.courseId}/learn`}
            className="p-2 rounded-xl hover:bg-slate-200 text-slate-600 transition-all hover:scale-[1.05] active:scale-95"
          >
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-xl font-black text-slate-900">{quiz.title}</h1>
            <p className="text-xs text-slate-500">
              {quiz.course.title} · Passing Grade Kelulusan: <strong className="text-slate-800">{quiz.passingScore}%</strong>
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-600 mb-2 font-semibold">
            <span>
              Soal {currentQ + 1} dari {totalQ}
            </span>
            <span className="flex items-center gap-1 text-slate-500 font-mono">
              <Clock className="w-3.5 h-3.5 text-brand-500" />
              {answered} dari {totalQ} terjawab
            </span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-brand-500 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Question Card */}
        {question && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-3.5">
              <span className="flex-shrink-0 w-8 h-8 rounded-xl bg-brand-500 text-white text-sm font-black flex items-center justify-center shadow-sm">
                {currentQ + 1}
              </span>
              <p className="text-base font-semibold text-slate-900 leading-relaxed pt-0.5">
                {question.text}
              </p>
            </div>

            <div className="space-y-3">
              {question.options.map((option, idx) => {
                const isSelected = answers[question.id] === option.id;
                return (
                  <button
                    key={option.id}
                    onClick={() => handleAnswer(question.id, option.id)}
                    className={`w-full text-left p-4 rounded-xl border-2 transition-all duration-150 flex items-center gap-3 hover:scale-[1.01] active:scale-95 ${isSelected
                        ? "border-brand-500 bg-brand-50/80 text-brand-800 shadow-sm"
                        : "border-slate-200 bg-white hover:border-brand-200 hover:bg-slate-50 text-slate-700"
                      }`}
                  >
                    <span
                      className={`flex-shrink-0 w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold transition-all ${isSelected
                          ? "border-brand-500 bg-brand-500 text-white shadow-sm"
                          : "border-slate-300 text-slate-500"
                        }`}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="font-medium text-sm leading-snug">{option.text}</span>
                    {isSelected && (
                      <CheckCircle className="w-5 h-5 ml-auto text-brand-500 flex-shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-2 text-red-700 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Navigation */}
        <div className="flex gap-3">
          {currentQ > 0 && (
            <button
              onClick={() => setCurrentQ((p) => p - 1)}
              className="px-5 py-2.5 border border-slate-200 text-slate-700 font-bold rounded-xl text-sm hover:bg-slate-50 transition-all hover:scale-[1.02] active:scale-95"
            >
              ← Soal Sebelumnya
            </button>
          )}

          {currentQ < totalQ - 1 ? (
            <button
              onClick={() => setCurrentQ((p) => p + 1)}
              className="px-6 py-2.5 bg-brand-500 text-white font-bold rounded-xl text-sm hover:bg-brand-600 transition-all duration-200 hover:scale-[1.02] active:scale-95 ml-auto shadow-md"
            >
              Soal Berikutnya →
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="px-7 py-2.5 bg-emerald-600 text-white font-bold rounded-xl text-sm hover:bg-emerald-500 transition-all duration-200 hover:scale-[1.02] active:scale-95 ml-auto shadow-lg disabled:opacity-70 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Mengoreksi...
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  Kirim & Selesaikan Kuis
                </>
              )}
            </button>
          )}
        </div>

        {/* Question Navigator */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold text-slate-700 mb-3 uppercase tracking-wider">
            Lembar Jawaban ({answered}/{totalQ} Terisi)
          </p>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {quiz.questions.map((q, idx) => (
              <button
                key={q.id}
                onClick={() => setCurrentQ(idx)}
                className={`h-9 rounded-lg text-xs font-bold transition-all duration-150 hover:scale-105 active:scale-95 ${idx === currentQ
                    ? "bg-brand-500 text-white shadow-md ring-2 ring-brand-300"
                    : answers[q.id]
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
