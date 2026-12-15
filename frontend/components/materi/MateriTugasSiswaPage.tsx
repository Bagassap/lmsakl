"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { BookOpen, ChevronLeft, ChevronRight, LayoutGrid, Search, Send } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { MateriSiswaPage } from "./MateriSiswaPage";
import { TugasListCardSiswa } from "@/components/tugas/TugasListCardSiswa";
import { SubmitTugasModal } from "@/components/tugas/SubmitTugasModal";
import { SubmisiSayaModal } from "@/components/tugas/SubmisiSayaModal";
import { isTugasActive } from "@/components/tugas/types";
import type { TugasItem, TugasSubmisiItem } from "@/components/tugas/types";
import type { MateriItem } from "./MateriFormModal";
import { SiswaAppMateriTugas } from "./SiswaAppMateriTugas";
import { useIsAppMode } from "@/lib/pwaInstall";

type Category = "materi" | "tugas";

export function MateriTugasSiswaPage() {
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const appMode = useIsAppMode();
  const [materiList, setMateriList] = useState<MateriItem[]>([]);
  const [tugasList, setTugasList] = useState<TugasItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<Category>(() => (searchParams.get("tab") === "tugas" ? "tugas" : "materi"));
  const [searchMateri, setSearchMateri] = useState("");
  const [searchTugas, setSearchTugas] = useState("");

  const [submitTarget, setSubmitTarget] = useState<TugasItem | null>(null);
  const [detailTarget, setDetailTarget] = useState<{ s: TugasSubmisiItem; t: TugasItem } | null>(null);
  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [m, t] = await Promise.all([
        fetch("/api/materi").then((r) => r.json()),
        fetch("/api/tugas").then((r) => r.json()),
      ]);
      setMateriList(Array.isArray(m) ? m : []);
      setTugasList(Array.isArray(t) ? t : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  function handleKumpulkan(t: TugasItem) {
    setSubmitTarget(t);
  }

  async function doSubmit(fd: FormData) {
    try {
      const res = await fetch("/api/tugas/submisi", { method: "POST", body: fd });
      if (res.ok) {
        const submisi: TugasSubmisiItem = await res.json();
        const tugas = submitTarget;
        if (tugas?.tipe === "PILIHAN_GANDA" && typeof submisi.nilai === "number") {
          toast.success(`Nilai kamu: ${submisi.nilai}`, submisi.nilai === 100 ? "Semua jawaban benar!" : "Tugas berhasil dikumpulkan dan langsung dinilai.");
          setSubmitTarget(null);
          setDetailTarget({ s: submisi, t: tugas });
        } else {
          toast.success("Tugas berhasil dikumpulkan!", "Guru/Admin akan mereview tugasmu.");
          setSubmitTarget(null);
        }
        loadAll();
      } else {
        const d = await res.json().catch(() => ({}));
        toast.error("Gagal mengumpulkan", d.message ?? "Coba lagi");
      }
    } catch {
      toast.error("Server tidak dapat dijangkau", "Periksa koneksi internet dan coba lagi. Kalau file cukup besar, coba jaringan yang lebih stabil.");
    }
  }

  const active = tugasList.filter((t) => isTugasActive(t));
  const perluDikerjakan = active.filter((t) => !t.submisi || t.submisi.length === 0).length;

  const classic = (
    <div className="space-y-6">

      <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-[240px_1fr]">
        <div>
          <div className="hidden rounded-3xl bg-white p-4 shadow-sm dark:bg-slate-800 lg:block">
            <div className="flex items-center gap-2 px-1 pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D7263D]/10 text-[#D7263D] dark:bg-[#D7263D]/30 dark:text-[#F5A3AE]"><LayoutGrid size={14} /></span>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Kategori</p>
            </div>
            <div className="space-y-2">
              {([["materi", "Materi", BookOpen, "#D7263D", 0], ["tugas", "Tugas", Send, "#D97706", perluDikerjakan]] as const).map(([key, label, Ikon, warna, badge]) => {
                const aktif = category === key;
                return (
                  <button key={key} type="button" onClick={() => setCategory(key)}
                    className={`group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl p-2.5 text-left transition-all ${aktif ? "shadow-sm" : "hover:bg-slate-50 dark:hover:bg-slate-900/40"}`}
                    style={aktif ? { background: `${warna}14` } : undefined}>
                    {aktif && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full" style={{ background: warna }} />}
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors"
                      style={aktif ? { background: warna, color: "#fff" } : { background: `${warna}1A`, color: warna }}>
                      <Ikon size={17} />
                    </span>
                    <span className={`min-w-0 flex-1 truncate text-sm ${aktif ? "font-extrabold text-slate-900 dark:text-white" : "font-semibold text-slate-600 dark:text-slate-300"}`}>{label}</span>
                    {badge > 0 && <span className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: warna }}>{badge}</span>}
                    <ChevronRight size={15} className={`shrink-0 transition-transform ${aktif ? "translate-x-0" : "-translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100"}`} style={{ color: warna }} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative -mx-4 -mt-4 lg:hidden" style={{ background: "#D7263D" }}>
            <div className="relative flex items-center px-4 pb-3 pt-4">
              <button type="button" onClick={() => router.push("/siswa/dashboard")}
                className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
                <ChevronLeft size={18} />
              </button>
              <h1 className="absolute inset-x-0 text-center text-base font-bold text-white">Materi & Tugas</h1>
            </div>
            <div className="rounded-t-[28px] bg-[#FFFFFF] px-4 py-3 dark:bg-[#1E293B]">
            <div className="space-y-3 rounded-3xl bg-white p-3 shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:bg-[#1E293B]">
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 dark:text-slate-500" />
                {category === "materi" ? (
                  <input value={searchMateri} onChange={(e) => setSearchMateri(e.target.value)}
                    placeholder="Cari judul materi, mapel..."
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-700 outline-none focus:border-[#D7263D] focus:ring-2 focus:ring-[#D7263D]/15 dark:border-slate-600 dark:bg-slate-900/40 dark:text-slate-200" />
                ) : (
                  <input value={searchTugas} onChange={(e) => setSearchTugas(e.target.value)}
                    placeholder="Cari nama tugas atau mapel..."
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-700 outline-none focus:border-[#D7263D] focus:ring-2 focus:ring-[#D7263D]/15 dark:border-slate-600 dark:bg-slate-900/40 dark:text-slate-200" />
                )}
              </div>

              <div className="isolate flex gap-1.5 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-700">
                <button type="button" onClick={() => setCategory("materi")}
                  className="relative flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-bold transition-colors"
                  style={{ color: category === "materi" ? "#fff" : "#94a3b8" }}>
                  {category === "materi" && (
                    <motion.span layoutId="materiTugasTabPill" className="absolute inset-0 rounded-xl"
                      style={{ background: "#D7263D" }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5"><BookOpen size={15} /> Materi</span>
                </button>
                <button type="button" onClick={() => setCategory("tugas")}
                  className="relative flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-bold transition-colors"
                  style={{ color: category === "tugas" ? "#0F172A" : "#94a3b8" }}>
                  {category === "tugas" && (
                    <motion.span layoutId="materiTugasTabPill" className="absolute inset-0 rounded-xl"
                      style={{ background: "#D97706" }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5"><Send size={15} /> Tugas</span>
                  {perluDikerjakan > 0 && (
                    <span className="absolute -right-1 -top-1 z-10 flex h-4 min-w-4 items-center justify-center rounded-xl bg-[#D7263D] px-1 text-[9px] font-bold text-white">
                      {perluDikerjakan}
                    </span>
                  )}
                </button>
              </div>
            </div>
            </div>
          </div>
        </div>

        {category === "materi" ? (
          <MateriSiswaPage embedded search={searchMateri} onSearchChange={setSearchMateri} />
        ) : (
          <TugasListCardSiswa
            tugasList={tugasList}
            loading={loading}
            onKumpulkan={handleKumpulkan}
            onLihatDetail={(s, t) => setDetailTarget({ s, t })}
            search={searchTugas}
            onSearchChange={setSearchTugas}
          />
        )}
      </div>

    </div>
  );

  const modals = (
    <>
      <SubmitTugasModal tugas={submitTarget} onClose={() => setSubmitTarget(null)} onSubmit={doSubmit} />

      <SubmisiSayaModal
        target={detailTarget?.s ?? null}
        judul={detailTarget?.t.judul}
        tipe={detailTarget?.t.tipe}
        onClose={() => setDetailTarget(null)}
        onKirimUlang={() => {
          const t = detailTarget?.t;
          setDetailTarget(null);
          if (t) handleKumpulkan(t);
        }}
      />
    </>
  );

  if (!appMode) return <>{classic}{modals}</>;

  return (
    <>
      <div className="lg:hidden">
        <SiswaAppMateriTugas
          materi={materiList}
          tugas={tugasList}
          loading={loading}
          initialTab={category}
          onKumpulkan={handleKumpulkan}
          onLihatSubmisi={(s, t) => setDetailTarget({ s, t })}
        />
      </div>
      <div className="hidden lg:block">{classic}</div>
      {modals}
    </>
  );
}
