"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ClipboardList, Search, Send, CheckCircle, AlertCircle, CalendarClock, GraduationCap, ListChecks, PenLine, Sheet, Download, Lock,
  SlidersHorizontal, X, ChevronRight,
} from "lucide-react";
import { MobileDetailModal } from "@/components/shared/MobileDetailModal";
import { formatTgl, isTugasActive, tipeLabel, LOCKDOWN_TIPE, maksimalPercobaanEfektif } from "./types";
import type { TugasItem, TugasSubmisiItem } from "./types";
import { iconColor, iconFg, iconSoft } from "@/lib/iconPalette";

function chunkOf4<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += 4) out.push(items.slice(i, i + 4));
  return out;
}

const TIPE_BADGE: Record<string, { icon: typeof ListChecks; cls: string }> = {
  PILIHAN_GANDA: { icon: ListChecks, cls: "bg-[#FFFFFF] text-[#000000] dark:bg-[#000000]/40 dark:text-[#A1F919]" },
  ESSAY: { icon: PenLine, cls: "bg-[#FDECEE] text-[#A61B2E] dark:bg-[#000000]/40 dark:text-[#F07A8A]" },
  SPREADSHEET: { icon: Sheet, cls: "bg-[#F6FEE8] text-[#48700B] dark:bg-[#48700B]/40 dark:text-[#A1F919]" },
};

const ROW_PALETTES = [
  { bg: "#FDECEE", text: "#D7263D", bar: "#D7263D", gradient: "#D7263D" },
  { bg: "#F6FEE8", text: "#000000", bar: "#000000", gradient: "#A1F919" },
];
function rowPalette(i: number) { return ROW_PALETTES[i % ROW_PALETTES.length]; }

function rowStatus(t: TugasItem, onKumpulkan: (t: TugasItem) => void, onLihatDetail: (s: TugasSubmisiItem, t: TugasItem) => void) {
  const mySubmisi = t.submisi?.[0];
  const isDiterima = mySubmisi?.status === "DITERIMA";
  const isRevisi = mySubmisi?.status === "REVISI";
  const isTerkirim = mySubmisi?.status === "TERKIRIM";
  const overdue = !isTugasActive(t) && !mySubmisi;
  const isLockdown = LOCKDOWN_TIPE.has(t.tipe);
  const isTerkunci = isLockdown && !!mySubmisi?.terkunci && !isDiterima;
  const bisaCobaLagi = isLockdown && isTerkirim && !isTerkunci;

  const btn = isTerkunci
    ? { label: "Percobaan Habis", icon: <Lock size={11} />, bg: "#FFFFFF", clr: "#94a3b8", border: "#e2e8f0", disabled: true, onClick: () => {} }
    : isDiterima
    ? { label: "Diterima", icon: <CheckCircle size={11} />, bg: "#F6FEE8", clr: "#5D900F", border: "#A1F919", onClick: () => onLihatDetail(mySubmisi!, t) }
    : isRevisi
    ? { label: isLockdown ? "Kerjakan Ulang" : "Revisi", icon: <AlertCircle size={11} />, bg: "#FDECEE", clr: "#D7263D", border: "#D7263D", onClick: () => (isLockdown ? onKumpulkan(t) : onLihatDetail(mySubmisi!, t)) }
    : bisaCobaLagi
    ? { label: "Kerjakan Lagi", icon: <Send size={11} />, bg: "#F6FEE8", clr: "#5D900F", border: "#A1F919", onClick: () => onKumpulkan(t) }
    : isTerkirim
    ? { label: "Terkirim", icon: <CheckCircle size={11} />, bg: "#FDECEE", clr: "#0EA5E9", border: "#0EA5E9", onClick: () => onLihatDetail(mySubmisi!, t) }
    : overdue
    ? { label: "Terlambat", icon: <AlertCircle size={11} />, bg: "#F2F2F2", clr: "#000000", border: "#000000", onClick: () => onKumpulkan(t) }
    : { label: t.tipe === "PILIHAN_GANDA" || t.tipe === "ESSAY" ? "Kerjakan" : t.tipe === "SPREADSHEET" ? "Buka Spreadsheet" : "Kumpulkan", icon: <Send size={11} />, bg: "#A1F919", clr: "#000000", border: "#A1F919", onClick: () => onKumpulkan(t) };

  return { mySubmisi, isLockdown, isDiterima, btn };
}

export function TugasListCardSiswa({
  tugasList, loading, onKumpulkan, onLihatDetail, search, onSearchChange,
}: {
  tugasList: TugasItem[];
  loading: boolean;
  onKumpulkan: (t: TugasItem) => void;
  onLihatDetail: (s: TugasSubmisiItem, t: TugasItem) => void;
  search: string;
  onSearchChange: (v: string) => void;
}) {
  const [tab, setTab] = useState<"active" | "completed">("active");
  const [mapelFilter, setMapelFilter] = useState<string | null>(null);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [detailItem, setDetailItem] = useState<TugasItem | null>(null);

  const uniqueMapel = useMemo(() => Array.from(new Set(tugasList.map((t) => t.mapel))).sort(), [tugasList]);

  const active = tugasList.filter((t) => isTugasActive(t));
  const completed = tugasList.filter((t) => !isTugasActive(t));
  const shown = (tab === "active" ? active : completed)
    .filter((t) => !mapelFilter || t.mapel === mapelFilter)
    .filter((t) => t.judul.toLowerCase().includes(search.trim().toLowerCase()) || t.mapel.toLowerCase().includes(search.trim().toLowerCase()));
  const chunked = useMemo(() => chunkOf4(shown), [shown]);
  const detail = detailItem ? rowStatus(detailItem, onKumpulkan, onLihatDetail) : null;

  return (
    <div className="min-w-0">
    <div className="hidden flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800 lg:flex">
      <div className="px-5 pt-5 pb-0" style={{ background: "rgba(215,38,61,0.05)" }}>
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-primary">
            <ClipboardList size={14} className="text-white" />
          </div>
          <p className="text-base font-bold text-slate-800 dark:text-slate-100">Daftar Tugas Saya</p>
        </div>
        <div className="relative mb-3">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 dark:text-slate-500" />
          <input value={search} onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nama tugas atau mapel..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-700 outline-none focus:border-[#A1F919] focus:ring-2 focus:ring-[#FFFFFF] dark:border-slate-600 dark:bg-slate-700/50 dark:text-slate-200 dark:focus:ring-[#000000]/30" />
        </div>
        <div className="flex gap-5 border-b border-slate-100 dark:border-slate-700">
          <button onClick={() => setTab("active")}
            className={`pb-3 text-sm font-semibold border-b-2 -mb-px transition-all ${tab === "active" ? "border-[#00AAFA] text-[#D7263D] dark:text-[#F07A8A]" : "text-slate-400 border-transparent hover:text-slate-600"}`}>
            Aktif
            {tab === "active" && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-lg text-white font-bold" style={{ backgroundColor: "#D7263D" }}>{active.length}</span>}
          </button>
          <button onClick={() => setTab("completed")}
            className={`pb-3 text-sm font-semibold border-b-2 -mb-px transition-all ${tab === "completed" ? "border-[#A1F919] text-[#5D900F] dark:text-[#A1F919]" : "text-slate-400 border-transparent hover:text-slate-600"}`}>
            Selesai
            {tab === "completed" && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-lg text-black font-bold" style={{ backgroundColor: "#D7263D" }}>{completed.length}</span>}
          </button>
        </div>
      </div>

      <div className="max-h-[420px] overflow-auto">
        {loading && <div className="px-5 py-10 text-center text-sm text-slate-400">Memuat data...</div>}
        {!loading && shown.length === 0 && (
          <div className="px-5 py-12 text-center">
            <ClipboardList size={32} className="mx-auto mb-3 text-slate-200" />
            <p className="text-sm text-slate-400">{search.trim() ? `Tidak ada tugas dengan nama "${search.trim()}"` : "Belum ada tugas tersedia"}</p>
          </div>
        )}
        {!loading && shown.length > 0 && (
          <table className="w-full min-w-170 text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-100 bg-slate-50/90 backdrop-blur dark:border-slate-700/40 dark:bg-slate-700/60">
              <tr>
                <th className="whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">Tugas</th>
                <th className="whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">Mapel</th>
                <th className="whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">Deadline</th>
                <th className="whitespace-nowrap px-4 py-3 text-right text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">Status</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((t, idx) => {
                const rp = rowPalette(idx);
                const { mySubmisi, isLockdown, isDiterima, btn } = rowStatus(t, onKumpulkan, onLihatDetail);

                return (
                  <tr key={t.id} className="border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50 dark:border-slate-700/40 dark:hover:bg-slate-700/20">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full shadow-sm" style={{ background: rp.gradient, color: iconFg(rp.gradient) }}>
                          <span className="text-xs font-bold">{idx + 1}</span>
                        </div>
                        <p className="max-w-[180px] truncate text-sm font-bold text-slate-800 dark:text-slate-100">{t.judul}</p>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                          <GraduationCap size={10} /> {t.mapel}
                        </span>
                        {TIPE_BADGE[t.tipe] && (
                          <span className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${TIPE_BADGE[t.tipe].cls}`}>
                            {(() => { const Icon = TIPE_BADGE[t.tipe].icon; return <Icon size={10} />; })()} {tipeLabel(t.tipe)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1"><CalendarClock size={11} />{formatTgl(t.deadline)}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {(t.tipe === "PILIHAN_GANDA" || t.tipe === "ESSAY") && mySubmisi?.nilai !== null && mySubmisi?.nilai !== undefined && (
                          <span className="inline-flex items-center rounded-lg bg-[#FFFFFF] px-2 py-1 text-[11px] font-bold text-[#000000] dark:bg-[#000000]/20 dark:text-[#A1F919]">
                            Nilai {mySubmisi.nilai}
                          </span>
                        )}
                        {isLockdown && !!mySubmisi?.jumlahPercobaan && !isDiterima && (
                          <span className="inline-flex items-center rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-500 dark:bg-slate-700 dark:text-slate-400">
                            Percobaan {mySubmisi.jumlahPercobaan}/{maksimalPercobaanEfektif(mySubmisi)}
                          </span>
                        )}
                        {t.fileUrl && (
                          <a href={t.fileUrl} target="_blank" rel="noopener noreferrer" title={`Unduh lampiran${t.fileName ? `: ${t.fileName}` : ""}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-all hover:bg-[#FDECEE] hover:text-[#00AAFA] dark:hover:bg-[#000000]/20">
                            <Download size={14} />
                          </a>
                        )}
                        <button onClick={btn.onClick} disabled={"disabled" in btn && btn.disabled}
                          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-70"
                          style={{ borderColor: btn.border, color: btn.clr, backgroundColor: btn.bg }}>
                          {btn.icon}{btn.label}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>

    <div className="relative isolate -mx-4 space-y-3 overflow-hidden bg-[#FFFFFF] px-4 py-3 dark:bg-[#1E293B] lg:hidden">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-1 dark:border-slate-700">
        <div className="flex items-center gap-5">
          <button type="button" onClick={() => setTab("active")}
            className={`-mb-px flex items-center gap-1.5 border-b-2 pb-2.5 text-sm font-bold transition-colors ${tab === "active" ? "text-[#D7263D] dark:text-[#F07A8A]" : "text-[#94a3b8]"}`}
            style={{ borderColor: tab === "active" ? "#D7263D" : "transparent" }}>
            Aktif
            <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${tab === "active" ? "text-[#D7263D] dark:text-[#F07A8A]" : "text-[#94a3b8]"}`}
              style={{ background: tab === "active" ? "#D7263D18" : "#E2E8F0" }}>
              {active.length}
            </span>
          </button>
          <button type="button" onClick={() => setTab("completed")}
            className={`-mb-px flex items-center gap-1.5 border-b-2 pb-2.5 text-sm font-bold transition-colors ${tab === "completed" ? "text-[#5D900F] dark:text-[#A1F919]" : "text-[#94a3b8]"}`}
            style={{ borderColor: tab === "completed" ? "#D7263D" : "transparent" }}>
            Selesai
            <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${tab === "completed" ? "text-[#5D900F] dark:text-[#A1F919]" : "text-[#94a3b8]"}`}
              style={{ background: tab === "completed" ? "#D7263D18" : "#E2E8F0" }}>
              {completed.length}
            </span>
          </button>
        </div>

        {uniqueMapel.length > 1 && (
          <button type="button" onClick={() => setShowFilterSheet(true)}
            className={`relative -mb-px mb-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${mapelFilter ? "text-[#D7263D] dark:text-[#F07A8A]" : "text-[#94a3b8]"}`}
            style={{ background: mapelFilter ? "#D7263D18" : "#FFFFFF" }}>
            <SlidersHorizontal size={14} />
            {mapelFilter && <span className="absolute right-0 top-0 h-2 w-2 rounded-full border-2 border-white" style={{ background: "#D7263D" }} />}
          </button>
        )}
      </div>

      {loading && (
        <div className="rounded-3xl bg-white py-14 text-center shadow-[0_2px_8px_rgba(0,0,0,0.05)] dark:bg-[#1E293B]">
          <p className="text-sm text-slate-400">Memuat data...</p>
        </div>
      )}
      {!loading && shown.length === 0 && (
        <div className="flex flex-col items-center rounded-3xl bg-white px-6 py-14 text-center shadow-[0_2px_8px_rgba(0,0,0,0.05)] dark:bg-[#1E293B]">
          <div className="flex h-14 w-14 items-center justify-center rounded-full" style={{ backgroundColor: "#D7263D30" }}>
            <ClipboardList size={24} className="text-[#5D900F] dark:text-[#A1F919]" />
          </div>
          <p className="mt-4 text-sm text-slate-400">{search.trim() ? `Tidak ada tugas dengan nama "${search.trim()}"` : "Belum ada tugas tersedia"}</p>
        </div>
      )}
      {!loading && shown.length > 0 && (
        <div className="space-y-2.5">
          {chunked.map((group, gi) => (
            <motion.div key={gi}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: gi * 0.05 }}
              className="divide-y divide-slate-100 overflow-hidden rounded-[22px] bg-white shadow-[0_4px_14px_-4px_rgba(0,0,0,0.10)] dark:divide-slate-700/50 dark:bg-[#1E293B]">
              {group.map((t, ti) => {
                const d = rowStatus(t, onKumpulkan, onLihatDetail);
                return (
                  <button key={t.id} type="button" onClick={() => setDetailItem(t)}
                    className="flex w-full items-center gap-3 p-4 text-left">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[#D7263D] dark:text-[#F07A8A]" style={{ backgroundColor: "#D7263D18" }}>
                      {(() => { const Icon = TIPE_BADGE[t.tipe]?.icon ?? ClipboardList; return <Icon size={18} />; })()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-800 dark:text-white">{t.judul}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                          <GraduationCap size={9} /> {t.mapel}
                        </span>
                        <span className="flex items-center gap-1 text-[9.5px] font-medium text-slate-500 dark:text-slate-400">
                          <CalendarClock size={9} />{formatTgl(t.deadline)}
                        </span>
                      </div>
                    </div>
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: d.btn.bg, color: d.btn.clr }}>
                      {d.btn.icon}
                    </span>
                    <ChevronRight size={15} className="shrink-0 text-slate-300 dark:text-slate-600" />
                  </button>
                );
              })}
            </motion.div>
          ))}
        </div>
      )}
    </div>

    <AnimatePresence>
      {detailItem && detail && (
        <MobileDetailModal onClose={() => setDetailItem(null)} accent="#D7263D">
          <div className="relative px-6 pb-6 pt-10 text-center">
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-white/8" />
            <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/25 shadow-lg">
              {(() => { const Icon = TIPE_BADGE[detailItem.tipe]?.icon ?? ClipboardList; return <Icon size={24} className="text-white" />; })()}
            </div>
            <h2 className="relative mt-3 text-lg font-extrabold text-white">{detailItem.judul}</h2>
            <p className="relative mt-1 text-sm text-white/80">{detailItem.mapel} · {tipeLabel(detailItem.tipe)}</p>
          </div>

          <div className="relative mx-auto max-w-md space-y-2 px-6 text-left">
            <div className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <span className="flex items-center gap-2 text-xs font-semibold text-white/70"><CalendarClock size={13} /> Deadline</span>
              <span className="text-xs font-bold text-white">{formatTgl(detailItem.deadline)}</span>
            </div>
            {(detailItem.tipe === "PILIHAN_GANDA" || detailItem.tipe === "ESSAY") && detail.mySubmisi?.nilai !== null && detail.mySubmisi?.nilai !== undefined && (
              <div className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                <span className="text-xs font-semibold text-white/70">Nilai</span>
                <span className="text-xs font-bold text-white">{detail.mySubmisi.nilai}</span>
              </div>
            )}
            {detail.isLockdown && !!detail.mySubmisi?.jumlahPercobaan && !detail.isDiterima && (
              <div className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                <span className="text-xs font-semibold text-white/70">Percobaan</span>
                <span className="text-xs font-bold text-white">{detail.mySubmisi.jumlahPercobaan}/{maksimalPercobaanEfektif(detail.mySubmisi)}</span>
              </div>
            )}
            {detailItem.fileUrl && (
              <a href={detailItem.fileUrl} target="_blank" rel="noopener noreferrer"
                className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                <span className="flex items-center gap-2 text-xs font-semibold text-white/70"><Download size={13} /> {detailItem.fileName ?? "Lampiran"}</span>
                <span className="text-xs font-bold text-white">Unduh</span>
              </a>
            )}
          </div>

          <div className="relative px-6 pb-6 pt-4">
            <button type="button"
              disabled={"disabled" in detail.btn && detail.btn.disabled}
              onClick={() => { setDetailItem(null); detail.btn.onClick(); }}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-white py-3.5 text-sm font-extrabold shadow-lg disabled:opacity-60"
              style={{ color: detail.btn.clr }}>
              {detail.btn.icon}{detail.btn.label}
            </button>
          </div>
        </MobileDetailModal>
      )}
    </AnimatePresence>

    <AnimatePresence>
      {showFilterSheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center lg:hidden">
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowFilterSheet(false)}
          />
          <motion.div
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="relative z-10 w-full overflow-hidden rounded-t-3xl bg-white dark:bg-[#1E293B]"
            style={{ maxHeight: "80vh" }}
          >
            <div className="flex items-center justify-between px-5 pt-5">
              <h3 className="text-base font-extrabold text-slate-800 dark:text-white">Filter Mata Pelajaran</h3>
              <button type="button" onClick={() => setShowFilterSheet(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                <X size={15} />
              </button>
            </div>
            <div className="max-h-[60vh] space-y-1.5 overflow-y-auto px-5 py-5">
              <button type="button" onClick={() => { setMapelFilter(null); setShowFilterSheet(false); }}
                className={`flex w-full items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3 text-left text-sm font-bold transition-colors ${mapelFilter === null ? "text-[#D7263D] dark:text-[#F07A8A]" : "text-[#334155] dark:text-slate-300"}`}
                style={{ borderColor: mapelFilter === null ? "#D7263D" : "#FFFFFF", background: mapelFilter === null ? "#D7263D18" : "transparent" }}>
                Semua Mapel
                {mapelFilter === null && <CheckCircle size={16} className="text-[#D7263D] dark:text-[#F07A8A]" />}
              </button>
              {uniqueMapel.map((mp) => (
                <button key={mp} type="button" onClick={() => { setMapelFilter(mp); setShowFilterSheet(false); }}
                  className={`flex w-full items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3 text-left text-sm font-bold transition-colors ${mapelFilter === mp ? "text-[#D7263D] dark:text-[#F07A8A]" : "text-[#334155] dark:text-slate-300"}`}
                  style={{ borderColor: mapelFilter === mp ? "#D7263D" : "#FFFFFF", background: mapelFilter === mp ? "#D7263D18" : "transparent" }}>
                  {mp}
                  {mapelFilter === mp && <CheckCircle size={16} className="text-[#D7263D] dark:text-[#F07A8A]" />}
                </button>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
    </div>
  );
}
