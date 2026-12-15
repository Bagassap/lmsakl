"use client";

import type { ReactNode } from "react";
import { CalendarClock, ChevronRight, ListChecks, NotebookPen, type LucideIcon } from "lucide-react";

const GRADIEN = "linear-gradient(140deg, #A61B2E 0%, #D7263D 50%, #F0566A 100%)";

function JudulBagian({ children, aksi }: { children: ReactNode; aksi?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center gap-2 px-1">
      <span className="h-3.5 w-1 rounded-full bg-[#2962FF]" />
      <p className="min-w-0 flex-1 text-[13px] font-extrabold tracking-tight text-slate-900 dark:text-white">{children}</p>
      {aksi}
    </div>
  );
}

function AksiCepat({ ikon: Ikon, label, onClick }: { ikon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="flex flex-col items-center gap-2 rounded-2xl bg-white px-2 py-3.5 shadow-[0_6px_18px_-12px_rgba(166,27,46,0.45)] transition-transform active:scale-[0.97] dark:bg-[#1E293B]">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Ikon size={18} /></span>
      <span className="text-center text-[11px] font-bold leading-tight text-slate-700 dark:text-slate-200">{label}</span>
    </button>
  );
}

export type AksiPanel = { ikon: LucideIcon; label: string; onClick: () => void };

export function PanelAbsensiPklApp({
  judul = "Absensi PKL", kicker = "PKL", pemilihTempat, pemilihTanggal, hadirPct, rekap, pulang, sudahAbsen, total, labelTotal,
  onStatus, onJadwal, onDokumentasi, aksi, belumAbsen, laporan, tambahan,
}: {
  judul?: string;
  kicker?: string;
  aksi?: AksiPanel[];
  tambahan?: ReactNode;
  pemilihTempat: ReactNode;
  pemilihTanggal: ReactNode;
  hadirPct: number;
  rekap: { HADIR: number; IZIN: number; SAKIT: number; ALPA: number };
  pulang: number;
  sudahAbsen: number;
  total: number;
  labelTotal: string;
  onStatus: () => void;
  onJadwal?: () => void;
  onDokumentasi?: () => void;
  belumAbsen: ReactNode;
  laporan: ReactNode;
}) {
  const status = [
    { label: "Hadir", nilai: rekap.HADIR, warna: "#86EFAC" },
    { label: "Izin", nilai: rekap.IZIN, warna: "#7DD3FC" },
    { label: "Sakit", nilai: rekap.SAKIT, warna: "#FDBA74" },
    { label: "Alpa", nilai: rekap.ALPA, warna: "#FCA5A5" },
  ];
  const progres = total > 0 ? Math.round((sudahAbsen / total) * 100) : 0;
  const daftarAksi: AksiPanel[] = aksi ?? [
    { ikon: ListChecks, label: "Status Siswa", onClick: onStatus },
    ...(onJadwal ? [{ ikon: CalendarClock, label: "Jadwal Shift", onClick: onJadwal }] : []),
    ...(onDokumentasi ? [{ ikon: NotebookPen, label: "Dokumentasi", onClick: onDokumentasi }] : []),
  ];

  return (
    <div className="space-y-6 lg:hidden">
      <div className="flex items-center justify-between gap-3">
        <div data-pkl-header>
          <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">{kicker}</p>
          <h1 className="text-[22px] font-extrabold tracking-tight text-slate-900 dark:text-white">{judul}</h1>
        </div>
        {pemilihTanggal}
      </div>

      <div className="relative overflow-hidden rounded-[28px] p-5 text-white shadow-[0_18px_40px_-22px_rgba(166,27,46,0.9)]" style={{ background: GRADIEN }}>
        <span className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
        <span className="pointer-events-none absolute -bottom-20 -left-10 h-40 w-40 rounded-full" style={{ background: "rgba(255,255,255,0.05)" }} />
        <div className="relative">{pemilihTempat}</div>
        <button type="button" onClick={onStatus} className="relative mt-4 flex w-full items-end justify-between gap-3 text-left">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold" style={{ color: "rgba(255,255,255,0.72)" }}>Kehadiran hari ini</p>
            <p className="mt-0.5 text-[40px] font-black leading-none tabular-nums" style={{ color: "#FFFFFF" }}>{hadirPct}<span className="text-xl" style={{ color: "rgba(255,255,255,0.7)" }}>%</span></p>
            <p className="mt-1 truncate text-[11.5px] font-semibold" style={{ color: "rgba(255,255,255,0.85)" }}>{rekap.HADIR} dari {total} {labelTotal} hadir · {pulang} pulang</p>
          </div>
          <span className="mb-1 flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
            Rincian <ChevronRight size={13} />
          </span>
        </button>
        <div className="relative mt-4 h-1.5 overflow-hidden rounded-full" style={{ background: "rgba(255,255,255,0.18)" }}>
          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${progres}%`, background: "#FFFFFF" }} />
        </div>
        <div className="relative mt-4 grid grid-cols-4 gap-2">
          {status.map((s) => (
            <div key={s.label} className="rounded-2xl px-2 py-2.5 text-center" style={{ background: "rgba(255,255,255,0.12)" }}>
              <p className="text-lg font-black leading-none tabular-nums" style={{ color: "#FFFFFF" }}>{s.nilai}</p>
              <p className="mt-1 flex items-center justify-center gap-1 text-[10px] font-semibold" style={{ color: "rgba(255,255,255,0.8)" }}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.warna }} />{s.label}
              </p>
            </div>
          ))}
        </div>
      </div>

      <section>
        <JudulBagian>Aksi Cepat</JudulBagian>
        <div className={`grid gap-2.5 ${daftarAksi.length >= 3 ? "grid-cols-3" : daftarAksi.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
          {daftarAksi.map((a) => <AksiCepat key={a.label} ikon={a.ikon} label={a.label} onClick={a.onClick} />)}
        </div>
      </section>

      <section>
        <JudulBagian>Belum Absen</JudulBagian>
        <div className="rounded-3xl bg-white p-4 shadow-[0_6px_18px_-12px_rgba(166,27,46,0.45)] dark:bg-[#1E293B]">{belumAbsen}</div>
      </section>

      {laporan}
      {tambahan}
    </div>
  );
}

export function TombolTempatHero({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="flex max-w-full items-center gap-1.5 rounded-full px-3.5 py-2 text-left text-[12px] font-bold" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
      <span className="truncate">{label}</span>
      <ChevronRight size={13} className="shrink-0 rotate-90" />
    </button>
  );
}

export function PilTempatHero({ daftar, aktif, onPilih }: { daftar: { id: string; nama: string }[]; aktif: string; onPilih: (id: string) => void }) {
  if (daftar.length <= 1) {
    return <p className="truncate text-[12px] font-bold" style={{ color: "#FFFFFF" }}>{daftar[0]?.nama ?? "Belum ada tempat PKL"}</p>;
  }
  return (
    <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {daftar.map((t) => (
        <button key={t.id} type="button" onClick={() => onPilih(t.id)}
          className="shrink-0 rounded-full px-3.5 py-1.5 text-[11.5px] font-bold transition-colors"
          style={aktif === t.id ? { background: "rgba(255,255,255,0.96)", color: "#A61B2E" } : { background: "rgba(255,255,255,0.14)", color: "#FFFFFF" }}>
          {t.nama}
        </button>
      ))}
    </div>
  );
}
