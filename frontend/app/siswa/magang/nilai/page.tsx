"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { SiswaNilaiPkl } from "@/components/magang/SiswaNilaiPkl";
import { KepalaHalamanPkl } from "@/components/magang/SeksiPkl";
import { useIsAppMode } from "@/lib/pwaInstall";

export default function SiswaNilaiPklPage() {
  const router = useRouter();
  const appMode = useIsAppMode();

  return (
    <div className="space-y-5">
      <KepalaHalamanPkl judul="Nilai & Sertifikat PKL" />
      {appMode ? (
        <div className="lg:hidden">
          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">PKL</p>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Nilai & Sertifikat</h1>
        </div>
      ) : (
        <div className="relative -mx-4 -mt-4 lg:hidden" style={{ background: "#D7263D" }}>
          <div data-pkl-header className="relative flex items-center px-4 pb-4 pt-4">
            <button type="button" onClick={() => router.push("/siswa/dashboard")}
              className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
              <ChevronLeft size={18} />
            </button>
            <h1 className="absolute inset-x-0 text-center text-base font-bold text-white">Nilai & Sertifikat PKL</h1>
          </div>
        </div>
      )}
      <SiswaNilaiPkl />
    </div>
  );
}
