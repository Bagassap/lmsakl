"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { Check, Circle, Loader2, X, type LucideIcon } from "lucide-react";
import { Portal } from "./Portal";

export const INPUT_DESKTOP = "w-full rounded-xl border-0 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 placeholder:text-slate-400 transition-shadow focus:outline-none focus:ring-2 focus:ring-[#2962FF] dark:bg-slate-900/60 dark:text-slate-100 dark:placeholder:text-slate-500";

const GRADIEN = "linear-gradient(135deg, #A61B2E 0%, #D7263D 45%, #F0566A 100%)";

export function LabelDesktop({ children, wajib, ikon: Ikon }: { children: ReactNode; wajib?: boolean; ikon?: LucideIcon }) {
  return (
    <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
      {Ikon && <Ikon size={13} className="text-[#2962FF] dark:text-[#F5A3AE]" />}
      {children}
      {wajib && <span className="text-[#B45309]">*</span>}
    </span>
  );
}

export function BagianForm({ nomor, judul, children, aksi }: { nomor: number; judul: string; children: ReactNode; aksi?: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.12)] dark:bg-slate-800">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-white" style={{ background: GRADIEN }}>{nomor}</span>
        <h3 className="min-w-0 flex-1 text-sm font-extrabold text-slate-900 dark:text-white">{judul}</h3>
        {aksi}
      </div>
      {children}
    </section>
  );
}

export function DaftarCek({ items }: { items: { label: string; ok: boolean; opsional?: boolean }[] }) {
  const wajib = items.filter((i) => !i.opsional);
  const selesai = wajib.filter((i) => i.ok).length;
  const persen = wajib.length ? Math.round((selesai / wajib.length) * 100) : 100;
  return (
    <div className="rounded-2xl bg-white p-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.12)] dark:bg-slate-800">
      <div className="flex items-center justify-between">
        <p className="text-sm font-extrabold text-slate-900 dark:text-white">Kelengkapan</p>
        <span className="text-xs font-extrabold text-[#2962FF] dark:text-[#F5A3AE]">{persen}%</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${persen}%`, background: GRADIEN }} />
      </div>
      <ul className="mt-3 space-y-2">
        {items.map((i) => (
          <li key={i.label} className="flex items-center gap-2 text-xs font-semibold">
            {i.ok
              ? <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#22A06B] text-white"><Check size={12} /></span>
              : <Circle size={20} className="shrink-0 text-slate-300 dark:text-slate-600" />}
            <span className={i.ok ? "text-slate-800 dark:text-slate-100" : "text-slate-500 dark:text-slate-400"}>{i.label}</span>
            {i.opsional && <span className="ml-auto text-[10px] font-medium text-slate-400">opsional</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function FormModalDesktop({
  judul, ikon: Ikon, onClose, onSimpan, saving, labelSimpan, error, kiri, kanan, lebar = "max-w-5xl",
}: {
  judul: string;
  ikon: LucideIcon;
  onClose: () => void;
  onSimpan: (e: React.FormEvent) => void;
  saving: boolean;
  labelSimpan: string;
  error?: string;
  kiri: ReactNode;
  kanan: ReactNode;
  lebar?: string;
}) {
  return (
    <Portal>
      <div data-plain className="fixed inset-0 z-[80] flex items-center justify-center p-6">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}
          className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" />
        <motion.div initial={{ opacity: 0, scale: 0.96, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 16 }}
          transition={{ type: "spring", damping: 26, stiffness: 320 }}
          className={`relative z-10 flex max-h-[92dvh] w-full ${lebar} flex-col overflow-hidden rounded-[28px] bg-slate-100 shadow-2xl dark:bg-slate-900`}>
          <div className="relative flex shrink-0 items-center gap-3 overflow-hidden px-7 py-5 text-white" style={{ background: GRADIEN }}>
            <span className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
            <span className="pointer-events-none absolute right-24 -bottom-16 h-32 w-32 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }} />
            <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: "rgba(255,255,255,0.16)" }}>
              <Ikon size={20} />
            </span>
            <h2 className="relative min-w-0 flex-1 truncate text-lg font-extrabold">{judul}</h2>
            <button type="button" onClick={onClose} aria-label="Tutup"
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors" style={{ background: "rgba(255,255,255,0.16)" }}>
              <X size={17} />
            </button>
          </div>

          <form onSubmit={onSimpan} className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_18rem] gap-5 overflow-y-auto p-6">
            <div className="min-w-0 space-y-4">{kiri}</div>
            <div className="space-y-4 self-start lg:sticky lg:top-0">{kanan}</div>
          </form>

          <div className="flex shrink-0 items-center gap-3 bg-white px-7 py-4 dark:bg-slate-800">
            <p className="min-w-0 flex-1 truncate text-xs font-semibold text-[#B45309]">{error}</p>
            <button type="button" onClick={onClose}
              className="h-11 rounded-xl bg-slate-100 px-5 text-sm font-bold text-slate-600 transition-colors hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600">
              Batal
            </button>
            <button type="button" onClick={onSimpan} disabled={saving}
              className="flex h-11 items-center gap-2 rounded-xl px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(215,38,61,0.8)] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
              style={{ background: GRADIEN }}>
              {saving && <Loader2 size={15} className="animate-spin" />}
              {saving ? "Menyimpan…" : labelSimpan}
            </button>
          </div>
        </motion.div>
      </div>
    </Portal>
  );
}
