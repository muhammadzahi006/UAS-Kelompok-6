import { Loader2 } from "lucide-react";

export default function PengajarLoading() {
  return (
    <div className="py-16 px-4 flex items-center justify-center">
      <div className="bg-white border border-slate-200 shadow-sm rounded-3xl px-8 py-7 flex flex-col items-center gap-3 text-center max-w-xs w-full">
        <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-900">Memuat Studio Pengajar...</p>
          <p className="text-xs text-slate-500 mt-1">
            Sedang menyiapkan kursus, peserta, dan pendapatan.
          </p>
        </div>
      </div>
    </div>
  );
}
