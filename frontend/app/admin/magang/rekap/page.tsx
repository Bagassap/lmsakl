"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { FileBarChart, FileUp, BarChart3, ChevronLeft } from "lucide-react";
import { AdminLaporDiriPanel } from "@/components/magang/AdminLaporDiriPanel";
import { AdminLaporanPanel } from "@/components/magang/AdminLaporanPanel";
import type { LaporanAkhirRow } from "@/components/magang/laporan-akhir-types";
import { AppTabs } from "@/components/app/AppUI";
import { useIsAppMode } from "@/lib/pwaInstall";

type Category = "lapor-diri" | "laporan";

export default function AdminMagangRekapPage() {
  const router = useRouter();
  const appMode = useIsAppMode();
  const [category, setCategory] = useState<Category>("lapor-diri");
  const [summary, setSummary] = useState({ sudahLapor: 0, belumLapor: 0, total: 0 });
  const [laporanRows, setLaporanRows] = useState<LaporanAkhirRow[]>([]);
  const [, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/magang/lapor-diri").then((r) => r.json()).catch(() => null),
      fetch("/api/magang/laporan-akhir").then((r) => r.json()).catch(() => null),
    ]).then(([lapor, laporan]) => {
      if (lapor?.summary) setSummary(lapor.summary);
      if (Array.isArray(laporan)) setLaporanRows(laporan);
    }).finally(() => setLoading(false));
  }, []);

  const menungguReview = laporanRows.filter((r) => r.laporan?.status === "TERKIRIM").length;

  return (
    <div className="space-y-6">
      <div className="hidden overflow-hidden rounded-2xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800 lg:block">
        <div className="relative flex items-center gap-3 sm:gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.4),inset_0_-2px_3px_rgba(0,0,0,0.25),0_2px_4px_rgba(215,38,61,0.35)] sm:h-14 sm:w-14"
            style={{ background: "linear-gradient(145deg, #F0566A 0%, #D7263D 55%, #A61B2E 100%)" }}>
            <FileBarChart size={22} className="text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)] sm:hidden" />
            <FileBarChart size={26} className="hidden text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)] sm:block" />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">PKL</span>
            <h1 className="text-xl font-extrabold leading-tight text-slate-800 dark:text-white sm:text-2xl">Rekap &amp; Laporan PKL</h1>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-[280px_1fr]">
        <div>
          <div className="hidden rounded-3xl border border-slate-100 bg-white p-8 shadow-lg dark:border-slate-700 dark:bg-slate-800 lg:block">
            <p className="mb-4 text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">Kategori</p>
            <div className="flex flex-col gap-4">
              <button type="button" onClick={() => setCategory("lapor-diri")}
                className="relative flex h-32 flex-col justify-between overflow-hidden rounded-2xl bg-primary px-5 py-5 text-left text-white transition-all hover:scale-[1.01] active:scale-[0.99]"
                style={{
                  boxShadow: category === "lapor-diri" ? "0 8px 24px rgba(215,38,61,0.35)" : "0 8px 24px rgba(0,0,0,0.15)",
                  outline: category === "lapor-diri" ? "2px solid #D7263D" : "none",
                  outlineOffset: "3px",
                }}>
                <div className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/10" />
                <div className="relative flex h-9 w-9 items-center justify-center rounded-2xl bg-white/20">
                  <FileUp size={16} />
                </div>
                <div className="relative min-w-0">
                  <p className="truncate text-xl font-black leading-tight">Lapor Diri</p>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-white/75">{summary.sudahLapor}/{summary.total} sudah lapor bulan ini</p>
                </div>
              </button>

              <button type="button" onClick={() => setCategory("laporan")}
                className="relative flex h-32 flex-col justify-between overflow-hidden rounded-2xl px-5 py-5 text-left transition-all hover:scale-[1.01] active:scale-[0.99]"
                style={{
                  background: "#A1F919", color: "#000000",
                  boxShadow: category === "laporan" ? "0 8px 24px rgba(161,249,25,0.35)" : "0 8px 24px rgba(0,0,0,0.15)",
                  outline: category === "laporan" ? "2px solid #A1F919" : "none",
                  outlineOffset: "3px",
                }}>
                <div className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full bg-[#000000]/10" />
                <div className="relative flex h-9 w-9 items-center justify-center rounded-2xl bg-[#000000]/15">
                  <BarChart3 size={16} />
                </div>
                <div className="relative min-w-0">
                  <p className="truncate text-xl font-black leading-tight">Laporan</p>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-[#000000]/75">{menungguReview} menunggu review</p>
                </div>
              </button>
            </div>
          </div>

          {appMode ? (
            <div className="space-y-5 lg:hidden">
              <div>
                <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">PKL</p>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Rekap &amp; Laporan PKL</h1>
              </div>
              <AppTabs
                tabs={[["lapor-diri", "Lapor Diri"], ["laporan", menungguReview > 0 ? `Laporan (${menungguReview})` : "Laporan"]] as const}
                value={category} onChange={setCategory} layoutId="app-rekap-admin-tab" />
            </div>
          ) : (
          <div className="relative -mx-4 -mt-4 lg:hidden" style={{ background: "#D7263D" }}>
            <div className="app-header-row relative flex items-center px-4 pb-3 pt-4">
              <button type="button" onClick={() => router.push("/admin/dashboard")}
                className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white active:bg-white/25">
                <ChevronLeft size={18} />
              </button>
              <h1 className="absolute inset-x-0 text-center text-base font-bold text-white">Rekap &amp; Laporan PKL</h1>
            </div>
            <div className="rounded-t-[28px] bg-[#FFFFFF] px-4 py-3 dark:bg-[#1E293B]">
              <div className="rounded-3xl bg-white p-3 shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:bg-[#1E293B]">
                <div className="isolate flex gap-1.5 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-800/60">
                  <button type="button" onClick={() => setCategory("lapor-diri")}
                    className="relative flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-bold transition-colors"
                    style={{ color: category === "lapor-diri" ? "#fff" : "#94a3b8" }}>
                    {category === "lapor-diri" && (
                      <motion.span layoutId="rekapMagangAdminTabPill" className="absolute inset-0 rounded-xl bg-primary"
                        transition={{ type: "spring", stiffness: 500, damping: 35 }} />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5"><FileUp size={15} /> Lapor Diri</span>
                  </button>
                  <button type="button" onClick={() => setCategory("laporan")}
                    className="relative flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-bold transition-colors"
                    style={{ color: category === "laporan" ? "#000000" : "#94a3b8" }}>
                    {category === "laporan" && (
                      <motion.span layoutId="rekapMagangAdminTabPill" className="absolute inset-0 rounded-xl"
                        style={{ background: "#A1F919" }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5"><BarChart3 size={15} /> Laporan</span>
                    {menungguReview > 0 && (
                      <span className="absolute -right-1 -top-1 z-10 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#A1F919] px-1 text-[9px] font-bold text-black">
                        {menungguReview}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
          )}
        </div>

        {category === "lapor-diri" ? <AdminLaporDiriPanel /> : <AdminLaporanPanel />}
      </div>
    </div>
  );
}
