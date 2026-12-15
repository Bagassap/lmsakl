"use client";

import { CalendarDays, ChevronRight, ClipboardList, Clock, LayoutGrid, MapPin, type LucideIcon } from "lucide-react";
import { JudulKolom } from "@/components/shared/JudulKolom";
import { inisial, warnaInisial } from "@/lib/inisial";
import { formatRentang } from "@/lib/ukkWaktu";

type TaskUkk = Parameters<typeof formatRentang>[0] & { judul: string; jamMulai: string; jamSelesai: string; lokasi: string; penguji?: string | null };

export function KategoriUkk({ items }: { items: { label: string; ikon: LucideIcon; warna: string; info?: string; onClick: () => void }[] }) {
  return (
    <div className="hidden rounded-3xl bg-white p-4 shadow-sm dark:bg-slate-800 lg:block">
      <div className="flex items-center gap-2 px-1 pb-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D7263D]/10 text-[#D7263D] dark:bg-[#D7263D]/30 dark:text-[#F5A3AE]"><LayoutGrid size={14} /></span>
        <p className="text-sm font-bold text-slate-900 dark:text-white">Kategori</p>
      </div>
      <div className="space-y-2">
        {items.map(({ label, ikon: Ikon, warna, info, onClick }) => (
          <button key={label} type="button" onClick={onClick}
            className="group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl p-2.5 text-left transition-all hover:shadow-sm"
            style={{ background: `${warna}10` }}>
            <span className="absolute inset-y-2 left-0 w-1 rounded-r-full opacity-0 transition-opacity group-hover:opacity-100" style={{ background: warna }} />
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: warna }}>
              <Ikon size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-extrabold text-slate-900 dark:text-white">{label}</span>
              {info && <span className="block truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">{info}</span>}
            </span>
            <ChevronRight size={15} className="shrink-0 transition-transform group-hover:translate-x-0.5" style={{ color: warna }} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function UkkThead({ aksi = "Aksi", progres = "Terkumpul", lebarAksi = "w-[150px]" }: { aksi?: string; progres?: string; lebarAksi?: string }) {
  const kolom: [string, string][] = [
    ["Task", ""],
    ["Tanggal", "w-[150px]"],
    ["Waktu", "hidden w-[124px] xl:table-cell"],
    ["Lokasi", "hidden 2xl:table-cell"],
    ["Penguji", "hidden xl:table-cell"],
    [progres, "w-[132px]"],
  ];
  return (
    <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur dark:bg-slate-700/95">
      <tr>
        {kolom.map(([lab, c], i) => (
          <th key={lab} className={`${c} whitespace-nowrap ${i === 0 ? "pl-5 pr-3" : "px-3"} py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400`}><JudulKolom>{lab}</JudulKolom></th>
        ))}
        <th className={`${lebarAksi} whitespace-nowrap px-5 py-3 text-right text-[11px] font-bold text-slate-500 dark:text-slate-400`}><JudulKolom kanan>{aksi}</JudulKolom></th>
      </tr>
    </thead>
  );
}

export function UkkSelInfo({ t, nomor }: { t: TaskUkk; nomor: number }) {
  const penguji = t.penguji?.trim() || "";
  return (
    <>
      <td className="overflow-hidden py-3 pl-5 pr-3">
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#D7263D]/10 text-[#D7263D] dark:bg-[#D7263D]/30 dark:text-[#F5A3AE]">
            <ClipboardList size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-1 text-sm font-bold text-slate-900 dark:text-white" title={t.judul}>{t.judul}</span>
            <span className="mt-0.5 block truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">Task ke-{nomor}</span>
          </span>
        </span>
      </td>
      <td className="overflow-hidden whitespace-nowrap px-3 py-3">
        <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#22A06B]/50 bg-[#22A06B]/10 px-2.5 py-1 text-[11px] font-bold text-[#15803D] dark:text-[#86EFAC]">
          <CalendarDays size={11} className="shrink-0" /><span className="truncate">{formatRentang(t)}</span>
        </span>
      </td>
      <td className="hidden overflow-hidden whitespace-nowrap px-3 py-3 xl:table-cell">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B82F6]/50 bg-[#3B82F6]/10 px-2.5 py-1 text-[11px] font-bold text-[#2563EB] dark:text-[#93C5FD]">
          <Clock size={11} /> {t.jamMulai}–{t.jamSelesai}
        </span>
      </td>
      <td className="hidden overflow-hidden px-3 py-3 2xl:table-cell">
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <MapPin size={12} className="shrink-0 text-[#D97706]" /><span className="truncate" title={t.lokasi}>{t.lokasi || "-"}</span>
        </span>
      </td>
      <td className="hidden overflow-hidden px-3 py-3 xl:table-cell">
        {penguji ? (
          <span className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold text-white" style={{ background: warnaInisial(penguji) }}>{inisial(penguji)}</span>
            <span className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200" title={penguji}>{penguji}</span>
          </span>
        ) : <span className="text-xs text-slate-400">—</span>}
      </td>
    </>
  );
}

export function UkkSelProgres({ persen, warna = "#D7263D" }: { persen: number; warna?: string }) {
  return (
    <td className="overflow-hidden whitespace-nowrap px-3 py-3">
      <span className="flex items-center gap-2">
        <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
          <span className="block h-full rounded-full transition-all" style={{ width: `${persen}%`, background: warna }} />
        </span>
        <span className="rounded-md px-1.5 py-0.5 text-[10.5px] font-extrabold tabular-nums" style={{ background: `${warna}1F`, color: warna }}>{persen}%</span>
      </span>
    </td>
  );
}
