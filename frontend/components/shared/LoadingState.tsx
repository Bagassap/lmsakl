"use client";

import { Loader2 } from "lucide-react";

export function LoadingState({ teks = "Loading...", className = "py-16" }: { teks?: string; className?: string }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 ${className}`} role="status" aria-live="polite">
      <Loader2 size={30} className="animate-spin text-[#D7263D] dark:text-[#F5A3AE]" />
      <p className="text-sm font-bold text-slate-600 dark:text-slate-300">{teks}</p>
    </div>
  );
}
