"use client";

import { useState, type ReactNode } from "react";
import { BarChart3, CalendarDays, ChevronDown, Search } from "lucide-react";
import { formatTglSlash } from "./shared";
import { StatistikRingkas } from "@/components/shared/PanelDesktop";
import type { FilterAbsensi } from "./types";

type OpsiFilter = { key: FilterAbsensi | null; label: string; count: number };

type Statistik = {
  total: number; hadir: number; izin: number; sakit: number; alpa: number; pulang: number; sudahAbsen: number;
};

function KotakPilihan({ label, nilai, ikon, children }: { label: string; nilai: string; ikon?: ReactNode; children: ReactNode }) {
  return (
    <div className="relative flex min-w-0 items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2 transition-colors focus-within:ring-2 focus-within:ring-primary hover:bg-slate-100 dark:bg-slate-900/60 dark:hover:bg-slate-900">
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">{label}</p>
        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{nilai}</p>
      </div>
      {ikon ?? <ChevronDown size={16} className="shrink-0 text-slate-400" />}
      {children}
    </div>
  );
}

export function AbsensiDesktopShell({
  judul, aksi, kelasOptions, selectedId, onKelas, tanggal, onTanggal, filterOptions, activeFilter, onFilter,
  onCari, filterTambahan, tabel, statistik, samping, ikutIsi = false, labelPilihan = "Kelas",
}: {
  judul: string;
  labelPilihan?: string;
  aksi?: ReactNode;
  kelasOptions: { id: string; nama: string }[];
  selectedId: string;
  onKelas: (id: string) => void;
  tanggal: string;
  onTanggal: (v: string) => void;
  filterOptions: OpsiFilter[];
  activeFilter: FilterAbsensi | null;
  onFilter: (v: FilterAbsensi | null) => void;
  onCari: (q: string) => void;
  filterTambahan?: ReactNode;
  tabel: ReactNode;
  statistik: Statistik;
  samping?: ReactNode;
  ikutIsi?: boolean;
}) {
  const [kata, setKata] = useState("");
  const kelas = kelasOptions.find((k) => k.id === selectedId);
  const filterAktif = filterOptions.find((f) => f.key === activeFilter) ?? filterOptions[0];
  const persen = statistik.total > 0 ? Math.round((statistik.hadir / statistik.total) * 100) : 0;
  const lengkap = statistik.total > 0 && statistik.sudahAbsen >= statistik.total;

  return (
    <div className={`hidden grid-cols-[minmax(0,1fr)_19rem] gap-4 p-1 lg:grid xl:grid-cols-[minmax(0,1fr)_22rem] ${ikutIsi ? "items-start" : "items-stretch"}`}>
      <div className="flex min-w-0 flex-col gap-4">
      <div className="rounded-3xl bg-white p-5 shadow-sm dark:bg-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">{judul}</h1>
          {aksi && <div className="flex flex-wrap items-center justify-end gap-2">{aksi}</div>}
        </div>
        <div className={`mt-4 grid gap-3 ${filterTambahan ? "grid-cols-3 2xl:grid-cols-5" : "grid-cols-3"}`}>
          <KotakPilihan label={`Pilih ${labelPilihan}`} nilai={kelas?.nama ?? `Pilih ${labelPilihan.toLowerCase()}`}>
            <select value={selectedId} onChange={(e) => onKelas(e.target.value)} aria-label={`Pilih ${labelPilihan.toLowerCase()}`}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
              {kelasOptions.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
            </select>
          </KotakPilihan>
          <KotakPilihan label="Tanggal" nilai={formatTglSlash(tanggal)} ikon={<CalendarDays size={16} className="shrink-0 text-slate-400" />}>
            <input type="date" value={tanggal} onChange={(e) => e.target.value && onTanggal(e.target.value)} aria-label="Pilih tanggal"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
          </KotakPilihan>
          <KotakPilihan label="Status" nilai={`${filterAktif?.label ?? "Semua"} (${filterAktif?.count ?? 0})`}>
            <select value={activeFilter ?? ""} onChange={(e) => onFilter((e.target.value || null) as FilterAbsensi | null)} aria-label="Filter status"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
              {filterOptions.map((f) => <option key={String(f.key)} value={f.key ?? ""}>{f.label} ({f.count})</option>)}
            </select>
          </KotakPilihan>
          {filterTambahan}
        </div>
      </div>

        <div className={`min-w-0 overflow-hidden rounded-3xl bg-white shadow-sm dark:bg-slate-800 ${ikutIsi ? "" : "flex-1"}`}>
          <div className="flex items-center gap-3 px-5 py-4">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#22A06B]" />
            <p className="min-w-0 flex-1 truncate text-sm font-bold text-slate-900 dark:text-white">
              Data Kehadiran <span className="font-medium text-slate-400">({statistik.total})</span>
            </p>
            <form onSubmit={(e) => { e.preventDefault(); onCari(kata.trim()); }}
              className="flex w-full max-w-xs items-center gap-2 rounded-xl bg-slate-50 py-1 pl-3 pr-1 focus-within:ring-2 focus-within:ring-primary dark:bg-slate-900/60">
              <Search size={14} className="shrink-0 text-slate-400" />
              <input value={kata} onChange={(e) => { setKata(e.target.value); if (!e.target.value.trim()) onCari(""); }}
                placeholder="Cari nama atau NIS..." aria-label="Cari siswa"
                className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100" />
              <button type="submit" className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white">Cari</button>
            </form>
          </div>
          {tabel}
        </div>
      </div>

        <div className={`flex min-w-0 flex-col gap-4 self-start ${ikutIsi ? "lg:sticky lg:top-4" : ""}`}>
          <div className="rounded-3xl bg-white p-5 shadow-sm dark:bg-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: "#FDECEE" }}>
                <BarChart3 size={18} />
              </span>
              <p className="min-w-0 flex-1 truncate text-base font-extrabold text-slate-900 dark:text-white">Statistik Kehadiran</p>
            </div>

            <StatistikRingkas
              persen={persen}
              labelPersen="siswa hadir hari ini"
              status={{ teks: lengkap ? "Absensi lengkap" : "Belum lengkap", ok: lengkap }}
              segmen={[
                { label: "Hadir", nilai: statistik.hadir, warna: "#22A06B" },
                { label: "Izin", nilai: statistik.izin, warna: "#3B82F6" },
                { label: "Sakit", nilai: statistik.sakit, warna: "#D97706" },
                { label: "Alpa", nilai: statistik.alpa, warna: "#94A3B8" },
                { label: "Belum absen", nilai: Math.max(0, statistik.total - statistik.sudahAbsen), warna: "#F0566A" },
              ]}
              kaki={[
                { label: "Sudah absen", nilai: `${statistik.sudahAbsen}/${statistik.total}` },
                { label: "Sudah pulang", nilai: `${statistik.pulang}` },
              ]}
            />
          </div>
          {samping && <div className="flex flex-col gap-4">{samping}</div>}
        </div>
    </div>
  );
}
