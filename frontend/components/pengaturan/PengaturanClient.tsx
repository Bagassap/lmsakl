"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Briefcase, CalendarClock, Camera, ChevronRight, ClipboardCheck, Clock, FileSpreadsheet, FileText, GraduationCap, Loader2, Save, Settings,
  ShieldCheck, ToggleRight, UserPlus, UsersRound, type LucideIcon,
} from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { TimeInput24 } from "@/components/shared/TimeInput24";
import { DataSiswaHeader } from "@/components/data-siswa/DataSiswaHeader";
import { ResetPasswordModal } from "@/components/shared/ResetPasswordModal";
import { PasswordSiswaModal } from "@/components/shared/PasswordSiswaModal";
import { KelolaGuruModal } from "@/components/akun/KelolaGuruModal";
import { KelolaAdminModal } from "@/components/akun/KelolaAdminModal";
import { ImportSiswaModal } from "@/components/akun/ImportSiswaModal";
import { CreateAccountModal } from "@/components/akun/CreateAccountModal";
import type { Kelas } from "@/components/absensi-harian/types";

type Pengaturan = { magangAktif: boolean; ukkAktif: boolean; absensiHarianXIIAktif: boolean };
type Key = keyof Pengaturan;
type AturDok = { bebas: boolean; mulai: string; selesai: string };
type JenisJadwal = "magang" | "ukk";
type AturJadwal = { tglBuka: string; jamBuka: string; mulai: string; selesai: string };

const LABEL_FITUR: Record<Key, string> = { magangAktif: "Menu PKL/Magang", ukkAktif: "Menu UKK", absensiHarianXIIAktif: "Absensi Harian kelas XII" };

function keJam(menit: number) {
  return `${String(Math.floor(menit / 60)).padStart(2, "0")}:${String(menit % 60).padStart(2, "0")}`;
}

function keMenit(jam: string) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(jam);
  if (!m) return null;
  const h = Number(m[1]);
  const mm = Number(m[2]);
  return h < 24 && mm < 60 ? h * 60 + mm : null;
}

function WaktuDokumentasi({ awal }: { awal: AturDok }) {
  const toast = useToast();
  const [isi, setIsi] = useState(awal);
  const [tersimpan, setTersimpan] = useState(awal);
  const [simpan, setSimpan] = useState(false);
  const berubah = isi.bebas !== tersimpan.bebas || (!isi.bebas && (isi.mulai !== tersimpan.mulai || isi.selesai !== tersimpan.selesai));
  const mulai = keMenit(isi.mulai);
  const selesai = keMenit(isi.selesai);
  const valid = isi.bebas || (mulai !== null && selesai !== null && mulai !== selesai);

  async function kirim() {
    if (!valid) return;
    setSimpan(true);
    try {
      const res = await fetch("/api/pengaturan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isi.bebas ? { dokumentasiBebas: true } : { dokumentasiBebas: false, dokumentasiMulai: mulai, dokumentasiSelesai: selesai }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(Array.isArray(d?.message) ? d.message[0] : d?.message);
      }
      setTersimpan(isi);
      toast.success("Waktu dokumentasi disimpan", isi.bebas ? "Siswa bisa mengirim kapan saja" : `Dibuka ${isi.mulai}–${isi.selesai} WIB`);
    } catch (e) {
      toast.error("Gagal menyimpan", e instanceof Error && e.message ? e.message : "Coba lagi.");
    } finally {
      setSimpan(false);
    }
  }

  const pilihan = (bebas: boolean, label: string) => (
    <button type="button" data-keep-style onClick={() => setIsi((x) => ({ ...x, bebas }))}
      className={`flex-1 rounded-xl px-3 py-2.5 text-[12.5px] font-bold transition-colors ${isi.bebas === bebas ? "" : "text-slate-500 hover:text-[#A61B2E] dark:text-slate-400"}`}
      style={isi.bebas === bebas ? { background: GRADIEN, color: "#FFFFFF" } : undefined}>{label}</button>
  );

  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-[0_4px_18px_-10px_rgba(15,23,42,0.25)] dark:bg-slate-800">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: GRADIEN }}><Camera size={21} /></span>
        <p className="min-w-0 flex-1 truncate text-sm font-extrabold text-slate-900 dark:text-white">Waktu Dokumentasi PKL</p>
        <span className="hidden shrink-0 items-center gap-1 rounded-full bg-[#2962FF]/10 px-2.5 py-1 text-[11px] font-bold text-[#1745B0] sm:inline-flex dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
          <Clock size={12} /> {tersimpan.bebas ? "Kapan saja" : `${tersimpan.mulai}–${tersimpan.selesai} WIB`}
        </span>
      </div>
      <div className="flex gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-900/60">
        {pilihan(false, "Jam tertentu")}
        {pilihan(true, "Kapan saja")}
      </div>
      {!isi.bebas && (
        <div className="grid grid-cols-2 gap-3">
          {(["mulai", "selesai"] as const).map((k) => (
            <label key={k} className="block">
              <span className="mb-1.5 block text-[11.5px] font-bold text-slate-500 dark:text-slate-400">{k === "mulai" ? "Dibuka" : "Ditutup"}</span>
              <div className="flex items-center gap-1.5">
                <TimeInput24 value={isi[k]} onChange={(v) => setIsi((x) => ({ ...x, [k]: v }))}
                  className="rounded-xl bg-slate-100 px-2 py-2.5 text-sm font-bold tabular-nums text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-900/60 dark:text-slate-100" />
                <span className="shrink-0 text-[11px] font-bold text-slate-400">WIB</span>
              </div>
            </label>
          ))}
        </div>
      )}
      <button type="button" data-keep-style onClick={kirim} disabled={!berubah || !valid || simpan}
        className="flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-50" style={{ background: GRADIEN, color: "#FFFFFF" }}>
        {simpan ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Simpan Waktu
      </button>
    </div>
  );
}
const ZONA_WIB = 7 * 3600 * 1000;

function dariIso(iso: string | null | undefined) {
  if (!iso) return { tgl: "", jam: "07:00" };
  const d = new Date(new Date(iso).getTime() + ZONA_WIB);
  if (Number.isNaN(d.getTime())) return { tgl: "", jam: "07:00" };
  return { tgl: d.toISOString().slice(0, 10), jam: d.toISOString().slice(11, 16) };
}

function tglSaja(v: string | null | undefined) {
  return v ? String(v).slice(0, 10) : "";
}

function bacaJadwal(d: Record<string, unknown> | null, f: JenisJadwal): AturJadwal {
  const b = dariIso(d?.[`${f}Dibuka`] as string | null);
  return { tglBuka: b.tgl, jamBuka: b.jam, mulai: tglSaja(d?.[`${f}Mulai`] as string | null), selesai: tglSaja(d?.[`${f}Selesai`] as string | null) };
}

function formatTgl(ymd: string) {
  if (!ymd) return "";
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function statusJadwal(j: AturJadwal, aktif: boolean) {
  if (!aktif) return { label: "Saklar mati", warna: "slate" as const };
  const now = Date.now();
  if (j.tglBuka && new Date(`${j.tglBuka}T${j.jamBuka}:00+07:00`).getTime() > now) return { label: `Dibuka ${formatTgl(j.tglBuka)} ${j.jamBuka.replace(":", ".")}`, warna: "ungu" as const };
  if (j.selesai && new Date(`${j.selesai}T00:00:00+07:00`).getTime() + 86400000 <= now) return { label: "Sudah ditutup", warna: "slate" as const };
  return { label: "Terbuka", warna: "hijau" as const };
}

const INPUT_TGL = "w-full min-w-0 rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-bold tabular-nums text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-900/60 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark]";

function JadwalFitur({ jenis, judul, ikon: Ikon, awal, aktif, saving, onToggle }: { jenis: JenisJadwal; judul: string; ikon: LucideIcon; awal: AturJadwal; aktif: boolean; saving: boolean; onToggle: () => void }) {
  const toast = useToast();
  const [isi, setIsi] = useState(awal);
  const [tersimpan, setTersimpan] = useState(awal);
  const [simpan, setSimpan] = useState(false);
  const berubah = isi.tglBuka !== tersimpan.tglBuka || (isi.tglBuka !== "" && isi.jamBuka !== tersimpan.jamBuka) || isi.mulai !== tersimpan.mulai || isi.selesai !== tersimpan.selesai;
  const urutanSalah = !!isi.mulai && !!isi.selesai && isi.mulai > isi.selesai;
  const bukaTerlambat = !!isi.tglBuka && !!isi.selesai && isi.tglBuka > isi.selesai;
  const valid = !urutanSalah && !bukaTerlambat && (!isi.tglBuka || /^\d{2}:\d{2}$/.test(isi.jamBuka));
  const status = statusJadwal(tersimpan, aktif);

  async function kirim() {
    if (!valid) return;
    setSimpan(true);
    try {
      const res = await fetch("/api/pengaturan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          [`${jenis}Dibuka`]: isi.tglBuka ? new Date(`${isi.tglBuka}T${isi.jamBuka}:00+07:00`).toISOString() : null,
          [`${jenis}Mulai`]: isi.mulai || null,
          [`${jenis}Selesai`]: isi.selesai || null,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(Array.isArray(d?.message) ? d.message[0] : d?.message);
      }
      setTersimpan(isi);
      toast.success(`Jadwal ${judul} disimpan`, isi.tglBuka ? `Menu dibuka ${formatTgl(isi.tglBuka)} pukul ${isi.jamBuka.replace(":", ".")} WIB` : "Menu mengikuti saklar");
    } catch (e) {
      toast.error("Gagal menyimpan", e instanceof Error && e.message ? e.message : "Coba lagi.");
    } finally {
      setSimpan(false);
    }
  }

  const kelasStatus = status.warna === "hijau"
    ? "bg-[#22A06B]/12 text-[#15803D] dark:bg-[#22A06B]/20 dark:text-[#86EFAC]"
    : status.warna === "ungu"
      ? "bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"
      : "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300";

  const label = (t: string) => <span className="mb-1.5 block text-[11.5px] font-bold text-slate-500 dark:text-slate-400">{t}</span>;

  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-[0_4px_18px_-10px_rgba(15,23,42,0.25)] dark:bg-slate-800">
      <div className="flex items-center gap-3">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${aktif ? "text-white" : "bg-slate-100 text-slate-400 dark:bg-slate-700 dark:text-slate-500"}`}
          style={aktif ? { background: GRADIEN } : undefined}><Ikon size={21} /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">Menu {judul}</p>
          <span className={`mt-1 inline-flex max-w-full items-center gap-1 truncate rounded-full px-2 py-0.5 text-[10.5px] font-bold ${kelasStatus}`}>
            <CalendarClock size={11} className="shrink-0" /> {aktif ? status.label : "Nonaktif"}
          </span>
        </div>
        {saving ? <Loader2 size={22} className="animate-spin text-[#2962FF]" /> : <Saklar checked={aktif} onClick={onToggle} />}
      </div>
      <div>
        {label("Menu dibuka")}
        <div className="flex items-center gap-2">
          <input type="date" value={isi.tglBuka} onChange={(e) => setIsi((x) => ({ ...x, tglBuka: e.target.value }))} className={INPUT_TGL} aria-label="Tanggal menu dibuka" />
          <TimeInput24 value={isi.jamBuka} onChange={(v) => setIsi((x) => ({ ...x, jamBuka: v }))}
            className="rounded-xl bg-slate-100 px-2 py-2.5 text-sm font-bold tabular-nums text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-900/60 dark:text-slate-100" />
          <span className="shrink-0 text-[11px] font-bold text-slate-400">WIB</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block min-w-0">
          {label("Pelaksanaan mulai")}
          <input type="date" value={isi.mulai} onChange={(e) => setIsi((x) => ({ ...x, mulai: e.target.value }))} className={INPUT_TGL} />
        </label>
        <label className="block min-w-0">
          {label("Pelaksanaan selesai")}
          <input type="date" value={isi.selesai} min={isi.mulai || undefined} onChange={(e) => setIsi((x) => ({ ...x, selesai: e.target.value }))} className={INPUT_TGL} />
        </label>
      </div>
      {(urutanSalah || bukaTerlambat) && (
        <p className="rounded-2xl bg-[#D97706]/10 px-3.5 py-2.5 text-xs font-semibold text-[#C2410C] dark:text-[#FDBA74]">
          {urutanSalah ? "Tanggal selesai tidak boleh sebelum tanggal mulai." : "Menu harus dibuka sebelum pelaksanaan selesai."}
        </p>
      )}
      <div className="flex gap-2">
        {(isi.tglBuka || isi.mulai || isi.selesai) && (
          <button type="button" data-keep-style onClick={() => setIsi({ tglBuka: "", jamBuka: "07:00", mulai: "", selesai: "" })}
            className="h-11 rounded-xl bg-slate-100 px-4 text-sm font-bold text-slate-600 dark:bg-slate-900/60 dark:text-slate-300">Kosongkan</button>
        )}
        <button type="button" data-keep-style onClick={kirim} disabled={!berubah || !valid || simpan}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-50" style={{ background: GRADIEN, color: "#FFFFFF" }}>
          {simpan ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Simpan Jadwal
        </button>
      </div>
    </div>
  );
}

type TargetAkun = { id: string; nama: string; loginId?: string; mustChangePassword: boolean };

const GRADIEN = "linear-gradient(135deg, #A61B2E 0%, #D7263D 45%, #F0566A 100%)";

function Saklar({ checked, onClick, disabled }: { checked: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={onClick} disabled={disabled} data-keep-style
      className="relative block shrink-0 cursor-pointer rounded-full border-0 p-0 disabled:cursor-not-allowed disabled:opacity-60"
      style={{ width: 52, height: 30, minWidth: 52, minHeight: 30, background: checked ? GRADIEN : "#CBD5E1", transition: "background .2s" }}>
      <span className="absolute block rounded-full"
        style={{ top: 3, left: checked ? 25 : 3, width: 24, height: 24, background: "#FFFFFF", boxShadow: "0 2px 6px rgba(15,23,42,0.3)", transition: "left .2s" }} />
    </button>
  );
}

function JudulBagian({ ikon: Ikon, children }: { ikon: LucideIcon; children: React.ReactNode }) {
  return (
    <h2 className="mb-3 flex items-center gap-2 px-1 text-[15px] font-extrabold text-slate-900 dark:text-white">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
        <Ikon size={14} />
      </span>
      {children}
    </h2>
  );
}

function KartuFitur({ ikon: Ikon, judul, checked, saving, onToggle }: {
  ikon: LucideIcon; judul: string; checked: boolean; saving: boolean; onToggle: () => void;
}) {
  return (
    <div className="flex flex-col gap-4 self-start rounded-3xl bg-white p-5 shadow-[0_4px_18px_-10px_rgba(15,23,42,0.25)] dark:bg-slate-800">
      <div className="flex items-center gap-3">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${checked ? "text-white" : "bg-slate-100 text-slate-400 dark:bg-slate-700 dark:text-slate-500"}`}
          style={checked ? { background: GRADIEN } : undefined}>
          <Ikon size={21} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">{judul}</p>
          <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${checked
            ? "bg-[#22A06B]/12 text-[#15803D] dark:bg-[#22A06B]/20 dark:text-[#86EFAC]"
            : "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${checked ? "bg-[#22A06B]" : "bg-slate-400"}`} />
            {checked ? "Aktif" : "Nonaktif"}
          </span>
        </div>
        {saving ? <Loader2 size={22} className="animate-spin text-[#2962FF]" /> : <Saklar checked={checked} onClick={onToggle} />}
      </div>
    </div>
  );
}

function KartuAkun({ ikon: Ikon, warna, judul, keterangan, onClick }: {
  ikon: LucideIcon; warna: string; judul: string; keterangan: string; onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} data-keep-style
      className="group flex w-full items-center gap-3 rounded-2xl bg-white p-3.5 text-left shadow-[0_4px_18px_-12px_rgba(15,23,42,0.3)] transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99] dark:bg-slate-800">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ background: `${warna}1A`, color: warna }}>
        <Ikon size={19} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-extrabold text-slate-900 dark:text-white">{judul}</span>
        <span className="block truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{keterangan}</span>
      </span>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-50 text-slate-400 transition-all group-hover:translate-x-0.5 group-hover:text-[#D7263D] dark:bg-slate-900/50 dark:group-hover:text-[#F5A3AE]">
        <ChevronRight size={16} />
      </span>
    </button>
  );
}

export function PengaturanClient({ superAdmin = false }: { superAdmin?: boolean }) {
  const toast = useToast();
  const [data, setData] = useState<Pengaturan | null>(null);
  const [dok, setDok] = useState<AturDok | null>(null);
  const [jadwal, setJadwal] = useState<Record<JenisJadwal, AturJadwal> | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<Key | null>(null);

  const [kelasList, setKelasList] = useState<Kelas[]>([]);
  const [kelolaGuru, setKelolaGuru] = useState(false);
  const [kelolaAdmin, setKelolaAdmin] = useState(false);
  const [impor, setImpor] = useState(false);
  const [buatAkun, setBuatAkun] = useState(false);
  const [resetTarget, setResetTarget] = useState<TargetAkun | null>(null);
  const [lihatGuru, setLihatGuru] = useState<TargetAkun | null>(null);

  useEffect(() => {
    fetch("/api/pengaturan", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setData({ magangAktif: !!d?.magangAktif, ukkAktif: !!d?.ukkAktif, absensiHarianXIIAktif: d?.absensiHarianXIIAktif !== false });
        setDok({ bebas: !!d?.dokumentasiBebas, mulai: keJam(d?.dokumentasiMulai ?? 660), selesai: keJam(d?.dokumentasiSelesai ?? 780) });
        setJadwal({ magang: bacaJadwal(d, "magang"), ukk: bacaJadwal(d, "ukk") });
      })
      .catch(() => toast.error("Gagal memuat pengaturan"))
      .finally(() => setLoading(false));
  }, []);

  const muatKelas = useCallback(async () => {
    const res = await fetch("/api/kelas", { cache: "no-store" });
    const list = await res.json().catch(() => []);
    setKelasList(Array.isArray(list) ? list : []);
  }, []);

  useEffect(() => { if (superAdmin) muatKelas(); }, [superAdmin, muatKelas]);

  async function toggle(key: Key) {
    if (!data || saving) return;
    const nextValue = !data[key];
    const prev = data;
    setSaving(key);
    setData({ ...data, [key]: nextValue });
    try {
      const res = await fetch("/api/pengaturan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: nextValue }),
      });
      if (!res.ok) throw new Error();
      const label = LABEL_FITUR[key];
      toast.success(nextValue ? `${label} diaktifkan` : `${label} dinonaktifkan`,
        key === "absensiHarianXIIAktif"
          ? (nextValue ? "Siswa kelas XII kembali absen di Absensi Harian." : "Siswa kelas XII absen lewat Absensi PKL.")
          : (nextValue ? "Siswa kelas XII sekarang bisa mengakses." : "Siswa kelas XII tidak lagi bisa mengakses."));
    } catch {
      setData(prev);
      toast.error("Gagal menyimpan pengaturan", "Coba lagi.");
    } finally {
      setSaving(null);
    }
  }

  const jumlahAktif = data ? Number(data.magangAktif) + Number(data.ukkAktif) + Number(data.absensiHarianXIIAktif) : 0;

  return (
    <div>
      <DataSiswaHeader eyebrow="Admin" title="Pengaturan Sistem" />

      <div className="mt-0 space-y-5 lg:mt-5">
        <div className="relative hidden overflow-hidden rounded-3xl p-6 text-white shadow-[0_16px_36px_-18px_rgba(215,38,61,0.8)] lg:block" style={{ background: GRADIEN }}>
          <span className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
          <span className="pointer-events-none absolute -bottom-16 right-32 h-32 w-32 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }} />
          <div className="relative flex items-center gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: "rgba(255,255,255,0.16)" }}>
              <Settings size={22} />
            </span>
            <h1 className="min-w-0 flex-1 text-lg font-extrabold lg:text-xl">Pengaturan Sistem</h1>
            {data && (
              <span className="hidden shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold sm:inline-flex" style={{ background: "rgba(255,255,255,0.16)" }}>
                <ToggleRight size={14} /> {jumlahAktif}/3 fitur aktif
              </span>
            )}
          </div>
        </div>

        <div className={`grid grid-cols-1 items-start gap-5 ${superAdmin ? "lg:grid-cols-[minmax(0,1fr)_22rem]" : ""}`}>
          <section>
            <JudulBagian ikon={ToggleRight}>Akses Fitur Kelas XII</JudulBagian>
            {loading || !data ? (
              <div className="flex items-center justify-center gap-2 rounded-3xl bg-white py-14 text-sm font-semibold text-slate-400 dark:bg-slate-800">
                <Loader2 size={16} className="animate-spin" /> Memuat…
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {jadwal && <JadwalFitur jenis="magang" judul="PKL" ikon={Briefcase} awal={jadwal.magang} aktif={data.magangAktif} saving={saving === "magangAktif"} onToggle={() => toggle("magangAktif")} />}
                  {jadwal && <JadwalFitur jenis="ukk" judul="UKK" ikon={FileText} awal={jadwal.ukk} aktif={data.ukkAktif} saving={saving === "ukkAktif"} onToggle={() => toggle("ukkAktif")} />}
                  <KartuFitur ikon={ClipboardCheck} judul="Absensi Harian Kelas XII"
                    checked={data.absensiHarianXIIAktif} saving={saving === "absensiHarianXIIAktif"} onToggle={() => toggle("absensiHarianXIIAktif")} />
                  {dok && <WaktuDokumentasi awal={dok} />}
                </div>
              </div>
            )}
          </section>

          {superAdmin && (
            <section>
              <JudulBagian ikon={UsersRound}>Akun & Pengguna</JudulBagian>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                <KartuAkun ikon={GraduationCap} warna="#0EA5E9" judul="Kelola Guru" keterangan="Akun, mapel, dan wali kelas" onClick={() => setKelolaGuru(true)} />
                <KartuAkun ikon={ShieldCheck} warna="#2962FF" judul="Kelola Admin" keterangan="Daftar dan password admin" onClick={() => setKelolaAdmin(true)} />
                <KartuAkun ikon={FileSpreadsheet} warna="#16A34A" judul="Impor Siswa Massal" keterangan="Tambah banyak siswa dari Excel" onClick={() => setImpor(true)} />
                <KartuAkun ikon={UserPlus} warna="#D97706" judul="Buat Akun" keterangan="Admin, guru, atau siswa baru" onClick={() => setBuatAkun(true)} />
              </div>
            </section>
          )}
        </div>
      </div>

      {superAdmin && (
        <>
          <KelolaGuruModal open={kelolaGuru} kelasList={kelasList} onClose={() => setKelolaGuru(false)}
            onResetPassword={setResetTarget} onLihatPassword={setLihatGuru} onChanged={muatKelas} />
          <KelolaAdminModal open={kelolaAdmin} onClose={() => setKelolaAdmin(false)} onResetPassword={setResetTarget} />
          <ImportSiswaModal open={impor} onClose={() => setImpor(false)} onImported={muatKelas} />
          <CreateAccountModal open={buatAkun} kelasList={kelasList.map((k) => ({ id: k.id, nama: k.nama }))}
            onClose={() => setBuatAkun(false)} onCreated={muatKelas} />
        </>
      )}

      {lihatGuru && (
        <PasswordSiswaModal jenis="guru" userId={lihatGuru.id} nama={lihatGuru.nama}
          onClose={() => setLihatGuru(null)}
          onReset={() => { setResetTarget(lihatGuru); setLihatGuru(null); }} />
      )}

      {resetTarget && (
        <ResetPasswordModal userId={resetTarget.id} userName={resetTarget.nama} loginId={resetTarget.loginId}
          mustChangePassword={resetTarget.mustChangePassword}
          onClose={() => setResetTarget(null)} onSuccess={muatKelas} />
      )}
    </div>
  );
}
