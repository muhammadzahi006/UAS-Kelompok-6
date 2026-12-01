"use client";

import { useState, Suspense } from "react";
import { createClient } from "@/lib/supabase/browser";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import EduvibeLogo from "@/components/layout/EduvibeLogo";
import {
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  Shield,
  Presentation,
  GraduationCap,
  Sparkles,
} from "lucide-react";

// Akun Demo Pengujian yang Terhubung Langsung ke Database Supabase
const DEMO_ROLES = [
  {
    role: "ADMIN" as const,
    label: "Admin",
    icon: Shield,
    badgeClass: "bg-purple-100 text-purple-700 border-purple-200",
    activeClass: "border-purple-500 bg-purple-50 ring-2 ring-purple-200",
    accounts: [
      {
        name: "Super Administrator",
        email: "admin@eduvibe.id",
        password: "admin123",
      },
    ],
  },
  {
    role: "PENGAJAR" as const,
    label: "Pengajar",
    icon: Presentation,
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    activeClass: "border-amber-500 bg-amber-50 ring-2 ring-amber-200",
    accounts: [
      {
        name: "Drs. Bambang Sudiro, M.Pd",
        email: "pengajar@eduvibe.id",
        password: "pengajar123",
      },
      {
        name: "Nurul Aini, S.Si, M.Mat",
        email: "pengajar2@eduvibe.id",
        password: "pengajar123",
      },
      {
        name: "Arief Wibowo, S.Pd, M.Sc",
        email: "arief.wibowo@eduvibe.id",
        password: "pengajar123",
      },
      {
        name: "Dr. Dewi Permatasari, M.Pd",
        email: "dewi.permata@eduvibe.id",
        password: "pengajar123",
      },
      {
        name: "Dr. Rahmat Hidayat, M.Si",
        email: "rahmat.hidayat@eduvibe.id",
        password: "pengajar123",
      },
    ],
  },
  {
    role: "MURID" as const,
    label: "Murid",
    icon: GraduationCap,
    badgeClass: "bg-blue-100 text-blue-700 border-blue-200",
    activeClass: "border-brand-500 bg-brand-50 ring-2 ring-brand-200",
    accounts: [
      {
        name: "Budi Santoso",
        email: "murid@eduvibe.id",
        password: "murid123",
      },
      {
        name: "Dewi Anggraini",
        email: "murid2@eduvibe.id",
        password: "murid123",
      },
      {
        name: "Reza Fahlevi",
        email: "murid3@eduvibe.id",
        password: "murid123",
      },
      {
        name: "Anisa Rahma",
        email: "murid4@eduvibe.id",
        password: "murid123",
      },
      {
        name: "Fajar Nugroho",
        email: "murid5@eduvibe.id",
        password: "murid123",
      },
    ],
  },
];

function LoginForm() {
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [selectedRole, setSelectedRole] = useState<"ADMIN" | "PENGAJAR" | "MURID">("MURID");
  const [selectedEmail, setSelectedEmail] = useState<string | null>(null);

  const supabase = createClient();

  const activeRoleGroup =
    DEMO_ROLES.find((r) => r.role === selectedRole) || DEMO_ROLES[2];

  const handleSelectAccount = (
    role: "ADMIN" | "PENGAJAR" | "MURID",
    acc: { name: string; email: string; password: string }
  ) => {
    setSelectedRole(role);
    setEmail(acc.email);
    setPassword(acc.password);
    setSelectedEmail(acc.email);
    setErrorMessage("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage("");

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        throw error;
      }

      const profileRes = await fetch("/api/auth/profile", { cache: "no-store" });
      const rawCallback = searchParams.get("callbackUrl");
      let targetUrl =
        rawCallback && rawCallback.startsWith("/") && !rawCallback.startsWith("//")
          ? rawCallback
          : null;
      if (!targetUrl && profileRes.ok) {
        const profileData = await profileRes.json();
        const role = profileData?.user?.role;
        if (role === "ADMIN") targetUrl = "/admin/dashboard";
        else if (role === "PENGAJAR") targetUrl = "/pengajar/dashboard";
        else targetUrl = "/murid/dashboard";
      }
      // Gunakan navigasi langsung agar cookie sesi baru terbaca middleware & tidak bentrok dengan router cache
      window.location.assign(targetUrl || "/");
      return;
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Gagal masuk. Periksa email dan password akun Anda."
      );
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md w-full space-y-6 bg-white p-8 sm:p-10 rounded-3xl border border-slate-200 shadow-2xl">
      {/* Brand & Title */}
      <div className="text-center">
        <div className="flex justify-center mb-3">
          <EduvibeLogo size={46} className="shadow-md" />
        </div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">
          Masuk ke Eduvibe
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Platform Bimbingan & Kursus Matematika SMA Terpadu
        </p>
      </div>

      {/* Quick Demo Script Role Box */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Sparkles className="w-4 h-4 text-brand-500" />
            <span>Login Cepat Pengujian (Semua Akun):</span>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          Pilih role lalu klik akun dummy di bawah untuk mengisi email &amp; sandi otomatis:
        </p>

        <div className="grid grid-cols-3 gap-2">
          {DEMO_ROLES.map((group) => {
            const IconComponent = group.icon;
            const isRoleActive = selectedRole === group.role;

            return (
              <button
                key={group.role}
                type="button"
                onClick={() => handleSelectAccount(group.role, group.accounts[0])}
                className={`p-2 rounded-xl border text-center transition-all flex flex-col items-center gap-1 shadow-xs ${
                  isRoleActive
                    ? group.activeClass
                    : "bg-white border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className={`p-1.5 rounded-lg ${group.badgeClass}`}>
                  <IconComponent className="w-3.5 h-3.5" />
                </div>
                <span className="text-[11px] font-black text-slate-800 leading-tight">
                  {group.label} ({group.accounts.length})
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
          {activeRoleGroup.accounts.map((acc) => {
            const isSelected = selectedEmail === acc.email;
            return (
              <button
                key={acc.email}
                type="button"
                onClick={() => handleSelectAccount(activeRoleGroup.role, acc)}
                className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition-all flex items-center justify-between gap-2 ${
                  isSelected
                    ? "bg-white border-brand-500 ring-1 ring-brand-300 shadow-xs"
                    : "bg-white/80 border-slate-200 hover:border-slate-300 hover:bg-white"
                }`}
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 truncate">{acc.name}</p>
                  <p className="text-[11px] font-mono text-slate-500 truncate">{acc.email}</p>
                </div>
                <span className="text-[10px] font-bold text-brand-600 shrink-0">
                  {isSelected ? "Terpilih ✓" : "Pilih"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {errorMessage && (
        <div className="flex items-center gap-2 p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs font-medium rounded-xl">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main Login Form */}
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5 tracking-wider">
            Alamat Email
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setSelectedEmail(null);
              }}
              placeholder="nama@eduvibe.id"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5 tracking-wider">
            Kata Sandi
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setSelectedEmail(null);
              }}
              placeholder="••••••••"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white transition-all font-mono"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full mt-2 flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-white font-bold text-sm bg-brand-500 hover:bg-brand-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500 shadow-md hover:shadow-lg transition-all duration-200 hover:scale-[1.02] active:scale-95 disabled:opacity-50"
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              Memverifikasi Akun...
            </span>
          ) : (
            <>
              <span>Masuk ke Akun</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {/* Footer Info */}
      <div className="text-center pt-1 border-t border-slate-100">
        <p className="text-xs text-slate-500">
          Belum memiliki akun siswa?{" "}
          <Link
            href="/register"
            className="font-bold text-brand-600 hover:text-brand-700 underline"
          >
            Daftar gratis di sini
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-brand-50/40 via-white to-slate-50">
      <Suspense
        fallback={
          <div className="text-slate-500 text-sm font-semibold flex items-center gap-2">
            <span className="w-4 h-4 border-2 border-brand-500 border-t-transparent rounded-full animate-spin"></span>
            Memuat portal login...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
