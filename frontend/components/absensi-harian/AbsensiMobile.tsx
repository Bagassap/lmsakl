"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, RefreshCw, Search, Users, X, type LucideIcon } from "lucide-react";
import { MobileDatePicker } from "@/components/shared/MobileDatePicker";
import { useIsAppMode } from "@/lib/pwaInstall";
import type { FilterAbsensi } from "./types";

const GRADIEN = "linear-gradient(140deg, #A61B2E 0%, #D7263D 50%, #F0566A 100%)";
const LANGKAH = 20;

export type AksiMobile = { ikon: LucideIcon; label: string; onClick: () => void };
export type OpsiFilterMobile = { key: FilterAbsensi | null; label: string; count: number; color: string };

export function AbsensiMobile<T>({
  judul, onKembali, pemilih, onPemilih, pilihan, aktifId, onPilih, tanggal, onTanggal, loading, onRefresh,
  filterOptions, activeFilter, onFilter, cari, onCari,
  siswa, kunci, renderSiswa, kosong, aksi, belumAbsen, tambahan,
}: {
  judul: string;
  onKembali: () => void;
  pemilih: string;
  onPemilih?: () => void;
  pilihan?: { id: string; nama: string }[];
  aktifId?: string;
  onPilih?: (id: string) => void;
  tanggal: string;
  onTanggal: (v: string) => void;
  loading: boolean;
  onRefresh: () => void;
  filterOptions: OpsiFilterMobile[];
  activeFilter: FilterAbsensi | null;
  onFilter: (f: FilterAbsensi | null) => void;
  cari: string;
  onCari: (v: string) => void;
  siswa: T[];
  kunci: (s: T) => string;
  renderSiswa: (s: T) => ReactNode;
  kosong: string;
  aksi: AksiMobile[];
  belumAbsen?: ReactNode;
  tambahan?: ReactNode;
}) {
  const app = useIsAppMode();
  const [batas, setBatas] = useState(LANGKAH);
  const [kunciReset, setKunciReset] = useState("");
  const kunciSekarang = `${activeFilter}|${cari}|${tanggal}|${pemilih}`;
  if (kunciReset !== kunciSekarang) {
    setKunciReset(kunciSekarang);
    setBatas(LANGKAH);
  }
  const tampil = siswa.slice(0, batas);
  const kelasPemilih = "flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl pl-2 pr-3 text-left text-[12px] font-bold";
  const ikonPemilih = (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ background: "rgba(255,255,255,0.18)" }}><Users size={13} /></span>
  );
  const tombolPemilih = !onPemilih && pilihan && pilihan.length > 0 && onPilih ? (
    <label className={`relative ${kelasPemilih}`} style={{ background: "rgba(255,255,255,0.14)", color: "#FFFFFF" }}>
      {ikonPemilih}
      <span className="min-w-0 flex-1 truncate">{pemilih}</span>
      <ChevronDown size={14} className="shrink-0 opacity-80" />
      <select value={aktifId ?? ""} onChange={(e) => onPilih(e.target.value)} aria-label="Pilih"
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
        {pilihan.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
      </select>
    </label>
  ) : (
    <button type="button" data-keep-style onClick={onPemilih} disabled={!onPemilih}
      className={kelasPemilih} style={{ background: "rgba(255,255,255,0.14)", color: "#FFFFFF" }}>
      {ikonPemilih}
      <span className="min-w-0 flex-1 truncate">{pemilih}</span>
      {onPemilih && <ChevronDown size={14} className="shrink-0 opacity-80" />}
    </button>
  );

  return (
    <div className="lg:hidden">
      {app ? (
        <div data-pkl-header className="mb-3 flex items-center gap-2.5">
          <button type="button" onClick={onKembali} aria-label="Kembali"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#D7263D] shadow-[0_6px_16px_-10px_rgba(166,27,46,0.5)] dark:bg-[#1E293B] dark:text-[#F5A3AE]">
            <ChevronLeft size={16} />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-lg font-extrabold text-slate-900 dark:text-white">{judul}</h1>
          <button type="button" onClick={onRefresh} disabled={loading} aria-label="Muat ulang"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-slate-500 shadow-[0_6px_16px_-10px_rgba(166,27,46,0.5)] dark:bg-[#1E293B] dark:text-slate-300">
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      ) : (
        <div data-pkl-header className="relative -mx-4 -mt-4 mb-4" style={{ background: "#D7263D" }}>
          <div className="app-header-row relative flex items-center px-4 pb-3 pt-4">
            <button type="button" onClick={onKembali} aria-label="Kembali"
              className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
              <ChevronLeft size={18} />
            </button>
            <h1 className="absolute inset-x-14 truncate text-center text-base font-bold text-white">{judul}</h1>
            <button type="button" onClick={onRefresh} disabled={loading} aria-label="Muat ulang"
              className="relative z-10 ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
          <div className="-mb-px h-6 rounded-t-[28px] bg-surface dark:bg-[#0F172A]" />
        </div>
      )}

      <div className="relative flex items-center gap-2 overflow-hidden rounded-2xl p-2 shadow-[0_14px_32px_-22px_rgba(166,27,46,0.9)]" style={{ background: GRADIEN, color: "#FFFFFF" }}>
        <span className="pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
        {tombolPemilih}
        <div className="relative shrink-0"><MobileDatePicker value={tanggal} onChange={onTanggal} light /></div>
      </div>

      {aksi.length > 0 && (
        <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(aksi.length, 4)}, minmax(0, 1fr))` }}>
          {aksi.map((a) => (
            <button key={a.label} type="button" onClick={a.onClick}
              className="flex flex-col items-center gap-1.5 rounded-2xl bg-white px-1 py-2.5 shadow-[0_6px_18px_-14px_rgba(166,27,46,0.5)] active:scale-[0.97] dark:bg-[#1E293B]">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><a.ikon size={15} /></span>
              <span className="w-full truncate text-center text-[10.5px] font-bold text-slate-600 dark:text-slate-300">{a.label}</span>
            </button>
          ))}
        </div>
      )}

      {belumAbsen && <div className="mt-3 rounded-2xl bg-white p-3.5 shadow-[0_6px_18px_-14px_rgba(166,27,46,0.5)] dark:bg-[#1E293B]">{belumAbsen}</div>}

      <div className="sticky top-0 z-20 -mx-4 mt-3 space-y-2 bg-surface/95 px-4 py-2 backdrop-blur dark:bg-[#0F172A]/95">
        <label className="flex h-10 items-center gap-2 rounded-xl bg-white px-3 shadow-[0_6px_18px_-14px_rgba(166,27,46,0.5)] focus-within:ring-2 focus-within:ring-[#2962FF] dark:bg-[#1E293B]">
          <Search size={14} className="shrink-0 text-slate-400" />
          <input value={cari} onChange={(e) => onCari(e.target.value)} placeholder="Cari nama atau NIS..."
            className="min-w-0 flex-1 bg-transparent text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100" />
          {cari && <button type="button" onClick={() => onCari("")} aria-label="Hapus pencarian" className="text-slate-400"><X size={14} /></button>}
        </label>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {filterOptions.map((o) => {
            const aktif = activeFilter === o.key;
            return (
              <button key={String(o.key)} type="button" data-keep-style onClick={() => onFilter(o.key)}
                className={`flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold transition-colors ${aktif ? "" : "bg-white text-slate-500 dark:bg-[#1E293B] dark:text-slate-300"}`}
                style={aktif ? { background: "#D7263D", color: "#FFFFFF" } : undefined}>
                {o.key && <span className="h-1.5 w-1.5 rounded-full" style={{ background: o.color }} />}
                {o.label}
                <span className="tabular-nums opacity-70">{o.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-1 overflow-hidden rounded-2xl bg-white shadow-[0_6px_18px_-14px_rgba(166,27,46,0.5)] dark:bg-[#1E293B]">
        {loading && siswa.length === 0 ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="h-9 w-9 animate-pulse rounded-full bg-slate-100 dark:bg-slate-700" />
                <div className="h-4 flex-1 animate-pulse rounded bg-slate-100 dark:bg-slate-700" />
              </div>
            ))}
          </div>
        ) : siswa.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <Users size={20} className="text-slate-300 dark:text-slate-600" />
            <p className="px-6 text-xs font-medium text-slate-400 dark:text-slate-500">{kosong}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 px-1 dark:divide-slate-700/40">
            {tampil.map((s) => <div key={kunci(s)}>{renderSiswa(s)}</div>)}
          </div>
        )}
      </div>
      {siswa.length > tampil.length && (
        <button type="button" onClick={() => setBatas((b) => b + LANGKAH)}
          className="mt-2 flex h-10 w-full items-center justify-center rounded-xl bg-[#2962FF]/10 text-xs font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
          Tampilkan {Math.min(LANGKAH, siswa.length - tampil.length)} lagi · {tampil.length}/{siswa.length}
        </button>
      )}

      {tambahan && <div className="mt-4 space-y-4">{tambahan}</div>}
    </div>
  );
}
