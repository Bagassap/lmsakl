"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, Camera, CheckCircle2, Loader2, Clock, RefreshCw, FileSignature, MessageSquareText, LogIn, LogOut, Briefcase, AlertCircle, X, ChevronLeft, ChevronRight, ExternalLink, ClipboardCheck, NotebookPen, CalendarDays, CalendarOff, type LucideIcon } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { SignaturePad } from "@/components/absensi-harian/SignaturePad";
import { RiwayatAbsenSheet } from "@/components/absensi-harian/RiwayatAbsenSheet";
import { STATUS_CFG, PULANG_CFG, BRAND_GRADIENT, formatTgl, resolveMediaSrc, todayJakarta, parseLokasi } from "@/components/absensi-harian/shared";
import type { StatusAbsensi } from "@/components/absensi-magang/types";
import { compressImage, readAsDataUrl, describePhotoError } from "@/lib/compressImage";
import { AppEmpty } from "@/components/app/AppUI";
import { useIsAppMode } from "@/lib/pwaInstall";
import { DokumentasiProjectSiswa, type StatusDokumentasiSaya } from "@/components/absensi-magang/DokumentasiProject";
import { AbsenSusulanPkl } from "@/components/absensi-magang/AbsenSusulanPkl";

type StatusSaya = {
  hasPenempatan: boolean;
  tempatMagang?: { id: string; namaTempat: string; alamat: string } | null;
  sudahAbsen: boolean;
  sudahPulang: boolean;
  libur?: boolean;
  status: StatusAbsensi | null;
  jadwal?: JadwalSaya;
  tanggal?: string;
  record?: {
    waktuAbsen?: string | null;
    lokasi?: string | null;
    foto?: string | null;
    ttd?: string | null;
    catatan?: string | null;
    waktuPulang?: string | null;
    lokasiPulang?: string | null;
    fotoPulang?: string | null;
    ttdPulang?: string | null;
    catatanPulang?: string | null;
  } | null;
};

type PilihanShift = { id: string; nama: string; labelHadir: string; labelPulang: string; hadirMulai: number; hadirSelesai: number; buka: boolean };

type JadwalSaya = {
  mode: "NORMAL" | "KHUSUS" | "BEBAS";
  sumber?: "NORMAL" | "KHUSUS" | "BEBAS" | "POLA" | "PILIHAN";
  libur?: boolean;
  namaShift?: string | null;
  hadirMulai: number;
  hadirSelesai: number;
  pulangMulai: number;
  pulangSelesai: number;
  lintasHari: boolean;
  catatan: string | null;
  labelHadir: string;
  labelPulang: string;
  bolehPilihShift?: boolean;
  pilihanShift?: PilihanShift[];
  polaMinggu?: { tanggal: string; hari: string; label: string; hariIni: boolean }[] | null;
};

function menitJakarta() {
  const [h, m] = new Date().toLocaleTimeString("en-GB", { hourCycle: "h23", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).split(":").map(Number);
  return h * 60 + m;
}

function jendelaBuka(j: JadwalSaya | undefined, tipe: "HADIR" | "PULANG", menit: number, shift?: PilihanShift | null) {
  if (tipe === "HADIR" && shift) return menit >= shift.hadirMulai && menit < shift.hadirSelesai;
  if (!j) return true;
  if (j.libur) return false;
  if (j.mode === "BEBAS") return true;
  if (tipe === "HADIR") return menit >= j.hadirMulai && menit < j.hadirSelesai;
  return menit >= j.pulangMulai && menit < j.pulangSelesai;
}

function KartuJadwalSaya({ jadwal, menit, dipilih, onPilih, bisaPilih }: {
  jadwal: JadwalSaya; menit: number; dipilih?: PilihanShift | null; onPilih?: (s: PilihanShift | null) => void; bisaPilih?: boolean;
}) {
  const judul = jadwal.sumber === "POLA" ? "Jadwal Pola Shift" : jadwal.sumber === "PILIHAN" ? "Shift Pilihan Hari Ini" : jadwal.mode === "KHUSUS" ? "Jadwal Shift Khusus" : jadwal.mode === "BEBAS" ? "Jam Absen Bebas" : "Jadwal Absen PKL";
  const chip = jadwal.libur ? "Libur" : jadwal.namaShift ? jadwal.namaShift : jadwal.mode === "KHUSUS" ? "Shift" : jadwal.mode === "BEBAS" ? "Bebas" : null;
  const baris = [
    { label: "Datang", nilai: dipilih ? `${dipilih.labelHadir} WIB` : jadwal.labelHadir, buka: jendelaBuka(jadwal, "HADIR", menit, dipilih), ikon: LogIn },
    { label: "Pulang", nilai: dipilih ? `${dipilih.labelPulang} WIB` : jadwal.labelPulang, buka: dipilih ? false : jendelaBuka(jadwal, "PULANG", menit), ikon: LogOut },
  ];
  const pilihan = bisaPilih ? jadwal.pilihanShift ?? [] : [];
  return (
    <div className="rounded-3xl bg-white p-4 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B] lg:p-5">
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-700/60">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Clock size={16} /></span>
        <p className="min-w-0 flex-1 truncate text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">{judul}</p>
        {(dipilih?.nama ?? chip) && (
          <span className="shrink-0 rounded-md bg-[#2962FF]/10 px-1.5 py-0.5 text-[10.5px] font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">{dipilih?.nama ?? chip}</span>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {baris.map((b) => (
          <div key={b.label} className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-900/60">
            <p className="flex items-center gap-1 text-[10.5px] font-semibold text-slate-500 dark:text-slate-400"><b.ikon size={11} />{b.label}</p>
            <p className="mt-0.5 text-[13px] font-extrabold tabular-nums text-slate-900 dark:text-white">{b.nilai}</p>
            <span className={`mt-1.5 inline-flex rounded-md px-1.5 py-0.5 text-[10px] font-bold ${b.buka
              ? "bg-[#22A06B]/12 text-[#15803D] dark:bg-[#22A06B]/20 dark:text-[#86EFAC]"
              : "bg-slate-200/70 text-slate-500 dark:bg-slate-700 dark:text-slate-300"}`}>{b.buka ? "Sedang dibuka" : "Di luar jam"}</span>
          </div>
        ))}
      </div>

      {jadwal.polaMinggu && (
        <div className="mt-3 grid grid-cols-7 gap-1">
          {jadwal.polaMinggu.map((h) => (
            <div key={h.tanggal} className={`rounded-xl px-0.5 py-1.5 text-center ${h.hariIni ? "bg-[#2962FF] text-white" : "bg-slate-50 text-slate-600 dark:bg-slate-900/60 dark:text-slate-300"}`}>
              <p className="text-[9.5px] font-bold opacity-80">{h.hari.slice(0, 3)}</p>
              <p className="truncate text-[10px] font-extrabold">{h.label}</p>
            </div>
          ))}
        </div>
      )}

      {pilihan.length > 0 && onPilih && (
        <div className="mt-3 space-y-1.5">
          <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Pilih shift yang Anda jalani hari ini</p>
          <div className="grid grid-cols-2 gap-1.5">
            {pilihan.map((p) => {
              const aktif = dipilih?.id === p.id;
              return (
                <button key={p.id} type="button" data-keep-style onClick={() => onPilih(aktif ? null : p)}
                  className={`rounded-xl p-2.5 text-left transition-all ${aktif ? "bg-[#2962FF]/10 ring-2 ring-[#2962FF] dark:bg-[#2962FF]/25" : "bg-slate-50 dark:bg-slate-900/60"}`}>
                  <p className="flex items-center gap-1 text-[12px] font-extrabold text-slate-900 dark:text-white">
                    {aktif && <CheckCircle2 size={12} className="text-[#A61B2E] dark:text-[#F5A3AE]" />}{p.nama}
                  </p>
                  <p className="text-[10.5px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">Datang {p.labelHadir}</p>
                  {p.buka && <span className="mt-1 inline-flex rounded-md bg-[#22A06B]/12 px-1.5 py-0.5 text-[9.5px] font-bold text-[#15803D] dark:bg-[#22A06B]/20 dark:text-[#86EFAC]">Sedang dibuka</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {jadwal.catatan && <p className="mt-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">{jadwal.catatan}</p>}
      {jadwal.mode === "NORMAL" && !jadwal.libur && jadwal.sumber !== "POLA" && !pilihan.length && (
        <p className="mt-2.5 text-[11px] font-medium leading-relaxed text-slate-500 dark:text-slate-400">Jika instansi menerapkan shift, minta guru pembimbing mengatur jadwal shift Anda.</p>
      )}
    </div>
  );
}

const GRADIEN_PKL = "linear-gradient(140deg, #A61B2E 0%, #D7263D 50%, #F0566A 100%)";

function labelFoto(s: string) {
  return s === "LIBUR" ? "Foto Bukti Libur" : s === "IZIN" || s === "SAKIT" ? "Foto Surat Izin/Sakit" : "Foto Selfie";
}

function BagianPkl({ ikon: Ikon, judul, aksi, className = "", children }: { ikon: LucideIcon; judul: string; aksi?: React.ReactNode; className?: string; children: React.ReactNode }) {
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

function TileHero({ ikon: Ikon, label, nilai, aktif, onClick }: { ikon: LucideIcon; label: string; nilai: string; aktif: boolean; onClick?: () => void }) {
  const isi = (
    <>
      <span className="flex items-center gap-1 text-[10.5px] font-semibold" style={{ color: "rgba(255,255,255,0.75)" }}><Ikon size={11} />{label}</span>
      <span className="mt-1 flex items-center gap-1 truncate text-[13px] font-extrabold tabular-nums" style={{ color: "#FFFFFF" }}>
        {aktif && <CheckCircle2 size={12} style={{ color: "#86EFAC" }} />}{nilai}
      </span>
    </>
  );
  const kelas = "flex min-w-0 flex-col items-start rounded-2xl px-3 py-2.5 text-left";
  const gaya = { background: aktif ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.1)" };
  return onClick
    ? <button type="button" data-keep-style onClick={onClick} className={`${kelas} active:scale-[0.97]`} style={gaya}>{isi}</button>
    : <div className={kelas} style={gaya}>{isi}</div>;
}

function HeroSiswaPkl({ app, tanggal, tempat, jadwal, datang, pulang, dokumentasi, onDatang, onPulang, onDokumentasi }: {
  app?: boolean;
  tanggal: string;
  tempat: { namaTempat: string; alamat: string } | null;
  jadwal?: JadwalSaya;
  datang: { label: string; waktu: string | null } | null;
  pulang: string | null;
  dokumentasi: StatusDokumentasiSaya | null;
  onDatang?: () => void;
  onPulang?: () => void;
  onDokumentasi?: () => void;
}) {
  const shift = jadwal?.libur ? "Libur" : jadwal?.namaShift ?? (jadwal?.mode === "BEBAS" ? "Jam bebas" : null);
  const nilaiDok = dokumentasi?.terkirim ? dokumentasi.terkirim : dokumentasi?.libur ? dokumentasi.label : dokumentasi?.buka ? "Dibuka" : "Belum";
  return (
    <div className={`relative overflow-hidden text-white shadow-[0_18px_40px_-24px_rgba(166,27,46,0.9)] ${app ? "rounded-[28px] p-5" : "rounded-3xl p-6"}`} style={{ background: GRADIEN_PKL }}>
      <span className="pointer-events-none absolute -right-14 -top-20 h-56 w-56 rounded-full" style={{ background: "rgba(255,255,255,0.07)" }} />
      <span className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full" style={{ background: "rgba(255,255,255,0.05)" }} />
      <div className={`relative ${app ? "space-y-4" : "flex items-center gap-6"}`}>
        <div className="min-w-0 flex-1 space-y-2.5">
          {!app && <h1 className="text-xl font-extrabold tracking-tight" style={{ color: "#FFFFFF" }}>Absensi PKL</h1>}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
              <CalendarDays size={12} />{formatTgl(tanggal)}
            </span>
            {shift && (
              <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>
                <Clock size={12} />{shift}
              </span>
            )}
          </div>
          {tempat && (
            <p className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: "rgba(255,255,255,0.88)" }}>
              <Briefcase size={13} className="shrink-0" /><span className="truncate">{tempat.namaTempat}</span>
            </p>
          )}
        </div>
        <div className={`grid grid-cols-3 gap-2 ${app ? "" : "w-[26rem] shrink-0"}`}>
          <TileHero ikon={LogIn} label="Datang" nilai={datang ? datang.waktu ?? datang.label : "Belum"} aktif={!!datang} onClick={onDatang} />
          <TileHero ikon={LogOut} label="Pulang" nilai={pulang ?? "Belum"} aktif={!!pulang} onClick={onPulang} />
          <TileHero ikon={NotebookPen} label="Dokumentasi" nilai={nilaiDok} aktif={!!dokumentasi?.terkirim} onClick={onDokumentasi} />
        </div>
      </div>
    </div>
  );
}

function KartuAksiAbsen({ ikon: Ikon, judul, done, doneLabel, waktu, jam, buka, onAbsen, onLihat }: {
  ikon: LucideIcon; judul: string; done: boolean; doneLabel: string; waktu?: string | null; jam?: string; buka: boolean; onAbsen?: () => void; onLihat?: () => void;
}) {
  return (
    <div className="flex items-center gap-3.5 rounded-3xl bg-white p-3.5 shadow-[0_6px_18px_-12px_rgba(166,27,46,0.45)] dark:bg-[#1E293B]">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${done ? "text-white" : "bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"}`} style={done ? { background: GRADIEN_PKL } : undefined}>
        {done ? <CheckCircle2 size={20} /> : <Ikon size={20} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-extrabold text-slate-900 dark:text-white">{judul}</p>
        {done ? (
          <p className="mt-0.5 flex items-center gap-1 text-[11.5px] font-bold text-[#A61B2E] dark:text-[#F5A3AE]"><Clock size={11} />{waktu ?? "—"} · {doneLabel}</p>
        ) : (
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${buka ? "bg-[#22A06B]" : "bg-slate-300 dark:bg-slate-600"}`} />
            {jam ?? "—"}
          </p>
        )}
      </div>
      {onLihat ? (
        <button type="button" data-keep-style onClick={onLihat}
          className="shrink-0 rounded-xl bg-[#2962FF]/10 px-4 py-2 text-xs font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#BFDBFE]">Lihat</button>
      ) : onAbsen ? (
        <button type="button" data-keep-style onClick={onAbsen}
          className="shrink-0 rounded-xl px-4 py-2 text-xs font-bold text-white active:scale-95" style={{ background: GRADIEN_PKL }}>Absen</button>
      ) : null}
    </div>
  );
}

type Tab = "DATANG" | "PULANG";

const INSECURE_CONTEXT_MSG = "Akses GPS memerlukan koneksi aman. Silakan buka melalui https://lmsakl.smklimpung.id, jangan menggunakan alamat IP langsung.";

export default function SiswaMagangAbsensiPage() {
  const router = useRouter();
  const appMode = useIsAppMode();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const today = todayJakarta();

  const [data, setData] = useState<StatusSaya | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<Tab>("DATANG");
  const [wizardTab, setWizardTab] = useState<Tab | null>(null);
  const [detailTab, setDetailTab] = useState<Tab | null>(null);

  const [lokasi, setLokasi] = useState<string | null>(null);
  const [lokasiLoading, setLokasiLoading] = useState(false);
  const [lokasiError, setLokasiError] = useState<string | null>(null);
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [compressingFoto, setCompressingFoto] = useState(false);
  const [ttd, setTtd] = useState<string | null>(null);
  const [catatan, setCatatan] = useState("");
  const [statusPilihan, setStatusPilihan] = useState<"HADIR" | "IZIN" | "SAKIT" | "LIBUR">("HADIR");
  const [shiftDipilih, setShiftDipilih] = useState<PilihanShift | null>(null);
  const [dokStatus, setDokStatus] = useState<StatusDokumentasiSaya | null>(null);
  const [tabApp, setTabApp] = useState<"PRESENSI" | "DOKUMENTASI" | "TEMPAT">("PRESENSI");

  const loadStatus = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/magang/absensi/saya?tanggal=${today}`);
      const d: StatusSaya = await res.json();
      setData(d);
    } catch {
      if (!silent) toast.error("Gagal memuat status absensi PKL", "");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [today]);

  useEffect(() => { loadStatus(); }, [loadStatus]);

  const [menit, setMenit] = useState(menitJakarta);
  useEffect(() => {
    const t = setInterval(() => setMenit(menitJakarta()), 30_000);
    return () => clearInterval(t);
  }, []);

  const hasPenempatan = data?.hasPenempatan ?? false;
  const needsActionDatang = hasPenempatan && !data?.sudahAbsen;
  const statusHari = data?.status ?? null;
  const pulangTertutup = hasPenempatan && !data?.sudahPulang && statusHari !== "HADIR";
  const pesanPulang = statusHari === "LIBUR" ? "Hari ini Anda tercatat libur, tidak ada absen pulang."
    : statusHari === "IZIN" ? "Hari ini Anda tercatat izin, tidak ada absen pulang."
      : statusHari === "SAKIT" ? "Hari ini Anda tercatat sakit, tidak ada absen pulang."
        : statusHari === "ALPA" ? "Hari ini Anda tercatat alpa, tidak ada absen pulang."
          : "Absen datang (Hadir) dulu sebelum absen pulang.";
  const labelPulangTutup = statusHari === "LIBUR" ? "Libur" : statusHari === "IZIN" ? "Izin" : statusHari === "SAKIT" ? "Sakit" : statusHari === "ALPA" ? "Alpa" : "Absen datang dulu";
  const needsActionPulang = hasPenempatan && !data?.sudahPulang && !pulangTertutup;
  const needsAction = activeTab === "DATANG" ? needsActionDatang : needsActionPulang;
  const activeTipe = activeTab === "PULANG" ? "PULANG" : statusPilihan;

  useEffect(() => {
    setLokasi(null);
    setLokasiError(null);
    setFotoFile(null);
    setFotoPreview(null);
    setTtd(null);
    setCatatan("");
    setStatusPilihan("HADIR");
  }, [activeTab]);

  const requestLokasi = useCallback(() => {
    setLokasi(null);
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setLokasiError(INSECURE_CONTEXT_MSG);
      return;
    }
    if (!navigator.geolocation) {
      setLokasiError("Perangkat/browser ini tidak mendukung deteksi lokasi GPS.");
      return;
    }
    setLokasiError(null);
    setLokasiLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLokasi(`${pos.coords.latitude}, ${pos.coords.longitude}`);
        setLokasiError(null);
        setLokasiLoading(false);
      },
      (err) => {
        setLokasiLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLokasiError("Izin lokasi ditolak. Aktifkan izin GPS untuk situs ini di pengaturan browser, lalu coba lagi.");
        } else if (err.code === err.TIMEOUT) {
          setLokasiError("Deteksi lokasi timeout. Pastikan GPS aktif dan sinyal memadai, lalu coba lagi.");
        } else {
          setLokasiError("Lokasi tidak dapat dideteksi. Coba lagi.");
        }
      },
      { timeout: 8000 },
    );
  }, []);

  useEffect(() => {
    if (!needsAction) return;
    requestLokasi();
  }, [needsAction, requestLokasi]);

  async function handleFotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCompressingFoto(true);
    try {
      const compressed = await compressImage(file);
      const preview = await readAsDataUrl(compressed);
      setFotoFile(compressed);
      setFotoPreview(preview);
    } catch {
      const { title, detail } = describePhotoError();
      toast.error(title, detail);
      setFotoFile(null);
      setFotoPreview(null);
    } finally {
      setCompressingFoto(false);
    }
  }

  async function handleSubmit() {
    if (!needsAction) return;
    const tipe = activeTipe;
    const shiftKirim = tipe === "HADIR" ? shiftDipilih : null;
    if (tipe === "HADIR" && data?.jadwal?.libur && !shiftKirim) {
      toast.error("Hari ini jadwal Anda libur", data.jadwal.pilihanShift?.length ? "Jika tetap masuk, pilih shift yang Anda jalani di kartu jadwal." : "Hubungi guru pembimbing jika Anda tetap masuk.");
      return;
    }
    if ((tipe === "HADIR" || tipe === "PULANG") && !jendelaBuka(data?.jadwal, tipe, menitJakarta(), shiftKirim)) {
      toast.error(tipe === "HADIR" ? "Di luar jam absen datang" : "Di luar jam absen pulang",
        `Absen ${tipe === "HADIR" ? "datang" : "pulang"} hanya bisa pukul ${tipe === "HADIR" ? (shiftKirim ? `${shiftKirim.labelHadir} WIB` : data?.jadwal?.labelHadir) : data?.jadwal?.labelPulang}.`);
      return;
    }
    if (!lokasi && tipe !== "LIBUR") { toast.error("Lokasi (GPS) wajib diisi", ""); return; }
    if (!catatan.trim()) { toast.error("Keterangan wajib diisi", ""); return; }
    if (!fotoFile) { toast.error("Foto wajib diisi", ""); return; }
    if (!ttd) { toast.error("Tanda tangan wajib diisi", ""); return; }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.set("tipe", tipe);
      formData.set("waktuAbsen", new Date().toLocaleTimeString("id-ID", { hourCycle: "h23", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }));
      if (lokasi) formData.set("lokasi", lokasi);
      formData.set("catatan", catatan.trim());
      if (ttd) formData.set("ttd", ttd);
      if (fotoFile) formData.set("foto", fotoFile);
      if (shiftKirim) formData.set("shiftId", shiftKirim.id);

      const res = await fetch("/api/magang/absensi/saya", { method: "POST", body: formData });
      if (res.ok) {
        const successMsg =
          tipe === "HADIR" ? "Absen datang PKL berhasil dicatat!" :
          tipe === "PULANG" ? "Absen pulang PKL berhasil dicatat!" :
          tipe === "IZIN" ? "Izin berhasil dicatat!" :
          tipe === "LIBUR" ? "Libur berhasil dicatat! Hari ini tidak ada absen pulang dan dokumentasi." : "Sakit berhasil dicatat!";
        toast.success(successMsg, "");
        loadStatus();
      } else {
        const d = await res.json().catch(() => null);
        toast.error(d?.message ?? "Gagal mencatat absensi", "");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const status = (data?.status ?? "HADIR") as StatusAbsensi;
  const cfg = STATUS_CFG[status];

  const TABS: { key: Tab; label: string; icon: typeof LogIn }[] = [
    { key: "DATANG", label: "Absen Datang", icon: LogIn },
    { key: "PULANG", label: "Absen Pulang", icon: LogOut },
  ];

  function openWizard(tab: Tab) {
    setActiveTab(tab);
    setWizardTab(tab);
  }

  return (
    <div className="space-y-5">
      {hasPenempatan && <AbsenSusulanPkl onSelesai={() => loadStatus(true)} />}

      {loading ? (
        <>
          <div className="hidden items-center justify-center rounded-2xl border border-slate-100 bg-white py-20 dark:border-slate-700 dark:bg-slate-800 lg:flex">
            <Loader2 size={24} className="animate-spin text-[#D7263D]" />
          </div>
          <div className="-m-4 bg-[#FFFFFF] p-4 dark:bg-[#1E293B] lg:hidden">
            <div className="flex items-center justify-center rounded-3xl bg-white py-20 shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:bg-[#1E293B]">
              <Loader2 size={24} className="animate-spin text-[#D7263D]" />
            </div>
          </div>
        </>
      ) : !hasPenempatan ? (
        <>
          <div className="hidden flex-col items-center rounded-2xl border border-slate-100 bg-white px-6 py-14 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800 lg:flex">
            <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-[#F6FEE8] dark:bg-slate-700">
              <AlertCircle size={26} className="text-[#A61B2E] dark:text-[#F5A3AE]" />
            </div>
            <h2 className="mt-4 text-lg font-extrabold text-slate-800 dark:text-white">Belum Ada Penempatan PKL</h2>
            <p className="mt-1.5 max-w-sm text-sm text-slate-400 dark:text-slate-500">
              Anda belum memiliki penempatan PKL yang aktif. Hubungi admin untuk ditempatkan di tempat PKL terlebih dahulu.
            </p>
          </div>
          {appMode && (
            <div className="space-y-5 lg:hidden">
              <div>
                <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">PKL</p>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Absensi PKL</h1>
              </div>
              <AppEmpty icon={AlertCircle} title="Belum Ada Penempatan PKL" desc="Anda belum memiliki penempatan PKL yang aktif. Hubungi admin untuk ditempatkan di tempat PKL terlebih dahulu." />
            </div>
          )}
          <div className={appMode ? "hidden" : "contents"}>
          <div className="relative isolate -m-4 overflow-hidden lg:hidden" style={{ background: BRAND_GRADIENT }}>
            <div data-pkl-header className="relative flex items-center px-4 pb-3 pt-4">
              <button type="button" onClick={() => router.push("/siswa/dashboard")}
                className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
                <ChevronLeft size={18} />
              </button>
              <h1 className="absolute inset-x-0 text-center text-base font-bold text-white">Absensi PKL</h1>
            </div>
            <div className="rounded-t-[28px] bg-[#FFFFFF] p-4 dark:bg-[#1E293B]">
              <div className="flex flex-col items-center rounded-3xl bg-white px-6 py-14 text-center shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:bg-[#1E293B]">
                <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-[#F6FEE8] dark:bg-slate-700">
                  <AlertCircle size={26} className="text-[#A61B2E] dark:text-[#F5A3AE]" />
                </div>
                <h2 className="mt-4 text-lg font-extrabold text-slate-800 dark:text-white">Belum Ada Penempatan PKL</h2>
                <p className="mt-1.5 max-w-sm text-sm text-slate-400 dark:text-slate-500">
                  Anda belum memiliki penempatan PKL yang aktif. Hubungi admin untuk ditempatkan di tempat PKL terlebih dahulu.
                </p>
              </div>
            </div>
          </div>
          </div>
        </>
      ) : (
        <>
          <div className="hidden space-y-5 lg:block">
            <div className="grid grid-cols-12 items-stretch gap-5">
              <BagianPkl className="col-span-12 xl:col-span-7" ikon={ClipboardCheck} judul="Presensi Hari Ini"
                aksi={<div className="flex shrink-0 items-center gap-1.5">
                  <span className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600 dark:bg-slate-900/60 dark:text-slate-300"><CalendarDays size={12} />{formatTgl(today)}</span>
                  {data?.tempatMagang && <span className="flex max-w-[14rem] items-center gap-1.5 rounded-full bg-[#2962FF]/10 px-3 py-1 text-[11px] font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#BFDBFE]"><Briefcase size={12} className="shrink-0" /><span className="truncate">{data.tempatMagang.namaTempat}</span></span>}
                </div>}>
                <div className="mb-4 flex gap-1.5 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-900/60">
                  {TABS.map((t) => {
                    const active = activeTab === t.key;
                    const Icon = t.icon;
                    return (
                      <button key={t.key} type="button" onClick={() => setActiveTab(t.key)}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all"
                        style={active
                          ? { background: GRADIEN_PKL, color: "#fff" }
                          : { background: "transparent", color: "#94a3b8" }}>
                        <Icon size={15} /> {t.label}
                      </button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait">
                  {activeTab === "DATANG" ? (
                    data?.sudahAbsen ? (
                      <motion.div key="datang-sudah" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                        className="overflow-hidden rounded-2xl shadow-lg" style={{ background: GRADIEN_PKL }}>
                        <RingkasanAbsen
                          title={`${cfg.label} Tercatat`}
                          desc={<>Anda tercatat <b>{cfg.label}</b> PKL hari ini</>}
                          waktu={data?.record?.waktuAbsen}
                          foto={data?.record?.foto}
                          fotoLabel={labelFoto(status)}
                          ttd={data?.record?.ttd}
                          lokasi={data?.record?.lokasi}
                          catatan={data?.record?.catatan}
                          onReload={() => loadStatus()}
                        />
                      </motion.div>
                    ) : (
                      <motion.div key="datang-form" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                        <FormAbsen
                          activeTipe={activeTipe}
                          statusPilihan={statusPilihan} setStatusPilihan={setStatusPilihan}
                          showStatusPicker
                          lokasi={lokasi} lokasiLoading={lokasiLoading} lokasiError={lokasiError} onRetryLokasi={requestLokasi}
                          fotoPreview={fotoPreview} fileInputRef={fileInputRef}
                          onFotoChange={handleFotoChange} compressingFoto={compressingFoto}
                          onFotoClear={() => { setFotoFile(null); setFotoPreview(null); }}
                          catatan={catatan} setCatatan={setCatatan}
                          ttd={ttd} setTtd={setTtd}
                          submitting={submitting} onSubmit={handleSubmit}
                        />
                      </motion.div>
                    )
                  ) : pulangTertutup ? (
                    <motion.div key="pulang-libur" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                      className="flex items-center gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-900/40">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><CalendarOff size={18} /></span>
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{pesanPulang}</p>
                    </motion.div>
                  ) : (
                    data?.sudahPulang ? (
                      <motion.div key="pulang-sudah" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                        className="overflow-hidden rounded-2xl shadow-lg" style={{ background: GRADIEN_PKL }}>
                        <RingkasanAbsen
                          title="Kepulangan Tercatat"
                          desc={<>Anda tercatat <b>Pulang</b> PKL hari ini</>}
                          waktu={data?.record?.waktuPulang}
                          foto={data?.record?.fotoPulang}
                          ttd={data?.record?.ttdPulang}
                          lokasi={data?.record?.lokasiPulang}
                          catatan={data?.record?.catatanPulang}
                          onReload={() => loadStatus()}
                        />
                      </motion.div>
                    ) : (
                      <motion.div key="pulang-form" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                        <FormAbsen
                          activeTipe="PULANG"
                          statusPilihan={statusPilihan} setStatusPilihan={setStatusPilihan}
                          showStatusPicker={false}
                          lokasi={lokasi} lokasiLoading={lokasiLoading} lokasiError={lokasiError} onRetryLokasi={requestLokasi}
                          fotoPreview={fotoPreview} fileInputRef={fileInputRef}
                          onFotoChange={handleFotoChange} compressingFoto={compressingFoto}
                          onFotoClear={() => { setFotoFile(null); setFotoPreview(null); }}
                          catatan={catatan} setCatatan={setCatatan}
                          ttd={ttd} setTtd={setTtd}
                          submitting={submitting} onSubmit={handleSubmit}
                        />
                      </motion.div>
                    )
                  )}
                </AnimatePresence>
              </BagianPkl>
              <div className="col-span-12 xl:relative xl:col-span-5 xl:min-h-[44rem]">
                <div className="flex flex-col gap-5 xl:absolute xl:inset-0">
                  {data?.jadwal && <div className="shrink-0"><KartuJadwalSaya jadwal={data.jadwal} menit={menit} dipilih={shiftDipilih} onPilih={setShiftDipilih} bisaPilih={!data.sudahAbsen} /></div>}
                  {!appMode && <div className="min-h-0 flex-1"><DokumentasiProjectSiswa key={data?.status ?? "-"} onStatus={setDokStatus} penuh /></div>}
                </div>
              </div>
            </div>
          </div>

          {appMode && (
            <div className="space-y-5 lg:hidden">
              <div data-pkl-header>
                <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">PKL</p>
                <h1 className="text-[22px] font-extrabold tracking-tight text-slate-900 dark:text-white">Absensi PKL</h1>
              </div>

              <HeroSiswaPkl
                app
                tanggal={today}
                tempat={data?.tempatMagang ?? null}
                jadwal={data?.jadwal}
                datang={data?.sudahAbsen ? { label: cfg.label, waktu: data?.record?.waktuAbsen ?? null } : null}
                pulang={data?.sudahPulang ? data?.record?.waktuPulang ?? "—" : null}
                dokumentasi={dokStatus}
                onDatang={() => (data?.sudahAbsen ? setDetailTab("DATANG") : needsActionDatang && openWizard("DATANG"))}
                onPulang={() => (data?.sudahPulang ? setDetailTab("PULANG") : needsActionPulang && openWizard("PULANG"))}
                onDokumentasi={() => setTabApp("DOKUMENTASI")}
              />

              <div className="flex gap-1 rounded-2xl bg-white p-1 shadow-[0_6px_18px_-12px_rgba(166,27,46,0.45)] dark:bg-[#1E293B]">
                {([["PRESENSI", "Presensi", ClipboardCheck], ["DOKUMENTASI", "Dokumentasi", NotebookPen], ["TEMPAT", "Tempat PKL", Briefcase]] as const).map(([k, l, Ikon]) => (
                  <button key={k} type="button" data-keep-style onClick={() => setTabApp(k)}
                    className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-[12px] font-bold transition-colors ${tabApp === k ? "text-white" : "text-slate-500 dark:text-slate-400"}`}>
                    {tabApp === k && <motion.span layoutId="tab-absensi-pkl-siswa" className="absolute inset-0 rounded-xl" style={{ background: GRADIEN_PKL }} transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
                    <span className="relative flex items-center gap-1.5"><Ikon size={13} />{l}</span>
                  </button>
                ))}
              </div>

              {tabApp === "PRESENSI" && (
                <div className="space-y-3">
                  {([
                    { tab: "DATANG" as const, label: "Absen Datang", icon: LogIn, done: !!data?.sudahAbsen, doneLabel: cfg.label, waktu: data?.record?.waktuAbsen, actionable: needsActionDatang, jam: data?.jadwal?.labelHadir, buka: jendelaBuka(data?.jadwal, "HADIR", menit, shiftDipilih) },
                    { tab: "PULANG" as const, label: "Absen Pulang", icon: LogOut, done: !!data?.sudahPulang, doneLabel: "Pulang", waktu: data?.record?.waktuPulang, actionable: needsActionPulang, jam: pulangTertutup ? labelPulangTutup : data?.jadwal?.labelPulang, buka: jendelaBuka(data?.jadwal, "PULANG", menit) },
                  ]).map((r) => (
                    <KartuAksiAbsen key={r.tab} ikon={r.icon} judul={r.label} done={r.done} doneLabel={r.doneLabel} waktu={r.waktu} jam={r.jam} buka={r.buka}
                      onAbsen={r.actionable && !r.done ? () => openWizard(r.tab) : undefined} onLihat={r.done ? () => setDetailTab(r.tab) : undefined} />
                  ))}
                  {data?.jadwal && <KartuJadwalSaya jadwal={data.jadwal} menit={menit} dipilih={shiftDipilih} onPilih={setShiftDipilih} bisaPilih={!data.sudahAbsen} />}
                </div>
              )}

              <div className={tabApp === "DOKUMENTASI" ? "" : "hidden"}>
                <DokumentasiProjectSiswa key={data?.status ?? "-"} onStatus={setDokStatus} />
              </div>

              {tabApp === "TEMPAT" && data?.tempatMagang && (
                <div className="space-y-3 rounded-3xl bg-white p-4 shadow-[0_6px_18px_-12px_rgba(166,27,46,0.45)] dark:bg-[#1E293B]">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Briefcase size={19} /></span>
                    <p className="min-w-0 flex-1 text-[15px] font-extrabold text-slate-900 dark:text-white">{data.tempatMagang.namaTempat}</p>
                  </div>
                  <p className="flex items-start gap-2 rounded-2xl bg-slate-50 p-3 text-xs font-medium leading-relaxed text-slate-600 dark:bg-slate-900/60 dark:text-slate-300">
                    <MapPin size={13} className="mt-0.5 shrink-0 text-[#A61B2E] dark:text-[#F5A3AE]" /> {data.tempatMagang.alamat || "Alamat belum diisi"}
                  </p>
                  {data.tempatMagang.alamat && (
                    <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${data.tempatMagang.namaTempat} ${data.tempatMagang.alamat}`)}`} target="_blank" rel="noopener noreferrer"
                      className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#2962FF]/10 text-xs font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#BFDBFE]">
                      <ExternalLink size={13} /> Buka di Maps
                    </a>
                  )}
                </div>
              )}
            </div>
          )}
          <div className={appMode ? "hidden" : "contents"}>
          <div className="relative isolate -m-4 lg:hidden" style={{ background: BRAND_GRADIENT }}>
            <div data-pkl-header className="relative flex items-center px-4 pb-3 pt-4">
              <button type="button" onClick={() => router.push("/siswa/dashboard")}
                className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
                <ChevronLeft size={18} />
              </button>
              <h1 className="absolute inset-x-0 text-center text-base font-bold text-white">Absensi PKL</h1>
            </div>
            <div className="space-y-4 rounded-t-[28px] bg-[#FFFFFF] p-4 dark:bg-[#1E293B]">

            <div className="rounded-3xl bg-white p-3 shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:bg-[#1E293B]">
              <div className="relative grid grid-cols-2 divide-x divide-white/20 overflow-hidden rounded-2xl bg-primary">
                <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-white/10" />
                <div className="pointer-events-none absolute -left-8 -bottom-8 h-24 w-24 rounded-full bg-white/8" />
                <AttendanceTile
                  icon={LogIn}
                  label="Absen Datang"
                  done={!!data?.sudahAbsen}
                  doneLabel={cfg.label}
                  doneWaktu={data?.record?.waktuAbsen}
                  actionable={needsActionDatang}
                  windowText="Kapan saja"
                  onAction={() => openWizard("DATANG")}
                  onDetail={() => setDetailTab("DATANG")}
                />
                <AttendanceTile
                  icon={LogOut}
                  label="Absen Pulang"
                  done={!!data?.sudahPulang}
                  doneLabel="Pulang"
                  doneWaktu={data?.record?.waktuPulang}
                  actionable={needsActionPulang}
                  windowText={pulangTertutup ? labelPulangTutup : "Kapan saja"}
                  onAction={() => openWizard("PULANG")}
                  onDetail={() => setDetailTab("PULANG")}
                />
              </div>
            </div>

            {data?.tempatMagang && (
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.25 }}
                className="rounded-3xl bg-white p-5 shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:bg-[#1E293B]">
                <h2 className="text-sm font-bold text-slate-800 dark:text-white">Tempat PKL</h2>
                <div className="mt-4 flex items-center gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-900/40">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FDECEE] dark:bg-slate-700">
                    <Briefcase size={18} style={{ color: "#D7263D" }} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-700 dark:text-slate-200">{data.tempatMagang.namaTempat}</p>
                    <p className="mt-0.5 flex items-start gap-1.5 text-xs text-slate-400 dark:text-slate-500">
                      <MapPin size={12} className="mt-0.5 shrink-0" /> {data.tempatMagang.alamat}
                    </p>
                  </div>
                </div>
              </motion.div>
            )}

            </div>
          </div>
          </div>
            <MobileFormAbsen
              open={wizardTab !== null}
              onClose={() => setWizardTab(null)}
              activeTipe={activeTipe}
              statusPilihan={statusPilihan} setStatusPilihan={setStatusPilihan}
              showStatusPicker={wizardTab === "DATANG"}
              lokasi={lokasi} lokasiLoading={lokasiLoading} lokasiError={lokasiError} onRetryLokasi={requestLokasi}
              fotoPreview={fotoPreview} fileInputRef={fileInputRef}
              onFotoChange={handleFotoChange} compressingFoto={compressingFoto}
              onFotoClear={() => { setFotoFile(null); setFotoPreview(null); }}
              catatan={catatan} setCatatan={setCatatan}
              ttd={ttd} setTtd={setTtd}
              submitting={submitting} onSubmit={handleSubmit}
            />
            {appMode && detailTab && (detailTab === "DATANG" ? (
              <RiwayatAbsenSheet
                title={`${cfg.label} Tercatat`}
                tanggalLabel="Hari ini"
                statusLabel={cfg.label}
                statusBg={cfg.bg}
                statusColor={cfg.clr}
                waktu={data?.record?.waktuAbsen}
                foto={data?.record?.foto}
                fotoLabel={labelFoto(status)}
                ttd={data?.record?.ttd}
                lokasi={data?.record?.lokasi}
                catatan={data?.record?.catatan}
                onClose={() => setDetailTab(null)}
              />
            ) : (
              <RiwayatAbsenSheet
                title="Kepulangan Tercatat"
                tanggalLabel="Hari ini"
                statusLabel="Pulang"
                statusBg="#FDECEE"
                statusColor="#D7263D"
                waktu={data?.record?.waktuPulang}
                foto={data?.record?.fotoPulang}
                ttd={data?.record?.ttdPulang}
                lokasi={data?.record?.lokasiPulang}
                catatan={data?.record?.catatanPulang}
                onClose={() => setDetailTab(null)}
              />
            ))}
            <AnimatePresence>
              {!appMode && detailTab && (
                <MobileDetailModal onClose={() => setDetailTab(null)} accent={appMode ? "#FFFFFF" : detailTab === "PULANG" ? PULANG_CFG.clr : BRAND_GRADIENT}>
                  {detailTab === "DATANG" ? (
                    <RingkasanAbsen
                      title={`${cfg.label} Tercatat`}
                      desc={<>Anda tercatat <b>{cfg.label}</b> PKL hari ini</>}
                      waktu={data?.record?.waktuAbsen}
                      foto={data?.record?.foto}
                      fotoLabel={labelFoto(status)}
                      ttd={data?.record?.ttd}
                      lokasi={data?.record?.lokasi}
                      catatan={data?.record?.catatan}
                      onReload={() => loadStatus()}
                      showMap
                    />
                  ) : (
                    <RingkasanAbsen
                      title="Kepulangan Tercatat"
                      desc={<>Anda tercatat <b>Pulang</b> PKL hari ini</>}
                      waktu={data?.record?.waktuPulang}
                      foto={data?.record?.fotoPulang}
                      ttd={data?.record?.ttdPulang}
                      lokasi={data?.record?.lokasiPulang}
                      catatan={data?.record?.catatanPulang}
                      onReload={() => loadStatus()}
                      showMap
                    />
                  )}
                </MobileDetailModal>
              )}
            </AnimatePresence>
        </>
      )}
    </div>
  );
}

function RingkasanAbsen({
  title, desc, waktu, foto, fotoLabel = "Foto Selfie", ttd, lokasi, catatan, onReload, showMap = false,
}: {
  title: string;
  desc: React.ReactNode;
  waktu?: string | null;
  foto?: string | null;
  fotoLabel?: string;
  ttd?: string | null;
  lokasi?: string | null;
  catatan?: string | null;
  onReload: () => void;
  showMap?: boolean;
}) {
  const titik = showMap ? parseLokasi(lokasi) : null;
  return (
    <>
      <div className="relative px-6 py-8 text-center">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-white/8" />
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", damping: 10, delay: 0.1 }}
          className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-xl bg-white/25 shadow-lg">
          <CheckCircle2 size={30} className="text-white" />
        </motion.div>
        <h2 className="mt-4 text-lg font-extrabold text-white">{title}</h2>
        <p className="mt-1 text-sm text-white/80">{desc}</p>
        <div className="mx-auto mt-5 flex max-w-xs items-center justify-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 backdrop-blur-sm">
          <Clock size={14} className="text-white/70" />
          <span className="font-mono text-xl font-extrabold text-white">{waktu ?? "—"}</span>
        </div>

        <div className="relative mx-auto mt-6 grid max-w-md grid-cols-1 gap-3 sm:grid-cols-2">
          {foto && (
            <div className="flex flex-col items-center gap-1.5 rounded-xl bg-white/10 p-3 backdrop-blur-sm">
              <img src={resolveMediaSrc(foto) ?? undefined} alt={fotoLabel}
                className="h-24 w-24 rounded-xl border-2 border-white/30 object-cover shadow-md" />
              <span className="text-[10px] font-semibold uppercase tracking-wide text-white/60">{fotoLabel}</span>
            </div>
          )}
          {ttd && (
            <div className="flex flex-col items-center gap-1.5 rounded-xl bg-white/10 p-3 backdrop-blur-sm">
              <img src={resolveMediaSrc(ttd) ?? undefined} alt="Tanda tangan"
                className="h-24 w-full rounded-xl border-2 border-white/30 bg-white object-contain shadow-md" />
              <span className="text-[10px] font-semibold uppercase tracking-wide text-white/60">Tanda Tangan</span>
            </div>
          )}
        </div>

        {(lokasi || catatan) && (
          <div className="relative mx-auto mt-4 max-w-md space-y-2 text-left">
            {lokasi && titik && (
              <div className="overflow-hidden rounded-xl bg-white/10 backdrop-blur-sm">
                <iframe src={`https://maps.google.com/maps?q=${titik.lat},${titik.lng}&output=embed`}
                  className="h-32 w-full border-0" loading="lazy" title="Lokasi absen" />
                <a href={`https://maps.google.com/maps?q=${titik.lat},${titik.lng}`} target="_blank" rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="truncate font-mono text-[10.5px] text-white/70">{lokasi}</span>
                  <span className="flex shrink-0 items-center gap-1 text-[10.5px] font-bold text-white/90">
                    <ExternalLink size={10} /> Maps
                  </span>
                </a>
              </div>
            )}
            {lokasi && !titik && (
              <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 backdrop-blur-sm">
                <MapPin size={13} className="shrink-0 text-white/70" />
                <span className="truncate font-mono text-[11px] text-white/80">{lokasi}</span>
              </div>
            )}
            {catatan && (
              <div className="flex items-start gap-2 rounded-xl bg-white/10 px-3 py-2 backdrop-blur-sm">
                <MessageSquareText size={13} className="mt-0.5 shrink-0 text-white/70" />
                <span className="text-[11px] text-white/80">{catatan}</span>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="bg-white/10 px-6 py-3 text-center backdrop-blur-sm">
        <button onClick={onReload} className="inline-flex items-center gap-1.5 text-xs font-bold text-white/80 hover:text-white">
          <RefreshCw size={12} /> Muat ulang
        </button>
      </div>
    </>
  );
}

function FormAbsen({
  activeTipe, statusPilihan, setStatusPilihan, showStatusPicker,
  lokasi, lokasiLoading, lokasiError, onRetryLokasi, fotoPreview, fileInputRef, onFotoChange, compressingFoto, onFotoClear,
  catatan, setCatatan, ttd, setTtd, submitting, onSubmit,
}: {
  activeTipe: "HADIR" | "IZIN" | "SAKIT" | "LIBUR" | "PULANG";
  statusPilihan: "HADIR" | "IZIN" | "SAKIT" | "LIBUR";
  setStatusPilihan: (s: "HADIR" | "IZIN" | "SAKIT" | "LIBUR") => void;
  showStatusPicker: boolean;
  lokasi: string | null;
  lokasiLoading: boolean;
  lokasiError: string | null;
  onRetryLokasi: () => void;
  fotoPreview: string | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFotoChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  compressingFoto: boolean;
  onFotoClear: () => void;
  catatan: string;
  setCatatan: (v: string) => void;
  ttd: string | null;
  setTtd: (v: string | null) => void;
  submitting: boolean;
  onSubmit: () => void;
}) {
  const isLibur = activeTipe === "LIBUR";
  const isIzinSakit = activeTipe === "IZIN" || activeTipe === "SAKIT" || isLibur;
  const fotoMissing = !fotoPreview;
  const lokasiMissing = !lokasi && !isLibur;
  const ttdMissing = !ttd;
  const catatanMissing = !catatan.trim();
  const disabled = submitting || compressingFoto || fotoMissing || lokasiMissing || ttdMissing || catatanMissing;

  const fotoLabel = labelFoto(activeTipe);
  const fotoField = (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
        <Camera size={12} /> {fotoLabel} <span className="text-[#A61B2E] dark:text-[#F5A3AE] normal-case">*wajib</span>
      </p>
      {fotoPreview ? (
        <div className="relative flex h-18 items-center">
          <img src={fotoPreview} alt="Preview" className="h-18 w-18 rounded-xl object-cover shadow-sm" />
          <button onClick={onFotoClear}
            className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-xl bg-[#D7263D] text-white shadow-md">
            ×
          </button>
        </div>
      ) : (
        <button type="button" data-keep-style onClick={() => fileInputRef.current?.click()} disabled={compressingFoto}
          className={`flex h-18 w-full items-center justify-center gap-2.5 rounded-xl bg-white text-[#1745B0] shadow-sm transition-all hover:shadow-md disabled:cursor-wait disabled:opacity-70 dark:bg-slate-800 dark:text-[#BFDBFE] ${
            fotoMissing ? "ring-2 ring-[#2962FF]/40" : ""
          }`}>
          {compressingFoto ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              <span className="text-xs font-semibold">Memproses foto...</span>
            </>
          ) : (
            <>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2962FF]/10 dark:bg-[#2962FF]/25"><Camera size={16} /></span>
              <span className="text-xs font-bold">{isIzinSakit ? "Unggah Foto" : "Ambil Foto"}</span>
            </>
          )}
        </button>
      )}
      <input ref={fileInputRef} type="file" accept="image/*" {...(isIzinSakit ? {} : { capture: "user" as const })}
        className="hidden" onChange={onFotoChange} />
      {fotoMissing && <p className="mt-1 text-[11px] font-semibold text-[#A61B2E] dark:text-[#F5A3AE]">{fotoLabel} wajib diisi</p>}
    </div>
  );

  const lokasiField = (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
        <MapPin size={12} /> Lokasi <span className="text-[#A61B2E] dark:text-[#F5A3AE] normal-case">{isLibur ? "opsional" : "*wajib"}</span>
      </p>
      <div className={`flex h-18 items-center gap-2.5 rounded-xl bg-white px-3 py-2.5 shadow-sm dark:bg-slate-800 ${
        lokasiMissing ? "ring-2 ring-[#2962FF]/40" : ""
      }`}>
        <MapPin size={15} className={lokasi ? "text-[#A61B2E] dark:text-[#F5A3AE]" : "text-[#A61B2E] dark:text-[#F5A3AE]"} />
        {lokasiLoading ? (
          <span className="text-xs text-slate-400">Mendeteksi lokasi...</span>
        ) : lokasi ? (
          <span className="font-mono text-xs text-slate-600 dark:text-slate-300">{lokasi}</span>
        ) : (
          <div className="flex flex-1 items-center justify-between gap-2">
            <span className="text-xs text-[#A61B2E] dark:text-[#F5A3AE]">{lokasiError ?? "Lokasi belum terdeteksi"}</span>
            <button type="button" onClick={onRetryLokasi} className="shrink-0 text-[11px] font-bold text-[#D7263D] hover:underline">
              Coba lagi
            </button>
          </div>
        )}
      </div>
      {lokasiMissing && !lokasiLoading && (
        <p className="mt-1 text-[11px] font-semibold text-[#A61B2E] dark:text-[#F5A3AE]">{lokasiError ?? "Lokasi (GPS) wajib diisi"}</p>
      )}
    </div>
  );

  return (
    <div className="space-y-4 overflow-hidden rounded-2xl bg-slate-50 pt-5 dark:bg-slate-900/40">
      {showStatusPicker && (
        <div className="px-5">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-white p-1.5 shadow-sm dark:bg-slate-800 sm:grid-cols-4">
            {(["HADIR", "IZIN", "SAKIT", "LIBUR"] as const).map((st) => {
              const c = STATUS_CFG[st];
              const active = statusPilihan === st;
              const Ikon = c.icon;
              return (
                <button key={st} type="button" data-keep-style onClick={() => setStatusPilihan(st)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-all ${active
                    ? "bg-[#2962FF]/12 text-[#1745B0] ring-2 ring-[#2962FF] dark:bg-[#2962FF]/25 dark:text-[#BFDBFE]"
                    : "text-slate-500 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700/60"}`}>
                  <Ikon size={14} />{c.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-4 px-5 pb-5">
        {isLibur && (
          <p className="rounded-xl bg-[#2962FF]/10 px-3.5 py-2.5 text-xs font-semibold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#BFDBFE]">
            Jika memilih Libur, hari ini tidak ada absen pulang dan dokumentasi project.
          </p>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {lokasiField}
          {fotoField}
        </div>

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            <MessageSquareText size={12} />
            {isIzinSakit
              ? <>Keterangan / Alasan <span className="text-[#A61B2E] dark:text-[#F5A3AE] normal-case">*wajib</span></>
              : <>Keterangan <span className="text-[#A61B2E] dark:text-[#F5A3AE] normal-case">*wajib</span></>}
          </p>
          <textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} rows={2}
            placeholder={isLibur ? "Tulis keterangan libur hari ini..." : isIzinSakit ? "Tulis alasan izin/sakit..." : (activeTipe === "PULANG" ? "Tulis kegiatan yang dikerjakan hari ini..." : "Tulis rencana kegiatan hari ini...")}
            className={`w-full resize-none rounded-xl border-0 bg-white px-3.5 py-2.5 text-sm text-slate-700 shadow-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2962FF] dark:bg-slate-800 dark:text-slate-200 ${
              catatanMissing ? "ring-2 ring-[#2962FF]/40" : ""
            }`} />
          {catatanMissing && <p className="mt-1 text-[11px] font-semibold text-[#A61B2E] dark:text-[#F5A3AE]">Keterangan wajib diisi</p>}
        </div>

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            <FileSignature size={12} /> Tanda Tangan <span className="text-[#A61B2E] dark:text-[#F5A3AE] normal-case">*wajib</span>
          </p>
          <div className={ttdMissing ? "rounded-xl ring-2 ring-[#2962FF]/40" : ""}>
            <SignaturePad onChange={setTtd} />
          </div>
          {ttdMissing && <p className="mt-1 text-[11px] font-semibold text-[#A61B2E] dark:text-[#F5A3AE]">Tanda tangan wajib diisi</p>}
        </div>

        <motion.button whileTap={{ scale: 0.98 }} onClick={onSubmit}
          disabled={disabled}
          className="flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white shadow-md disabled:opacity-50"
          style={{ background: GRADIEN_PKL }}>
          {submitting ? <Loader2 size={16} className="animate-spin" /> : (activeTipe === "PULANG" ? <LogOut size={16} /> : <LogIn size={16} />)}
          {submitting ? "Menyimpan..." : activeTipe === "PULANG" ? "Absen Pulang Sekarang" : `Absen ${STATUS_CFG[activeTipe].label} Sekarang`}
        </motion.button>
      </div>
    </div>
  );
}

function MobileFormAbsen({
  open, onClose, activeTipe, statusPilihan, setStatusPilihan, showStatusPicker,
  lokasi, lokasiLoading, lokasiError, onRetryLokasi, fotoPreview, fileInputRef, onFotoChange, compressingFoto, onFotoClear,
  catatan, setCatatan, ttd, setTtd, submitting, onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  activeTipe: "HADIR" | "IZIN" | "SAKIT" | "LIBUR" | "PULANG";
  statusPilihan: "HADIR" | "IZIN" | "SAKIT" | "LIBUR";
  setStatusPilihan: (s: "HADIR" | "IZIN" | "SAKIT" | "LIBUR") => void;
  showStatusPicker: boolean;
  lokasi: string | null;
  lokasiLoading: boolean;
  lokasiError: string | null;
  onRetryLokasi: () => void;
  fotoPreview: string | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFotoChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  compressingFoto: boolean;
  onFotoClear: () => void;
  catatan: string;
  setCatatan: (v: string) => void;
  ttd: string | null;
  setTtd: (v: string | null) => void;
  submitting: boolean;
  onSubmit: () => void;
}) {
  const app = useIsAppMode();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);

  useEffect(() => {
    if (open) { setDirection(1); setStep(0); }
  }, [open]);

  const isLibur = activeTipe === "LIBUR";
  const isIzinSakit = activeTipe === "IZIN" || activeTipe === "SAKIT" || isLibur;
  const fotoMissing = !fotoPreview;
  const lokasiMissing = !lokasi && !isLibur;
  const ttdMissing = !ttd;
  const catatanMissing = !catatan.trim();
  const accentColor = app ? "#D7263D" : activeTipe === "PULANG" ? PULANG_CFG.clr : BRAND_GRADIENT;
  const fotoLabel = labelFoto(activeTipe);
  const titikLokasi = lokasi ? parseLokasi(lokasi) : null;

  const headerIcon = activeTipe === "PULANG" ? <LogOut size={16} /> : activeTipe === "HADIR" ? <LogIn size={16} /> : (() => { const Icon = STATUS_CFG[activeTipe].icon; return <Icon size={16} />; })();
  const headerTitle = activeTipe === "PULANG" ? "Absen Pulang" : `Absen ${STATUS_CFG[activeTipe].label}`;

  type Langkah = "status" | "foto" | "lokasi" | "info";
  const steps: Langkah[] = showStatusPicker ? (isLibur ? ["status", "foto", "info"] : ["status", "foto", "lokasi", "info"]) : ["foto", "lokasi", "info"];
  const stepLabels: Record<Langkah, string> = { foto: "Foto", lokasi: "Lokasi", status: "Status Kehadiran", info: "Keterangan & Tanda Tangan" };
  const stepKey = steps[step];
  const lastStep = step === steps.length - 1;
  const stepValid =
    stepKey === "foto" ? !fotoMissing && !compressingFoto :
    stepKey === "lokasi" ? !lokasiMissing :
    stepKey === "status" ? true :
    !ttdMissing && !catatanMissing;

  function goNext() {
    if (!stepValid) return;
    if (lastStep) { onSubmit(); return; }
    setDirection(1);
    setStep((s) => s + 1);
  }
  function goBack() {
    setDirection(-1);
    setStep((s) => Math.max(0, s - 1));
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex items-end justify-center">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => !submitting && onClose()}
            />

            <motion.div
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="relative z-10 flex w-full flex-col overflow-hidden rounded-t-3xl bg-white dark:bg-[#1E293B]"
              style={{ maxHeight: "92vh" }}
            >
              <div className="flex items-center justify-between px-5 pt-5">
                <div className="flex items-center gap-1.5">
                  {steps.map((s, i) => (
                    <span key={s} className="h-1.5 w-6 rounded-xl transition-colors" style={{ background: i <= step ? accentColor : "#E2E8F0" }} />
                  ))}
                </div>
                <button type="button" onClick={() => !submitting && onClose()}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                  <X size={15} />
                </button>
              </div>

              <div className="flex items-center gap-2 px-5 pb-2 pt-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: accentColor }}>
                  {headerIcon}
                </div>
                <div className="min-w-0">
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider" style={{ color: activeTipe === "PULANG" ? PULANG_CFG.clr : "#D7263D" }}>{headerTitle} · {step + 1}/{steps.length}</span>
                  <h3 className="text-lg font-extrabold leading-tight text-slate-800 dark:text-white">{stepLabels[stepKey]}</h3>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-5 pb-5">
                <AnimatePresence mode="wait" custom={direction}>
                  <motion.div key={stepKey}
                    initial={{ opacity: 0, x: direction * 28 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: direction * -28 }}
                    transition={{ duration: 0.22 }}
                  >
                    {stepKey === "foto" && (
                      <div>
                        <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                          <Camera size={12} /> {fotoLabel} <span className="text-[#A61B2E] dark:text-[#F5A3AE] normal-case">*wajib</span>
                        </p>
                        {fotoPreview ? (
                          <div className="relative">
                            <img src={fotoPreview} alt="Preview" className="h-56 w-full rounded-2xl object-cover shadow-sm" />
                            <button onClick={onFotoClear}
                              className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm">
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <button onClick={() => fileInputRef.current?.click()} disabled={compressingFoto}
                            className={`flex h-56 w-full flex-col items-center justify-center gap-3 rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800/80 dark:text-slate-300 transition-colors active:scale-[0.98] disabled:cursor-wait disabled:opacity-70 ${fotoMissing ? "ring-2 ring-[#2962FF]/40" : ""}`}>
                            {compressingFoto ? (
                              <>
                                <Loader2 size={30} className="animate-spin" />
                                <span className="text-xs font-bold">Memproses foto...</span>
                              </>
                            ) : (
                              <>
                                <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                                  <Camera size={26} style={{ color: accentColor }} />
                                </div>
                                <span className="text-xs font-bold">{isIzinSakit ? "Ketuk untuk unggah foto" : "Ketuk untuk ambil foto"}</span>
                              </>
                            )}
                          </button>
                        )}
                        <input ref={fileInputRef} type="file" accept="image/*" {...(isIzinSakit ? {} : { capture: "user" as const })}
                          className="hidden" onChange={onFotoChange} />
                        {fotoMissing && <p className="mt-2 text-[11px] font-semibold text-[#A61B2E] dark:text-[#F5A3AE]">{fotoLabel} wajib diisi</p>}
                      </div>
                    )}

                    {stepKey === "lokasi" && (
                      <div>
                        <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                          <MapPin size={12} /> Lokasi <span className="text-[#A61B2E] dark:text-[#F5A3AE] normal-case">{isLibur ? "opsional" : "*wajib"}</span>
                        </p>
                        <div className={`flex items-center gap-2.5 rounded-2xl bg-slate-100 px-3.5 py-4 dark:bg-slate-800/80 ${lokasiMissing ? "ring-2 ring-[#2962FF]/40" : ""}`}>
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-slate-900/70">
                            <MapPin size={16} className={lokasi ? "text-[#A61B2E] dark:text-[#F5A3AE]" : "text-[#A61B2E] dark:text-[#F5A3AE]"} />
                          </span>
                          {lokasiLoading ? (
                            <span className="text-xs text-slate-400">Mendeteksi lokasi...</span>
                          ) : lokasi ? (
                            <span className="truncate font-mono text-xs text-slate-600 dark:text-slate-300">{lokasi}</span>
                          ) : (
                            <div className="flex flex-1 items-center justify-between gap-2">
                              <span className="text-xs text-[#A61B2E] dark:text-[#F5A3AE]">{lokasiError ?? "Lokasi belum terdeteksi"}</span>
                              <button type="button" onClick={onRetryLokasi} className="shrink-0 rounded-xl bg-white px-2.5 py-1 text-[11px] font-bold text-[#D7263D] shadow-sm dark:bg-slate-800">
                                Coba lagi
                              </button>
                            </div>
                          )}
                        </div>
                        {lokasiMissing && !lokasiLoading && (
                          <p className="mt-2 text-[11px] font-semibold text-[#A61B2E] dark:text-[#F5A3AE]">{lokasiError ?? "Lokasi (GPS) wajib diisi"}</p>
                        )}
                        {titikLokasi && (
                          <div className="mt-3 overflow-hidden rounded-2xl">
                            <iframe src={`https://maps.google.com/maps?q=${titikLokasi.lat},${titikLokasi.lng}&output=embed`}
                              className="h-40 w-full border-0" loading="lazy" title="Peta lokasi" />
                          </div>
                        )}
                      </div>
                    )}

                    {stepKey === "status" && (
                      <div className="space-y-2.5">
                        {(["HADIR", "IZIN", "SAKIT", "LIBUR"] as const).map((s) => {
                          const c = STATUS_CFG[s];
                          const active = statusPilihan === s;
                          const Icon = c.icon;
                          const desc = s === "HADIR" ? "Saya hadir di tempat PKL hari ini" : s === "IZIN" ? "Saya izin tidak masuk hari ini" : s === "SAKIT" ? "Saya sakit tidak masuk hari ini" : "Tempat PKL libur hari ini, tanpa absen pulang dan dokumentasi";
                          return (
                            <button key={s} type="button" data-keep-style onClick={() => setStatusPilihan(s)}
                              className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left transition-colors ${active
                                ? "bg-[#2962FF]/12 dark:bg-[#2962FF]/30"
                                : "bg-slate-100 dark:bg-slate-800/80"}`}>
                              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#A61B2E] dark:text-[#F5A3AE] ${active ? "bg-white dark:bg-[#A61B2E]/60" : "bg-white dark:bg-slate-900/70"}`}>
                                <Icon size={18} />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className={`text-sm font-bold ${active ? "text-[#1745B0] dark:text-[#FDECEE]" : "text-slate-800 dark:text-slate-100"}`}>{c.label}</p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">{desc}</p>
                              </div>
                              {active && <CheckCircle2 size={18} className="shrink-0 text-[#A61B2E] dark:text-[#F5A3AE]" />}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {stepKey === "info" && (
                      <div className="space-y-4">
                        <div>
                          <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                            <MessageSquareText size={12} />
                            {isIzinSakit
                              ? <>Keterangan / Alasan <span className="text-[#A61B2E] dark:text-[#F5A3AE] normal-case">*wajib</span></>
                              : <>Keterangan <span className="text-[#A61B2E] dark:text-[#F5A3AE] normal-case">*wajib</span></>}
                          </p>
                          <textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} rows={2}
                            placeholder={isLibur ? "Tulis keterangan libur hari ini..." : isIzinSakit ? "Tulis alasan izin/sakit..." : (activeTipe === "PULANG" ? "Tulis kegiatan yang dikerjakan hari ini..." : "Tulis rencana kegiatan hari ini...")}
                            className={`w-full resize-none rounded-2xl border-0 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2962FF] dark:bg-slate-800/80 dark:text-slate-100 ${catatanMissing ? "ring-2 ring-[#2962FF]/40" : ""}`} />
                          {catatanMissing && <p className="mt-2 text-[11px] font-semibold text-[#A61B2E] dark:text-[#F5A3AE]">Keterangan wajib diisi</p>}
                        </div>

                        <div>
                          <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                            <FileSignature size={12} /> Tanda Tangan <span className="text-[#A61B2E] dark:text-[#F5A3AE] normal-case">*wajib</span>
                          </p>
                          <div className={ttdMissing ? "rounded-xl ring-2 ring-[#2962FF]/40" : ""}>
                            <SignaturePad onChange={setTtd} />
                          </div>
                          {ttdMissing && <p className="mt-2 text-[11px] font-semibold text-[#A61B2E] dark:text-[#F5A3AE]">Tanda tangan wajib diisi</p>}
                        </div>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="flex items-center gap-3 border-t border-slate-100 px-5 py-4 dark:border-slate-700">
                {step > 0 && (
                  <button type="button" onClick={goBack}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                    <ChevronLeft size={18} />
                  </button>
                )}
                <motion.button whileTap={{ scale: 0.97 }} type="button" onClick={goNext}
                  disabled={!stepValid || submitting}
                  className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-sm font-bold text-white shadow-md disabled:opacity-50 ${app ? "rounded-xl" : "rounded-2xl"}`}
                  style={{ background: accentColor }}>
                  {lastStep
                    ? (submitting ? <Loader2 size={16} className="animate-spin" /> : (activeTipe === "PULANG" ? <LogOut size={16} /> : <LogIn size={16} />))
                    : <ChevronRight size={16} />}
                  {lastStep
                    ? (submitting ? "Menyimpan..." : activeTipe === "PULANG" ? "Absen Pulang Sekarang" : `Absen ${STATUS_CFG[activeTipe].label} Sekarang`)
                    : "Lanjut"}
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
    </AnimatePresence>,
    document.body
  );
}

function AttendanceTile({
  icon: Icon, label, done, doneLabel, doneWaktu, actionable, windowText, onAction, onDetail,
}: {
  icon: typeof LogIn;
  label: string;
  done: boolean;
  doneLabel: string;
  doneWaktu?: string | null;
  actionable: boolean;
  windowText: string;
  onAction: () => void;
  onDetail: () => void;
}) {
  if (done) {
    return (
      <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={onDetail}
        className="relative z-10 flex flex-col items-center gap-2 p-4 text-center text-white">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
          <Icon size={17} />
        </span>
        <p className="text-xs font-bold text-white/90">{label}</p>
        <p className="font-mono text-base font-extrabold leading-none">{doneWaktu ?? "—"}</p>
        <p className="text-[10px] font-semibold text-white/70">{doneLabel} · Tercatat</p>
      </motion.button>
    );
  }
  if (actionable) {
    return (
      <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={onAction}
        className="relative z-10 flex flex-col items-center gap-2 p-4 text-center text-white">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
          <Icon size={17} />
        </span>
        <p className="text-xs font-bold text-white/90">{label}</p>
        <p className="text-[10.5px] font-bold text-white">Ketuk untuk mulai</p>
      </motion.button>
    );
  }
  return (
    <div className="relative z-10 flex flex-col items-center gap-2 p-4 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
        <Icon size={17} className="text-white/50" />
      </span>
      <p className="text-xs font-bold text-white/50">{label}</p>
      <p className="text-[10px] font-semibold text-white/40">{windowText}</p>
    </div>
  );
}

function MobileDetailModal({ onClose, accent, children }: { onClose: () => void; accent: string; children: React.ReactNode }) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 300 }}
        className="relative z-10 w-full overflow-hidden rounded-t-3xl"
        style={{ background: accent }}
      >
        <button type="button" onClick={onClose}
          className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-sm">
          <X size={15} />
        </button>
        <div className="overflow-y-auto" style={{ maxHeight: "92vh" }}>
          {children}
        </div>
      </motion.div>
    </div>,
    document.body
  );
}
