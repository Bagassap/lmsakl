"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { CalendarClock, CalendarRange, Check, ChevronLeft, ChevronRight, Clock, Hand, Loader2, Moon, Pencil, Plus, Search, Shuffle, Sun, Sunrise, Trash2, Users, X, type LucideIcon } from "lucide-react";
import { Portal } from "@/components/shared/Portal";
import { TimeInput24 } from "@/components/shared/TimeInput24";
import { Avatar } from "@/components/shared/Avatar";
import { useToast } from "@/components/shared/ToastSystem";
import { namaSiswa } from "@/lib/nama";
import { warnaInisial } from "@/lib/inisial";

let jamUmum: number[] = [7 * 60, 10 * 60, 15 * 60, 17 * 60];
const pendengarJam = new Set<() => void>();
let jamDimuat = false;

function simpanJamUmum(j: number[]) {
  jamUmum = j;
  pendengarJam.forEach((f) => f());
}

function langgananJam(f: () => void) {
  pendengarJam.add(f);
  if (!jamDimuat) {
    jamDimuat = true;
    fetch("/api/pengaturan", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const j = [d?.pklHadirMulai, d?.pklHadirSelesai, d?.pklPulangMulai, d?.pklPulangSelesai];
        if (j.every((x) => typeof x === "number")) simpanJamUmum(j as number[]);
      })
      .catch(() => { jamDimuat = false; });
  }
  return () => { pendengarJam.delete(f); };
}

function useJamUmum() {
  return useSyncExternalStore(langgananJam, () => jamUmum, () => jamUmum);
}

function labelJamUmum() {
  return `${labelMenit(jamUmum[0])}–${labelMenit(jamUmum[1])} · ${labelMenit(jamUmum[2])}–${labelMenit(jamUmum[3])}`;
}

type Mode = "NORMAL" | "KHUSUS" | "BEBAS" | "POLA";

export type ShiftInstansi = { id: string; nama: string; hadirMulai: number; hadirSelesai: number; pulangMulai: number; pulangSelesai: number };
type Pola = { minggu: string[][]; mulai: string };

type BarisJadwal = {
  id: string;
  jadwalMode: Mode;
  hadirMulai: number | null;
  hadirSelesai: number | null;
  pulangMulai: number | null;
  pulangSelesai: number | null;
  catatanJadwal: string | null;
  polaShift: Pola | null;
  bolehPilihShift: boolean;
  tempatMagang: { id: string; namaTempat: string; shiftPkl: ShiftInstansi[] };
  siswa: { id: string; nis: string; user: { nama: string; fotoProfil?: string | null } | null; kelas: { nama: string } | null };
};

const GRADIEN = "linear-gradient(135deg, #A61B2E 0%, #D7263D 45%, #F0566A 100%)";
const HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

const PRESET: { label: string; nama: string; ikon: LucideIcon; jam: [number, number, number, number] }[] = [
  { label: "Shift Pagi", nama: "Pagi", ikon: Sunrise, jam: [5 * 60, 7 * 60, 13 * 60, 15 * 60] },
  { label: "Shift Siang", nama: "Siang", ikon: Sun, jam: [12 * 60, 14 * 60, 20 * 60, 22 * 60] },
  { label: "Shift Malam", nama: "Malam", ikon: Moon, jam: [20 * 60, 22 * 60, 5 * 60, 7 * 60] },
];

function keJam(menit: number | null) {
  if (menit == null) return "";
  return `${String(Math.floor(menit / 60) % 24).padStart(2, "0")}:${String(menit % 60).padStart(2, "0")}`;
}

function dariJam(v: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(v);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function labelMenit(m: number) {
  return keJam(m).replace(":", ".");
}

function labelShift(s: ShiftInstansi) {
  return `${labelMenit(s.hadirMulai)}–${labelMenit(s.hadirSelesai)} · ${labelMenit(s.pulangMulai)}–${labelMenit(s.pulangSelesai)}${s.pulangMulai < s.hadirMulai ? " (besok)" : ""}`;
}

function hariIniJakarta() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

function hariKe(t: string) {
  const [y, m, d] = t.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}

function senin(t: string) {
  const h = hariKe(t);
  const dow = (new Date(h * 86400000).getUTCDay() + 6) % 7;
  return new Date((h - dow) * 86400000).toISOString().slice(0, 10);
}

function indeksMinggu(pola: Pola, t: string) {
  const pekan = Math.floor((hariKe(senin(t)) - hariKe(senin(pola.mulai))) / 7);
  const n = pola.minggu.length;
  return ((pekan % n) + n) % n;
}

export function labelJadwal(b: Pick<BarisJadwal, "jadwalMode" | "hadirMulai" | "hadirSelesai" | "pulangMulai" | "pulangSelesai"> & { bolehPilihShift?: boolean }) {
  const tambahan = b.bolehPilihShift ? " · pilih shift" : "";
  if (b.jadwalMode === "BEBAS") return `Jam bebas${tambahan}`;
  if (b.jadwalMode === "POLA") return `Pola mingguan${tambahan}`;
  if (b.jadwalMode === "KHUSUS" && b.hadirMulai != null && b.pulangMulai != null && b.hadirSelesai != null && b.pulangSelesai != null) {
    return `${labelMenit(b.hadirMulai)}–${labelMenit(b.hadirSelesai)} · ${labelMenit(b.pulangMulai)}–${labelMenit(b.pulangSelesai)}${tambahan}`;
  }
  return `${labelJamUmum()}${tambahan}`;
}

function ChipMode({ mode }: { mode: Mode }) {
  const gaya = mode === "KHUSUS" || mode === "POLA"
    ? "bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"
    : mode === "BEBAS"
      ? "bg-[#D97706]/12 text-[#B45309] dark:bg-[#D97706]/20 dark:text-[#FDBA74]"
      : "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300";
  const label = mode === "KHUSUS" ? "Shift khusus" : mode === "POLA" ? "Pola mingguan" : mode === "BEBAS" ? "Jam bebas" : "Normal";
  return <span className={`inline-flex shrink-0 rounded-md px-1.5 py-0.5 text-[10.5px] font-bold ${gaya}`}>{label}</span>;
}

function PilihanMode({ aktif, ikon: Ikon, judul, keterangan, onClick }: { aktif: boolean; ikon: LucideIcon; judul: string; keterangan: string; onClick: () => void }) {
  return (
    <button type="button" data-keep-style onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-2xl p-2.5 text-left transition-all lg:gap-3 lg:p-3 ${aktif ? "bg-[#2962FF]/10 ring-2 ring-[#2962FF] dark:bg-[#2962FF]/20" : "bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/70"}`}>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl lg:h-10 lg:w-10 ${aktif ? "text-white" : "bg-white text-slate-500 dark:bg-slate-800 dark:text-slate-300"}`} style={aktif ? { background: GRADIEN } : undefined}>
        <Ikon size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-extrabold text-slate-900 dark:text-white lg:text-sm">{judul}</span>
        <span className="block text-[10.5px] font-medium leading-snug text-slate-500 dark:text-slate-400 lg:text-[11px]">{keterangan}</span>
      </span>
      {aktif && <Check size={16} className="shrink-0 text-[#A61B2E] dark:text-[#F5A3AE]" />}
    </button>
  );
}

const INPUT_JAM = "w-full min-w-0 rounded-xl border-0 bg-slate-50 px-1 py-2 text-[13px] font-bold lg:px-1.5 lg:py-2.5 lg:text-sm tabular-nums text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2962FF] dark:bg-slate-900/60 dark:text-slate-100";
const KARTU = "space-y-3 rounded-2xl bg-white p-3.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.15)] dark:bg-slate-800 lg:p-4";

function EmpatJam({ jam, setJam }: { jam: [string, string, string, string]; setJam: (j: [string, string, string, string]) => void }) {
  const ubah = (i: number, v: string) => setJam(jam.map((x, k) => (k === i ? v : x)) as [string, string, string, string]);
  return (
    <>
      <div>
        <p className="mb-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-300 lg:text-xs">Absen datang <span className="text-slate-400">(WIB)</span></p>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 lg:gap-2">
          <TimeInput24 value={jam[0]} onChange={(v) => ubah(0, v)} className={INPUT_JAM} />
          <span className="text-[10.5px] font-bold text-slate-400 lg:text-xs">s/d</span>
          <TimeInput24 value={jam[1]} onChange={(v) => ubah(1, v)} className={INPUT_JAM} />
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-300 lg:text-xs">Absen pulang <span className="text-slate-400">(WIB)</span></p>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 lg:gap-2">
          <TimeInput24 value={jam[2]} onChange={(v) => ubah(2, v)} className={INPUT_JAM} />
          <span className="text-[10.5px] font-bold text-slate-400 lg:text-xs">s/d</span>
          <TimeInput24 value={jam[3]} onChange={(v) => ubah(3, v)} className={INPUT_JAM} />
        </div>
      </div>
    </>
  );
}

type DraftShift = { id: string; nama: string; jam: [string, string, string, string] };

function keDraft(s: ShiftInstansi): DraftShift {
  return { id: s.id, nama: s.nama, jam: [keJam(s.hadirMulai), keJam(s.hadirSelesai), keJam(s.pulangMulai), keJam(s.pulangSelesai)] };
}

function DaftarShiftInstansi({ tempat, shifts, onTersimpan }: { tempat: { id: string; namaTempat: string }; shifts: ShiftInstansi[]; onTersimpan: (s: ShiftInstansi[]) => void }) {
  const toast = useToast();
  const [draft, setDraft] = useState<DraftShift[]>(() => shifts.map(keDraft));
  const [edit, setEdit] = useState<string | null>(null);
  const [simpan, setSimpan] = useState(false);
  const [galat, setGalat] = useState("");
  const berubah = JSON.stringify(draft) !== JSON.stringify(shifts.map(keDraft));

  function tambah(nama = "", jam: [number, number, number, number] = [8 * 60, 9 * 60, 16 * 60, 17 * 60]) {
    const id = Math.random().toString(36).slice(2, 10);
    let n = nama;
    let i = 2;
    while (n && draft.some((d) => d.nama.toLowerCase() === n.toLowerCase())) n = `${nama} ${i++}`;
    setDraft([...draft, { id, nama: n, jam: jam.map(keJam) as [string, string, string, string] }]);
    setEdit(id);
  }

  async function kirim() {
    setGalat("");
    const isi = draft.map((d) => {
      const m = d.jam.map(dariJam);
      return { id: d.id, nama: d.nama.trim(), hadirMulai: m[0], hadirSelesai: m[1], pulangMulai: m[2], pulangSelesai: m[3] };
    });
    if (isi.some((x) => !x.nama || [x.hadirMulai, x.hadirSelesai, x.pulangMulai, x.pulangSelesai].some((v) => v == null))) {
      setGalat("Lengkapi nama dan keempat jam setiap shift.");
      return;
    }
    setSimpan(true);
    try {
      const res = await fetch(`/api/magang/penempatan/tempat/${tempat.id}/shift`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ shifts: isi }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setGalat(Array.isArray(data?.message) ? data.message.join(", ") : data?.message ?? "Gagal menyimpan daftar shift");
        return;
      }
      const baru: ShiftInstansi[] = Array.isArray(data?.shiftPkl) ? data.shiftPkl : [];
      setDraft(baru.map(keDraft));
      setEdit(null);
      onTersimpan(baru);
      toast.success("Daftar shift disimpan", tempat.namaTempat);
    } finally {
      setSimpan(false);
    }
  }

  return (
    <div className={KARTU}>
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><CalendarClock size={15} /></span>
        <p className="min-w-0 flex-1 truncate text-[13px] font-extrabold text-slate-900 dark:text-white lg:text-sm">Daftar Shift {tempat.namaTempat}</p>
      </div>
      <p className="text-[11px] font-medium leading-relaxed text-slate-500 dark:text-slate-400">Berlaku untuk semua siswa di instansi ini.</p>

      <div className="space-y-2">
        {draft.length === 0 && <p className="rounded-xl bg-slate-50 px-3 py-3 text-center text-xs font-semibold text-slate-400 dark:bg-slate-900/60">Belum ada shift</p>}
        {draft.map((d) => {
          const m = d.jam.map(dariJam);
          const lengkap = m.every((v) => v != null);
          return edit === d.id ? (
            <div key={d.id} className="space-y-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-900/60">
              <input value={d.nama} onChange={(e) => setDraft(draft.map((x) => (x.id === d.id ? { ...x, nama: e.target.value } : x)))} maxLength={40} placeholder="Nama shift"
                className="w-full rounded-xl border-0 bg-white px-3 py-2.5 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2962FF] dark:bg-slate-800 dark:text-slate-100" />
              <EmpatJam jam={d.jam} setJam={(j) => setDraft(draft.map((x) => (x.id === d.id ? { ...x, jam: j } : x)))} />
              <button type="button" data-keep-style onClick={() => setEdit(null)}
                className="h-9 w-full rounded-xl bg-white text-xs font-bold text-[#1745B0] dark:bg-slate-800 dark:text-[#BFDBFE]">Selesai</button>
            </div>
          ) : (
            <div key={d.id} className="flex items-center gap-2 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-900/60">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{d.nama || "Tanpa nama"}</p>
                <p className="truncate text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                  {lengkap ? labelShift({ id: d.id, nama: d.nama, hadirMulai: m[0]!, hadirSelesai: m[1]!, pulangMulai: m[2]!, pulangSelesai: m[3]! }) : "Jam belum lengkap"}
                </p>
              </div>
              <button type="button" data-keep-style onClick={() => setEdit(d.id)} aria-label={`Ubah ${d.nama}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-500 dark:bg-slate-800 dark:text-slate-300"><Pencil size={13} /></button>
              <button type="button" data-keep-style onClick={() => setDraft(draft.filter((x) => x.id !== d.id))} aria-label={`Hapus ${d.nama}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#DC2626] dark:bg-slate-800 dark:text-[#FCA5A5]"><Trash2 size={13} /></button>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PRESET.map((p) => (
          <button key={p.label} type="button" data-keep-style onClick={() => tambah(p.nama, p.jam)}
            className="flex items-center gap-1.5 rounded-full bg-[#2962FF]/10 px-3 py-1.5 text-[11px] font-bold text-[#1745B0] hover:bg-[#2962FF]/20 dark:bg-[#2962FF]/25 dark:text-[#BFDBFE]">
            <p.ikon size={12} />{p.label}
          </button>
        ))}
        <button type="button" data-keep-style onClick={() => tambah()}
          className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200">
          <Plus size={12} />Shift lain
        </button>
      </div>

      {(berubah || galat) && (
        <div className="space-y-2 lg:flex lg:items-center lg:gap-2 lg:space-y-0">
          {galat && <p className="min-w-0 text-[11px] font-semibold text-[#B91C1C] dark:text-[#FCA5A5] lg:flex-1">{galat}</p>}
          {berubah && (
            <button type="button" data-keep-style onClick={kirim} disabled={simpan}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white disabled:opacity-60 lg:ml-auto lg:w-auto" style={{ background: GRADIEN }}>
              {simpan && <Loader2 size={13} className="animate-spin" />}Simpan daftar shift
            </button>
          )}
        </div>
      )}
    </div>
  );
}


function bacaJam(e: string): number[] | null {
  const m = /^JAM:(\d{1,4})-(\d{1,4})-(\d{1,4})-(\d{1,4})$/.exec(e);
  return m ? m.slice(1).map(Number) : null;
}

function jamValid(e: string) {
  const j = bacaJam(e);
  return !!j && j[0] < j[1] && j[2] < j[3] && j[0] <= 1439 && j[2] <= 1439;
}

function JamHari({ label, entri, onUbah }: { label: string; entri: string; onUbah: (v: string) => void }) {
  const j = bacaJam(entri) ?? jamUmum;
  const set = (i: number, v: string) => {
    const m = dariJam(v);
    if (m == null) return;
    onUbah(`JAM:${j.map((x, k) => (k === i ? m : x)).join("-")}`);
  };
  const salah = !jamValid(entri);
  const kolom = (judul: string, a: number, b: number) => (
    <div className="min-w-0">
      <p className="mb-1 text-[10.5px] font-bold text-slate-500 dark:text-slate-400">{judul}</p>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1">
        <TimeInput24 value={keJam(j[a])} onChange={(v) => set(a, v)} className={INPUT_JAM} />
        <span className="text-[10px] font-bold text-slate-400">s/d</span>
        <TimeInput24 value={keJam(j[b])} onChange={(v) => set(b, v)} className={INPUT_JAM} />
      </div>
    </div>
  );
  return (
    <div className="col-span-full rounded-xl bg-[#2962FF]/[0.06] p-2.5 dark:bg-[#2962FF]/15">
      <p className="mb-2 text-[11px] font-extrabold text-[#1745B0] dark:text-[#BFDBFE]">Jam {label} <span className="font-bold text-slate-400">(WIB)</span></p>
      <div className="grid gap-2">
        {kolom("Absen datang", 0, 1)}
        {kolom("Absen pulang", 2, 3)}
      </div>
      {salah && <p className="mt-1.5 text-[10.5px] font-bold text-[#B91C1C] dark:text-[#FCA5A5]">Jam selesai harus setelah jam mulai</p>}
    </div>
  );
}

function PolaEditor({ shifts, minggu, setMinggu, mingguIni, setMingguIni }: {
  shifts: ShiftInstansi[]; minggu: string[][]; setMinggu: (m: string[][]) => void; mingguIni: number; setMingguIni: (n: number) => void;
}) {
  const opsi = [
    ...shifts.map((s) => ({ value: s.id, label: s.nama })),
    { value: "NORMAL", label: "Normal 07–17" },
    { value: "JAM", label: "Atur jam…" },
    { value: "BEBAS", label: "Jam bebas" },
  ];
  const dua = minggu.length === 2;
  const ubah = (w: number, h: number, v: string) => setMinggu(minggu.map((m, i) => (i === w ? m.map((x, k) => (k === h ? v : x)) : m)));
  const warna = (v: string) => v === "NORMAL" ? "bg-slate-50 text-slate-700 dark:bg-slate-900/60 dark:text-slate-200"
      : "bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#BFDBFE]";

  return (
    <div className={KARTU}>
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><CalendarRange size={15} /></span>
        <p className="min-w-0 flex-1 text-sm font-extrabold text-slate-900 dark:text-white">Pola Mingguan</p>
      </div>
      <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900/60">
        {([[false, "Sama tiap minggu"], [true, "Selang-seling 2 minggu"]] as const).map(([v, l]) => (
          <button key={l} type="button" data-keep-style
            onClick={() => { setMinggu(v ? [minggu[0], minggu[1] ?? [...minggu[0]]] : [minggu[0]]); if (!v) setMingguIni(0); }}
            className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold ${dua === v ? "text-white" : "text-slate-500 dark:text-slate-400"}`}
            style={dua === v ? { background: GRADIEN } : undefined}>{l}</button>
        ))}
      </div>

      <div className={`grid gap-1.5 ${dua ? "grid-cols-[3.25rem_minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[4.5rem_1fr_1fr]" : "grid-cols-[3.25rem_minmax(0,1fr)] lg:grid-cols-[4.5rem_1fr]"}`}>
        <span />
        {minggu.map((_, w) => (
          <span key={w} className="text-center text-[10.5px] font-extrabold text-slate-500 dark:text-slate-400">
            {dua ? `Minggu ${w === 0 ? "A" : "B"}` : "Shift"}{dua && w === mingguIni ? " · ini" : ""}
          </span>
        ))}
        {HARI.map((h, i) => (
          <div key={h} className="contents">
            <span className="self-center text-[11px] font-bold text-slate-700 dark:text-slate-300 lg:text-xs">{h}</span>
            {minggu.map((m, w) => {
              const jam = bacaJam(m[i]);
              return (
                <select key={w} value={jam ? "JAM" : m[i]} onChange={(e) => ubah(w, i, e.target.value === "JAM" ? `JAM:${jamUmum.join("-")}` : e.target.value)} aria-label={`${h} minggu ${w + 1}`}
                  className={`w-full min-w-0 rounded-lg border-0 px-1.5 py-2 text-[11px] font-bold focus:outline-none lg:px-2 lg:text-xs focus:ring-2 focus:ring-[#2962FF] ${warna(m[i])}`}>
                  {opsi.map((o) => <option key={o.value} value={o.value}>{o.value === "JAM" && jam ? `Jam ${keJam(jam[0]).replace(":", ".")}–${keJam(jam[3]).replace(":", ".")}` : o.label}</option>)}
                </select>
              );
            })}
            {minggu.map((m, w) => (bacaJam(m[i]) ? (
              <JamHari key={`j${w}`} label={dua ? `${h} · Minggu ${w === 0 ? "A" : "B"}` : h} entri={m[i]} onUbah={(v) => ubah(w, i, v)} />
            ) : null))}
          </div>
        ))}
      </div>

      {dua && (
        <div>
          <p className="mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">Minggu ini memakai</p>
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900/60">
            {[0, 1].map((w) => (
              <button key={w} type="button" data-keep-style onClick={() => setMingguIni(w)}
                className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold ${mingguIni === w ? "text-white" : "text-slate-500 dark:text-slate-400"}`}
                style={mingguIni === w ? { background: GRADIEN } : undefined}>Minggu {w === 0 ? "A" : "B"}</button>
            ))}
          </div>
        </div>
      )}
      {shifts.length === 0 && (
        <p className="rounded-xl bg-[#2962FF]/[0.06] px-3 py-2.5 text-[11px] font-semibold text-[#1745B0] dark:bg-[#2962FF]/15 dark:text-[#BFDBFE]">Pilih &ldquo;Atur jam…&rdquo; untuk mengisi jam hari tertentu, atau tambahkan shift instansi di bawah.</p>
      )}
    </div>
  );
}

function Editor({ baris, rekan, onBatal, onTersimpan, onShiftTempat }: {
  baris: BarisJadwal; rekan: BarisJadwal[]; onBatal: () => void; onTersimpan: (b: BarisJadwal[]) => void; onShiftTempat: (tempatId: string, s: ShiftInstansi[]) => void;
}) {
  const toast = useToast();
  const shifts = baris.tempatMagang.shiftPkl ?? [];
  const idShift = new Set(shifts.map((s) => s.id));
  const [mode, setMode] = useState<Mode>(baris.jadwalMode);
  const [jam, setJam] = useState<[string, string, string, string]>([
    keJam(baris.hadirMulai ?? 5 * 60), keJam(baris.hadirSelesai ?? 7 * 60), keJam(baris.pulangMulai ?? 13 * 60), keJam(baris.pulangSelesai ?? 15 * 60),
  ]);
  const [minggu, setMinggu] = useState<string[][]>(() => {
    const p = baris.polaShift;
    const awal = p?.minggu?.length ? p.minggu : [["NORMAL", "NORMAL", "NORMAL", "NORMAL", "NORMAL", "NORMAL", "NORMAL"]];
    return awal.map((m) => m.map((e) => (["NORMAL", "BEBAS"].includes(e) || idShift.has(e) || bacaJam(e) ? e : "NORMAL")));
  });
  const [mingguIni, setMingguIni] = useState(() => (baris.polaShift?.minggu?.length ? indeksMinggu(baris.polaShift, hariIniJakarta()) : 0));
  const [bolehPilih, setBolehPilih] = useState(baris.bolehPilihShift);
  const [catatan, setCatatan] = useState(baris.catatanJadwal ?? "");
  const [semua, setSemua] = useState(false);
  const [simpan, setSimpan] = useState(false);
  const [galat, setGalat] = useState("");

  const menit = jam.map(dariJam);
  const lintasHari = mode === "KHUSUS" && menit[2] != null && menit[0] != null && menit[2] < menit[0];

  async function kirim() {
    setGalat("");
    if (mode === "KHUSUS" && menit.some((m) => m == null)) { setGalat("Lengkapi keempat jam shift."); return; }
    if (mode === "POLA" && minggu.flat().some((e) => bacaJam(e) && !jamValid(e))) { setGalat("Periksa jam pada pola: jam selesai harus setelah jam mulai."); return; }
    if (bolehPilih && shifts.length === 0) { setGalat("Tambahkan dan simpan daftar shift instansi dulu agar siswa bisa memilih shift."); return; }
    setSimpan(true);
    try {
      const mulaiSenin = senin(hariIniJakarta());
      const mulai = new Date((hariKe(mulaiSenin) - 7 * (minggu.length === 2 ? mingguIni : 0)) * 86400000).toISOString().slice(0, 10);
      const body = {
        jadwalMode: mode,
        catatanJadwal: catatan,
        bolehPilihShift: bolehPilih,
        ...(mode === "KHUSUS" ? { hadirMulai: menit[0], hadirSelesai: menit[1], pulangMulai: menit[2], pulangSelesai: menit[3] } : {}),
        ...(mode === "POLA" ? { polaShift: { minggu, mulai } } : {}),
      };
      const target = semua ? [baris, ...rekan] : [baris];
      const hasil: BarisJadwal[] = [];
      const gagal: string[] = [];
      let pesanGagal = "";
      for (const t of target) {
        const res = await fetch(`/api/magang/penempatan/${t.id}/jadwal`, {
          method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          gagal.push(namaSiswa(t.siswa.user?.nama ?? "Siswa"));
          pesanGagal = Array.isArray(data?.message) ? data.message.join(", ") : data?.message ?? "Gagal menyimpan jadwal";
          continue;
        }
        hasil.push({ ...t, ...data });
      }
      if (gagal.length) {
        setGalat(`${pesanGagal}${target.length > 1 ? ` (${gagal.join(", ")})` : ""}`);
        if (hasil.length) onTersimpan(hasil);
        return;
      }
      toast.success("Jadwal absen disimpan", target.length > 1 ? `${target.length} siswa ${baris.tempatMagang.namaTempat}` : namaSiswa(baris.siswa.user?.nama ?? ""));
      onTersimpan(hasil);
    } finally {
      setSimpan(false);
    }
  }

  const nama = namaSiswa(baris.siswa.user?.nama ?? "Siswa");
  const tampilDaftarShift = mode === "POLA" || bolehPilih;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-4 lg:space-y-4 lg:p-5">
        <div className="flex items-center gap-2.5 rounded-2xl bg-white p-2.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.15)] dark:bg-slate-800 lg:gap-3 lg:bg-transparent lg:p-0 lg:shadow-none lg:dark:bg-transparent">
          <button type="button" data-keep-style onClick={onBatal} aria-label="Kembali ke daftar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] lg:hidden dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
            <ChevronLeft size={16} />
          </button>
          <Avatar src={baris.siswa.user?.fotoProfil} nama={nama} sizePx={36} fallbackBg={warnaInisial(nama)} textClassName="text-[11px] font-bold" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-extrabold text-slate-900 dark:text-white lg:text-sm">{nama}</p>
            <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{baris.tempatMagang.namaTempat}</p>
          </div>
        </div>

        <div className="space-y-2">
          <PilihanMode aktif={mode === "NORMAL"} ikon={Clock} judul="Jadwal normal" keterangan={`Datang ${labelMenit(jamUmum[0])}–${labelMenit(jamUmum[1])} · Pulang ${labelMenit(jamUmum[2])}–${labelMenit(jamUmum[3])}`} onClick={() => setMode("NORMAL")} />
          <PilihanMode aktif={mode === "KHUSUS"} ikon={CalendarClock} judul="Shift tetap" keterangan="Jam shift yang sama setiap hari" onClick={() => setMode("KHUSUS")} />
          <PilihanMode aktif={mode === "POLA"} ikon={CalendarRange} judul="Pola mingguan" keterangan="Shift berbeda tiap hari, bisa selang-seling 2 minggu" onClick={() => setMode("POLA")} />
          <PilihanMode aktif={mode === "BEBAS"} ikon={Shuffle} judul="Jam bebas" keterangan="Tanpa batas jam absen" onClick={() => setMode("BEBAS")} />
        </div>

        {mode === "KHUSUS" && (
          <div className={KARTU}>
            <div className="flex flex-wrap gap-1.5">
              {PRESET.map((p) => (
                <button key={p.label} type="button" data-keep-style onClick={() => setJam(p.jam.map(keJam) as [string, string, string, string])}
                  className="flex items-center gap-1.5 rounded-full bg-[#2962FF]/10 px-3 py-1.5 text-[11px] font-bold text-[#1745B0] hover:bg-[#2962FF]/20 dark:bg-[#2962FF]/25 dark:text-[#BFDBFE]">
                  <p.ikon size={12} />{p.label}
                </button>
              ))}
            </div>
            <EmpatJam jam={jam} setJam={setJam} />
            {lintasHari && (
              <p className="flex items-start gap-2 rounded-xl bg-[#2962FF]/[0.07] px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-[#1745B0] dark:bg-[#2962FF]/15 dark:text-[#BFDBFE]">
                <Moon size={13} className="mt-0.5 shrink-0" />Shift malam: absen pulang dilakukan keesokan paginya dan tetap tercatat di tanggal absen datang.
              </p>
            )}
          </div>
        )}

        {mode === "POLA" && <PolaEditor shifts={shifts} minggu={minggu} setMinggu={setMinggu} mingguIni={mingguIni} setMingguIni={setMingguIni} />}

        <button type="button" data-keep-style onClick={() => setBolehPilih(!bolehPilih)}
          className="flex w-full items-center gap-2.5 rounded-2xl bg-white p-3 text-left shadow-[0_2px_10px_-4px_rgba(15,23,42,0.15)] dark:bg-slate-800 lg:gap-3 lg:p-3.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Hand size={16} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-extrabold text-slate-900 dark:text-white">Siswa boleh pilih shift</span>
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">Saat absen datang, siswa memilih shift yang dijalani hari itu</span>
          </span>
          <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${bolehPilih ? "bg-[#2962FF]" : "bg-slate-300 dark:bg-slate-600"}`}>
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${bolehPilih ? "left-[22px]" : "left-0.5"}`} />
          </span>
        </button>

        {tampilDaftarShift && (
          <DaftarShiftInstansi key={baris.tempatMagang.id} tempat={baris.tempatMagang} shifts={shifts}
            onTersimpan={(s) => onShiftTempat(baris.tempatMagang.id, s)} />
        )}

        {rekan.length > 0 && (
          <button type="button" data-keep-style onClick={() => setSemua(!semua)}
            className="flex w-full items-center gap-2.5 rounded-2xl bg-white p-3 text-left shadow-[0_2px_10px_-4px_rgba(15,23,42,0.15)] dark:bg-slate-800 lg:gap-3 lg:p-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Users size={16} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold text-slate-900 dark:text-white">Terapkan juga ke {rekan.length} siswa lain</span>
              <span className="block truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{rekan.map((r) => namaSiswa(r.siswa.user?.nama ?? "Siswa")).join(", ")}</span>
            </span>
            <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${semua ? "bg-[#2962FF]" : "bg-slate-300 dark:bg-slate-600"}`}>
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${semua ? "left-[22px]" : "left-0.5"}`} />
            </span>
          </button>
        )}

        {mode !== "NORMAL" && (
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">Catatan (opsional)</span>
            <input value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={200} placeholder="Contoh: jadwal dari HRD toko"
              className="w-full rounded-xl border-0 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2962FF] dark:bg-slate-900/60 dark:text-slate-100" />
          </label>
        )}
      </div>

      <div className="shrink-0 space-y-2 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:bg-slate-800 lg:flex lg:items-center lg:gap-2 lg:space-y-0 lg:px-5 lg:py-4">
        {galat ? <p className="min-w-0 text-xs font-semibold text-[#B91C1C] dark:text-[#FCA5A5] lg:flex-1">{galat}</p> : <span className="hidden lg:block lg:flex-1" />}
        <div className="flex gap-2">
          <button type="button" data-keep-style onClick={onBatal}
            className="h-10 flex-1 rounded-xl bg-slate-100 px-4 text-sm font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200 lg:flex-none">Batal</button>
          <button type="button" data-keep-style onClick={kirim} disabled={simpan}
            className="flex h-10 flex-[2] items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold text-white disabled:opacity-60 lg:flex-none" style={{ background: GRADIEN }}>
            {simpan && <Loader2 size={14} className="animate-spin" />}{semua ? `Simpan ${rekan.length + 1} siswa` : "Simpan"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function JadwalShiftModal({ tempatId, onClose }: { tempatId?: string; onClose: () => void }) {
  useJamUmum();
  const [rows, setRows] = useState<BarisJadwal[]>([]);
  const [loading, setLoading] = useState(true);
  const [cari, setCari] = useState("");
  const [hanyaTempat, setHanyaTempat] = useState(!!tempatId);
  const [dipilih, setDipilih] = useState<string | null>(null);

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/magang/penempatan/jadwal", { cache: "no-store" });
      const data = await res.json().catch(() => []);
      setRows(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { muat(); }, [muat]);

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return rows
      .filter((r) => (hanyaTempat && tempatId ? r.tempatMagang.id === tempatId : true))
      .filter((r) => (q ? (r.siswa.user?.nama ?? "").toLowerCase().includes(q) || r.tempatMagang.namaTempat.toLowerCase().includes(q) : true));
  }, [rows, cari, hanyaTempat, tempatId]);

  const jumlahShift = rows.filter((r) => r.jadwalMode !== "NORMAL" || r.bolehPilihShift).length;
  const baris = rows.find((r) => r.id === dipilih) ?? null;

  return (
    <Portal>
      <div data-plain className="fixed inset-0 z-[80] flex items-end justify-center lg:items-center lg:p-6">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose} className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" />
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", damping: 26, stiffness: 320 }}
          className="relative z-10 flex h-[100dvh] w-full max-w-5xl flex-col overflow-hidden bg-slate-100 shadow-2xl dark:bg-slate-900 lg:h-[86dvh] lg:rounded-[28px]">
          <div className="relative flex shrink-0 items-center gap-2.5 overflow-hidden px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white lg:gap-3 lg:px-6 lg:py-4" style={{ background: GRADIEN }}>
            <span className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl lg:h-10 lg:w-10 lg:rounded-2xl" style={{ background: "rgba(255,255,255,0.16)" }}>
              <CalendarClock size={17} />
            </span>
            <h2 className="relative min-w-0 flex-1 truncate text-[15px] font-extrabold lg:text-base" style={{ color: "#FFFFFF" }}>Jadwal Shift PKL</h2>
            <span className="relative shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-bold lg:px-3 lg:text-[11px]" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>{jumlahShift} shift</span>
            <button type="button" onClick={onClose} aria-label="Tutup" className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl lg:h-9 lg:w-9" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
              <X size={16} />
            </button>
          </div>

          <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_27rem]">
            <div className={`min-h-0 flex-col ${baris ? "hidden lg:flex" : "flex"}`}>
              <div className="shrink-0 space-y-2 p-3 lg:space-y-2.5 lg:p-4">
                <label className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-sm lg:py-2.5 focus-within:ring-2 focus-within:ring-[#2962FF] dark:bg-slate-800">
                  <Search size={14} className="shrink-0 text-slate-400" />
                  <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari siswa atau instansi..." aria-label="Cari siswa atau instansi"
                    className="min-w-0 flex-1 bg-transparent text-[13px] text-slate-800 placeholder:text-slate-400 lg:text-sm focus:outline-none dark:text-slate-100" />
                </label>
                {tempatId && (
                  <div className="flex gap-1 rounded-xl bg-white p-1 shadow-sm dark:bg-slate-800">
                    {([[true, "Tempat terpilih"], [false, "Semua tempat"]] as const).map(([v, l]) => (
                      <button key={l} type="button" data-keep-style onClick={() => setHanyaTempat(v)}
                        className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold lg:text-xs ${hanyaTempat === v ? "text-white" : "text-slate-500 dark:text-slate-400"}`}
                        style={hanyaTempat === v ? { background: GRADIEN } : undefined}>{l}</button>
                    ))}
                  </div>
                )}
              </div>
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))] lg:px-4 lg:pb-4">
                {loading ? (
                  [0, 1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-white dark:bg-slate-800" />)
                ) : tampil.length === 0 ? (
                  <p className="py-12 text-center text-sm font-semibold text-slate-400">Tidak ada siswa PKL aktif</p>
                ) : tampil.map((r) => {
                  const nama = namaSiswa(r.siswa.user?.nama ?? "Siswa");
                  const aktif = r.id === dipilih;
                  return (
                    <button key={r.id} type="button" data-keep-style onClick={() => setDipilih(r.id)}
                      className={`flex w-full items-center gap-2.5 rounded-2xl p-2.5 text-left transition-all lg:gap-3 lg:p-3 ${aktif ? "bg-white ring-2 ring-[#2962FF] dark:bg-slate-800" : "bg-white hover:shadow-md dark:bg-slate-800"}`}>
                      <Avatar src={r.siswa.user?.fotoProfil} nama={nama} sizePx={34} fallbackBg={warnaInisial(nama)} textClassName="text-[10px] font-bold" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold text-slate-900 dark:text-white lg:text-sm">{nama}</span>
                        <span className="block truncate text-[10.5px] font-medium text-slate-500 dark:text-slate-400 lg:text-[11px]">{r.tempatMagang.namaTempat}</span>
                        <span className="mt-1 flex min-w-0 items-center gap-1.5 lg:hidden">
                          <ChipMode mode={r.jadwalMode} />
                          <span className="truncate text-[10.5px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">{labelJadwal(r)}</span>
                        </span>
                      </span>
                      <span className="hidden shrink-0 flex-col items-end gap-1 lg:flex">
                        <ChipMode mode={r.jadwalMode} />
                        <span className="text-[10.5px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">{labelJadwal(r)}</span>
                      </span>
                      <ChevronRight size={15} className="shrink-0 text-slate-300 dark:text-slate-600 lg:hidden" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`min-h-0 flex-col bg-white/60 dark:bg-slate-800/40 lg:flex ${baris ? "flex" : "hidden"}`}>
              {baris ? (
                <Editor key={baris.id} baris={baris} rekan={rows.filter((r) => r.id !== baris.id && r.tempatMagang.id === baris.tempatMagang.id)} onBatal={() => setDipilih(null)}
                  onTersimpan={(list) => { const m = new Map(list.map((b) => [b.id, b])); setRows((prev) => prev.map((x) => { const b = m.get(x.id); return b ? { ...b, tempatMagang: x.tempatMagang } : x; })); setDipilih(null); }}
                  onShiftTempat={(tid, s) => setRows((prev) => prev.map((x) => (x.tempatMagang.id === tid ? { ...x, tempatMagang: { ...x.tempatMagang, shiftPkl: s } } : x)))} />
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                  <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><CalendarClock size={24} /></span>
                  <p className="text-sm font-bold text-slate-600 dark:text-slate-300">Pilih siswa untuk mengatur jadwalnya</p>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </Portal>
  );
}
