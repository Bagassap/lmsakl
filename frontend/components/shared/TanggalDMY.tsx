"use client";

import { useRef, useState } from "react";
import { CalendarDays } from "lucide-react";

export function keDMY(v: string | null | undefined) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

function keIso(angka: string) {
  if (angka.length !== 8) return null;
  const d = Number(angka.slice(0, 2));
  const m = Number(angka.slice(2, 4));
  const y = Number(angka.slice(4));
  if (y < 1900 || m < 1 || m > 12 || d < 1 || d > new Date(Date.UTC(y, m, 0)).getUTCDate()) return null;
  return `${angka.slice(4)}-${angka.slice(2, 4)}-${angka.slice(0, 2)}`;
}

export function TanggalDMY({ value, onChange, min, max, ariaLabel, className = "", kelas, disabled, required }: {
  value: string; onChange: (v: string) => void; min?: string; max?: string; ariaLabel?: string; className?: string;
  kelas?: string; disabled?: boolean; required?: boolean;
}) {
  const [teks, setTeks] = useState(() => keDMY(value));
  const [asal, setAsal] = useState(value);
  const kalender = useRef<HTMLInputElement>(null);
  if (asal !== value) {
    setAsal(value);
    setTeks(keDMY(value));
  }

  function ketik(v: string) {
    const angka = v.replace(/\D/g, "").slice(0, 8);
    setTeks(angka.length > 4 ? `${angka.slice(0, 2)}/${angka.slice(2, 4)}/${angka.slice(4)}` : angka.length > 2 ? `${angka.slice(0, 2)}/${angka.slice(2)}` : angka);
    if (angka.length === 0) { onChange(""); return; }
    const iso = keIso(angka);
    if (iso) onChange(iso);
  }

  function bukaKalender() {
    const el = kalender.current;
    if (!el) return;
    try { el.showPicker(); } catch { el.focus(); el.click(); }
  }

  const salah = teks.length > 0 && teks.length === 10 && !keIso(teks.replace(/\D/g, ""));

  return (
    <div className={`relative flex min-w-0 items-center gap-1.5 focus-within:ring-2 focus-within:ring-[#2962FF]/40 ${kelas ?? "rounded-xl bg-slate-100 py-1 pl-3 pr-1 dark:bg-slate-900/60"} ${salah ? "ring-2 ring-[#D97706]/60" : ""} ${disabled ? "opacity-60" : ""} ${className}`}>
      <input value={teks} onChange={(e) => ketik(e.target.value)} onBlur={() => setTeks(keDMY(value))} disabled={disabled} required={required}
        inputMode="numeric" placeholder="dd/mm/yyyy" aria-label={ariaLabel} maxLength={10}
        className={`min-w-0 flex-1 bg-transparent tabular-nums outline-none placeholder:font-semibold placeholder:text-slate-400 ${kelas ? "p-0 [color:inherit] [font:inherit]" : "py-1.5 text-sm font-bold text-slate-800 dark:text-slate-100"}`} />
      <button type="button" onClick={bukaKalender} aria-label="Pilih dari kalender" disabled={disabled}
        className={`flex shrink-0 items-center justify-center rounded-lg text-[#A61B2E] hover:bg-white dark:text-[#F5A3AE] dark:hover:bg-slate-800 ${kelas ? "-my-1 h-7 w-7" : "h-8 w-8"}`}>
        <CalendarDays size={15} />
      </button>
      <input ref={kalender} type="date" value={value} min={min} max={max} tabIndex={-1} aria-hidden
        onChange={(e) => onChange(e.target.value)}
        className="pointer-events-none absolute bottom-0 right-0 h-px w-px opacity-0" />
    </div>
  );
}
