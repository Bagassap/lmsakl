"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { KartuSertifikatPklSaya } from "@/components/magang/SertifikatPkl";
import { useIsAppMode } from "@/lib/pwaInstall";

export default function SiswaMagangSertifikatPage() {
  const router = useRouter();
  const app = useIsAppMode();
  return (
    <div className="space-y-4 pb-24">
      {app ? (
        <div data-pkl-header className="flex items-center gap-2.5 lg:hidden">
          <button type="button" onClick={() => router.push("/siswa/magang")} aria-label="Kembali"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#D7263D] shadow-[0_6px_16px_-10px_rgba(166,27,46,0.5)] dark:bg-[#1E293B] dark:text-[#93C5FD]">
            <ChevronLeft size={16} />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-lg font-extrabold text-slate-900 dark:text-white">Sertifikat PKL</h1>
        </div>
      ) : (
        <div className="relative -mx-4 -mt-4 lg:hidden" style={{ background: "#D7263D" }}>
          <div data-pkl-header className="app-header-row relative flex items-center px-4 pb-3 pt-4">
            <button type="button" onClick={() => router.push("/siswa/magang")} aria-label="Kembali"
              className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
              <ChevronLeft size={18} />
            </button>
            <h1 className="absolute inset-x-14 truncate text-center text-base font-bold text-white">Sertifikat PKL</h1>
          </div>
          <div className="-mb-4 h-7 rounded-t-[28px] bg-surface dark:bg-[#0F172A]" />
        </div>
      )}
      <KartuSertifikatPklSaya />
    </div>
  );
}
