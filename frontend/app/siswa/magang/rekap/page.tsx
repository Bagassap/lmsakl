"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { FileUp, BarChart3, ChevronLeft, CalendarCheck2 } from "lucide-react";
import { SiswaLaporDiriPanel } from "@/components/magang/SiswaLaporDiriPanel";
import { SiswaLaporanPanel } from "@/components/magang/SiswaLaporanPanel";
import { SiswaKehadiranPanel } from "@/components/magang/SiswaKehadiranPanel";
import { AppTabs } from "@/components/app/AppUI";
import { useIsAppMode } from "@/lib/pwaInstall";
import { KategoriSampingPkl } from "@/components/magang/SeksiPkl";

type Category = "kehadiran" | "lapor-diri" | "laporan";

export default function SiswaMagangRekapPage() {
  const router = useRouter();
  const appMode = useIsAppMode();
  const [category, setCategory] = useState<Category>("kehadiran");

  return (
    <div className="space-y-6">

      <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-stretch">
        <div>
          <KategoriSampingPkl value={category} onChange={setCategory}
            items={[{ key: "kehadiran", label: "Kehadiran", ikon: CalendarCheck2, warna: "#1745B0" }, { key: "lapor-diri", label: "Lapor Diri", ikon: FileUp, warna: "#D7263D" }, { key: "laporan", label: "Laporan Akhir", ikon: BarChart3, warna: "#2962FF" }]} />
          {appMode ? (
            <div className="space-y-5 lg:hidden">
              <div>
                <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">PKL</p>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Rekap PKL</h1>
              </div>
              <AppTabs tabs={[["kehadiran", "Kehadiran"], ["lapor-diri", "Lapor Diri"], ["laporan", "Laporan"]] as const} value={category} onChange={setCategory} layoutId="app-rekap-tab" />
            </div>
          ) : (
          <div className="relative -mx-4 -mt-4 lg:hidden" style={{ background: "#D7263D" }}>
            <div data-pkl-header className="relative flex items-center px-4 pb-3 pt-4">
              <button type="button" onClick={() => router.push("/siswa/dashboard")}
                className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
                <ChevronLeft size={18} />
              </button>
              <h1 className="absolute inset-x-0 text-center text-base font-bold text-white">Rekap PKL</h1>
            </div>
            <div className="rounded-t-[28px] bg-[#FFFFFF] px-4 py-3 dark:bg-[#1E293B]">
            <div className="isolate flex gap-1.5 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-700">
              <button type="button" onClick={() => setCategory("kehadiran")}
                className="relative flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-bold transition-colors"
                style={{ color: category === "kehadiran" ? "#FFFFFF" : "#94a3b8" }}>
                {category === "kehadiran" && (
                  <motion.span layoutId="rekapPklTabPill" className="absolute inset-0 rounded-xl"
                    style={{ background: "#D7263D" }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
                )}
                <span className="relative z-10 flex items-center gap-1.5"><CalendarCheck2 size={15} /> Kehadiran</span>
              </button>
              <button type="button" onClick={() => setCategory("lapor-diri")}
                className="relative flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-bold transition-colors"
                style={{ color: category === "lapor-diri" ? "#fff" : "#94a3b8" }}>
                {category === "lapor-diri" && (
                  <motion.span layoutId="rekapPklTabPill" className="absolute inset-0 rounded-xl"
                    style={{ background: "#D7263D" }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
                )}
                <span className="relative z-10 flex items-center gap-1.5"><FileUp size={15} /> Lapor Diri</span>
              </button>
              <button type="button" onClick={() => setCategory("laporan")}
                className="relative flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-bold transition-colors"
                style={{ color: category === "laporan" ? "#FFFFFF" : "#94a3b8" }}>
                {category === "laporan" && (
                  <motion.span layoutId="rekapPklTabPill" className="absolute inset-0 rounded-xl"
                    style={{ background: "#D7263D" }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
                )}
                <span className="relative z-10 flex items-center gap-1.5"><BarChart3 size={15} /> Laporan</span>
              </button>
            </div>
            </div>
          </div>
          )}
        </div>

        {category === "kehadiran" ? <SiswaKehadiranPanel /> : category === "lapor-diri" ? <SiswaLaporDiriPanel /> : <SiswaLaporanPanel />}
      </div>
    </div>
  );
}
