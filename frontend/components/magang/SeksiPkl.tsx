"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { ChevronRight, FileText, LayoutGrid, type LucideIcon } from "lucide-react";

export const GRADIEN_PKL = "linear-gradient(140deg, #A61B2E 0%, #D7263D 50%, #F0566A 100%)";

export function SeksiPkl({ ikon: Ikon, judul, aksi, className = "", children }: { ikon: LucideIcon; judul: ReactNode; aksi?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`rounded-3xl bg-white p-5 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B] ${className}`}>
      <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-700/60">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Ikon size={16} /></span>
        <h2 className="min-w-0 flex-1 truncate text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">{judul}</h2>
        {aksi}
      </div>
      {children}
    </section>
  );
}

export function SegmenPkl<T extends string>({ tabs, value, onChange, layoutId, className = "" }: {
  tabs: { key: T; label: string; ikon: LucideIcon; jumlah?: number }[];
  value: T;
  onChange: (v: T) => void;
  layoutId: string;
  className?: string;
}) {
  return (
    <div className={`isolate flex gap-1 rounded-2xl bg-white p-1.5 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B] ${className}`}>
      {tabs.map((t) => {
        const aktif = value === t.key;
        return (
          <button key={t.key} type="button" data-keep-style onClick={() => onChange(t.key)}
            className={`relative flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-bold transition-colors ${aktif ? "" : "text-slate-500 hover:text-[#A61B2E] dark:text-slate-400 dark:hover:text-[#F5A3AE]"}`}
            style={aktif ? { color: "#FFFFFF" } : undefined}>
            {aktif && (
              <motion.span layoutId={layoutId} className="absolute inset-0 rounded-xl shadow-[0_8px_18px_-10px_rgba(215,38,61,0.8)]"
                style={{ background: GRADIEN_PKL }} transition={{ type: "spring", stiffness: 500, damping: 38 }} />
            )}
            <span className="relative z-10 flex min-w-0 items-center gap-2">
              <t.ikon size={15} className="shrink-0" />
              <span className="truncate">{t.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function KepalaHalamanPkl({ judul, children }: { judul: string; children?: ReactNode }) {
  return (
    <div className="hidden items-center justify-between gap-4 lg:flex">
      <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">{judul}</h1>
      {children}
    </div>
  );
}

export function HeroStatusPkl({ ikon: Ikon, kicker, judul, chip, children }: { ikon: LucideIcon; kicker: string; judul: string; chip?: string; children?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-3xl p-6 shadow-[0_18px_40px_-22px_rgba(166,27,46,0.9)]" style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
      <span className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
      <span className="pointer-events-none absolute -bottom-20 -left-10 h-40 w-40 rounded-full" style={{ background: "rgba(255,255,255,0.05)" }} />
      <div className="relative flex items-start gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}><Ikon size={26} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-semibold" style={{ color: "rgba(255,255,255,0.75)" }}>{kicker}</p>
          <p className="mt-0.5 text-xl font-extrabold leading-tight" style={{ color: "#FFFFFF" }}>{judul}</p>
        </div>
        {chip && (
          <span className="shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>{chip}</span>
        )}
      </div>
      {children && <div className="relative mt-5">{children}</div>}
    </div>
  );
}

export function TautanBerkasHero({ href, nama }: { href: string; nama: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" data-keep-style
      className="inline-flex max-w-full items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-bold transition-opacity hover:opacity-90"
      style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
      <FileText size={14} className="shrink-0" /><span className="truncate">{nama}</span>
    </a>
  );
}

export function KosongPkl({ ikon: Ikon, judul, children }: { ikon: LucideIcon; judul: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-3xl bg-white px-6 py-14 text-center shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B]">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Ikon size={28} /></span>
      <p className="text-lg font-extrabold text-slate-900 dark:text-white">{judul}</p>
      {children}
    </div>
  );
}

export function KategoriSampingPkl<T extends string>({ items, value, onChange }: {
  items: { key: T; label: string; ikon: LucideIcon; warna?: string; badge?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="hidden rounded-3xl bg-white p-4 shadow-sm dark:bg-slate-800 lg:sticky lg:top-4 lg:block">
      <div className="flex items-center gap-2 px-1 pb-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D7263D]/10 text-[#D7263D] dark:bg-[#D7263D]/30 dark:text-[#F5A3AE]"><LayoutGrid size={14} /></span>
        <p className="text-sm font-bold text-slate-900 dark:text-white">Kategori</p>
      </div>
      <div className="space-y-2">
        {items.map(({ key, label, ikon: Ikon, warna = "#D7263D", badge = 0 }) => {
          const aktif = value === key;
          return (
            <button key={key} type="button" onClick={() => onChange(key)}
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
  );
}
