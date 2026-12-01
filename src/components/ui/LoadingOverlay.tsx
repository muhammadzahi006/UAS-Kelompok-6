import { Loader2 } from "lucide-react";

interface LoadingOverlayProps {
  show: boolean;
  title?: string;
  subtitle?: string;
}

export default function LoadingOverlay({
  show,
  title = "Memproses...",
  subtitle = "Mohon tunggu sebentar.",
}: LoadingOverlayProps) {
  if (!show) return null;

  return (
    <div
      className="fixed inset-0 z-[95] bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="status"
      aria-live="polite"
    >
      <div className="bg-white border border-slate-200 shadow-2xl rounded-2xl px-6 py-5 flex items-center gap-3.5 max-w-sm w-full">
        <Loader2 className="w-6 h-6 text-brand-600 animate-spin shrink-0" />
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-900">{title}</p>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}
