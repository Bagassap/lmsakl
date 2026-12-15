"use client";

import { useId, type ReactNode } from "react";
import { ChevronDown, Search } from "lucide-react";

export function KotakPilihan({ label, nilai, ikon, children }: { label: string; nilai: string; ikon?: ReactNode; children: ReactNode }) {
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

export function PilihanSelect<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  const aktif = options.find((o) => o.value === value) ?? options[0];
  return (
    <KotakPilihan label={label} nilai={aktif?.label ?? "-"}>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} aria-label={label}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </KotakPilihan>
  );
}

export function Gauge({ persen }: { persen: number }) {
  const id = useId().replace(/:/g, "");
  const r = 70;
  const keliling = 2 * Math.PI * r;
  const busur = keliling * 0.75;
  const isi = busur * Math.min(100, Math.max(0, persen)) / 100;
  return (
    <div className="relative mx-auto h-44 w-44">
      <svg viewBox="0 0 180 180" className="h-full w-full rotate-[135deg]">
        <circle cx="90" cy="90" r={r} fill="none" strokeWidth="14" strokeLinecap="round"
          className="stroke-slate-100 dark:stroke-slate-700" strokeDasharray={`${busur} ${keliling}`} />
        <circle cx="90" cy="90" r={r} fill="none" strokeWidth="14" strokeLinecap="round" stroke={`url(#g${id})`}
          strokeDasharray={`${isi} ${keliling}`} className="transition-all duration-700" />
        <defs>
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F0566A" />
            <stop offset="100%" stopColor="#D7263D" />
          </linearGradient>
        </defs>
      </svg>
      <p className="absolute inset-0 flex items-center justify-center text-3xl font-black tabular-nums text-slate-900 dark:text-white">{persen}%</p>
    </div>
  );
}

export function Petak({ label, nilai, warna, satuan }: { label: string; nilai: number; warna: string; satuan?: string }) {
  return (
    <div className="rounded-2xl p-3.5" style={{ background: `${warna}1F` }}>
      <p className="truncate text-[10px] font-extrabold uppercase tracking-wider" style={{ color: warna }}>{label}</p>
      <p className="mt-1.5 text-2xl font-black leading-none tabular-nums text-slate-900 dark:text-white">
        {nilai} {satuan && <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{satuan}</span>}
      </p>
    </div>
  );
}

export type SegmenStat = { label: string; nilai: number; warna: string };

export function StatistikRingkas({ persen, labelPersen, status, segmen, kaki }: {
  persen: number;
  labelPersen: string;
  status: { teks: string; ok: boolean };
  segmen: SegmenStat[];
  kaki?: { label: string; nilai: string }[];
}) {
  const total = segmen.reduce((n, x) => n + x.nilai, 0);
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
  return (
    <div className="mt-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[40px] font-black leading-none tabular-nums text-slate-900 dark:text-white">{persen}<span className="text-xl text-slate-400">%</span></p>
          <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">{labelPersen}</p>
        </div>
        <span className={`mb-1 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold ${status.ok ? "bg-[#22A06B]/12 text-[#15803D] dark:text-[#86EFAC]" : "bg-[#D97706]/12 text-[#C2410C] dark:text-[#FDBA74]"}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${status.ok ? "bg-[#22A06B]" : "bg-[#D97706]"}`} />{status.teks}
        </span>
      </div>

      <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
        {segmen.filter((x) => x.nilai > 0).map((x) => (
          <div key={x.label} className="h-full transition-all duration-700 first:rounded-l-full last:rounded-r-full" style={{ width: `${(x.nilai / Math.max(total, 1)) * 100}%`, background: x.warna }} title={`${x.label}: ${x.nilai}`} />
        ))}
      </div>

      <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-700/60">
        {segmen.map((x) => (
          <div key={x.label} className="flex items-center gap-2.5 py-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-[4px]" style={{ background: x.warna }} />
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-slate-600 dark:text-slate-300">{x.label}</span>
            <span className="text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">{x.nilai}</span>
            <span className="w-10 text-right text-[11px] font-semibold tabular-nums text-slate-400">{pct(x.nilai)}%</span>
          </div>
        ))}
      </div>

      {kaki && kaki.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {kaki.map((k) => (
            <div key={k.label} className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-900/60">
              <p className="truncate text-[10px] font-semibold text-slate-500 dark:text-slate-400">{k.label}</p>
              <p className="mt-0.5 truncate text-base font-black tabular-nums text-slate-900 dark:text-white">{k.nilai}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function KartuSamping({ judul, ikon, warnaIkon = "#FDECEE", aksi, children, className = "" }: {
  judul: string; ikon: ReactNode; warnaIkon?: string; aksi?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <div className={`rounded-3xl bg-white p-5 shadow-sm dark:bg-slate-800 ${className}`}>
      <div className="flex items-center gap-2.5">
        <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: warnaIkon }}>{ikon}</span>
        <p className="min-w-0 flex-1 truncate text-base font-extrabold text-slate-900 dark:text-white">{judul}</p>
        {aksi}
      </div>
      {children}
    </div>
  );
}

export function PanelDesktopShell({
  judul, aksi, filter, kolomFilter = 3, judulData, jumlah, cari, onCari, placeholderCari, pemberitahuan, tabel, samping, sampingIkutTinggi = false, sampingAlami = false,
}: {
  sampingIkutTinggi?: boolean;
  sampingAlami?: boolean;
  judul: string;
  aksi?: ReactNode;
  filter: ReactNode;
  kolomFilter?: 3 | 4;
  judulData: string;
  jumlah: number;
  cari: string;
  onCari: (v: string) => void;
  placeholderCari: string;
  pemberitahuan?: ReactNode;
  tabel: ReactNode;
  samping: ReactNode;
}) {
  return (
    <div className="hidden grid-cols-[minmax(0,1fr)_19rem] items-stretch gap-4 p-1 lg:grid xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="rounded-3xl bg-white p-5 shadow-sm dark:bg-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">{judul}</h1>
            {aksi && <div className="flex flex-wrap items-center justify-end gap-2">{aksi}</div>}
          </div>
          <div className={`mt-4 grid gap-3 ${kolomFilter === 4 ? "grid-cols-4" : "grid-cols-3"}`}>{filter}</div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-3xl bg-white shadow-sm dark:bg-slate-800">
          <div className="flex items-center gap-3 px-5 py-4">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
            <p className="min-w-0 flex-1 truncate text-sm font-bold text-slate-900 dark:text-white">
              {judulData} <span className="font-medium text-slate-400">({jumlah})</span>
            </p>
            <label className="flex w-full max-w-xs items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 focus-within:ring-2 focus-within:ring-primary dark:bg-slate-900/60">
              <Search size={14} className="shrink-0 text-slate-400" />
              <input value={cari} onChange={(e) => onCari(e.target.value)} placeholder={placeholderCari} aria-label={placeholderCari}
                className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100" />
            </label>
          </div>
          {pemberitahuan}
          {tabel}
        </div>
      </div>

      {sampingAlami ? (
        <div className="flex min-w-0 flex-col gap-4 self-start">{samping}</div>
      ) : sampingIkutTinggi ? (
        <div className="relative min-h-[38rem] min-w-0">
          <div className="absolute inset-0 flex flex-col gap-4 [&>*:last-child]:min-h-0 [&>*:last-child]:flex-1">{samping}</div>
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-4 [&>*:last-child]:flex-1">{samping}</div>
      )}
    </div>
  );
}
