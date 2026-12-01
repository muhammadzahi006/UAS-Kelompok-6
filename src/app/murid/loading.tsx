import { Loader2 } from "lucide-react";

export default function MuridLoading() {
  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center bg-slate-50 px-4">
      <div className="bg-white border border-slate-200 shadow-sm rounded-3xl px-8 py-7 flex flex-col items-center gap-3 text-center max-w-xs w-full">
        <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-900">Memuat Ruang Belajar...</p>
          <p className="text-xs text-slate-500 mt-1">
            Sedang menyiapkan materi dan progres belajar kamu.
          </p>
        </div>
      </div>
    </div>
  );
}
