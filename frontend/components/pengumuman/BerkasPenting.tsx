"use client";

import { tglDMY } from "@/lib/tanggal";
import { TanggalDMY } from "@/components/shared/TanggalDMY";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronRight, CloudUpload, Download, ExternalLink, Eye, File as FileIcon, FileArchive, FileAudio, FileImage, FileSpreadsheet, FileText, FileVideo,
  Folder, FolderOpen, FolderPlus, HardDrive, LayoutGrid, Link2, List, Loader2, Lock, Palette, Pencil, Presentation, Search, Settings2, Trash2, UserRound, Users, X, type LucideIcon,
} from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { KartuSamping } from "@/components/shared/PanelDesktop";
import { TimeInput24 } from "@/components/shared/TimeInput24";
import { PratinjauBerkas } from "./PratinjauBerkas";

const GRADIEN = "linear-gradient(140deg, #A61B2E 0%, #D7263D 50%, #F0566A 100%)";
const EKSTENSI = ".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.odt,.ods,.odp,.rtf,.zip,.rar,.7z,.jpg,.jpeg,.png,.webp,.gif,.psd,.ai,.cdr,.fig,.xd,.sketch,.eps,.mp4,.mp3,.wav,.jfif,image/jpeg,image/png,application/zip,application/x-zip-compressed,application/vnd.rar,application/x-rar-compressed,application/x-rar,application/x-7z-compressed";
const MAKS = 100 * 1024 * 1024;
const UNGU = "#A61B2E";

export type BerkasItem = {
  id: string;
  nama: string;
  fileName: string;
  mime: string;
  ukuran: number;
  link?: string | null;
  unduhan: number;
  createdAt: string;
  ext: string;
  folder: { id: string; nama: string } | null;
  uploader: { nama: string; role: string; kelas: string | null } | null;
  uploaderId?: string;
  milikSaya: boolean;
  bisaHapus: boolean;
  bisaUbah: boolean;
};
export type FolderItem = {
  id: string; nama: string; jumlahBerkas: number; jumlahFolder: number; updatedAt: string;
  pengumpulan: boolean; jenisPengumpulan?: string; batas: string | null; ditutup: boolean; jumlahPengirim?: number; bisaKelola: boolean;
};
type FolderAktif = { id: string; nama: string; parentId: string | null; pengumpulan: boolean; jenisPengumpulan?: string; batas: string | null; ditutup: boolean; bisaKelola: boolean };
type Daftar = { staf?: boolean; folder: FolderAktif | null; jejak: { id: string; nama: string }[]; izin: { buatFolder: boolean; unggah: boolean; link?: boolean }; folders: FolderItem[]; berkas: BerkasItem[] };
type Ringkasan = { totalBerkas: number; totalUkuran: number; folders: FolderItem[]; terbaru: BerkasItem[]; bisaKelola?: boolean };
type Antrean = { id: string; nama: string; progres: number; status: "menunggu" | "proses" | "selesai" | "gagal"; pesan?: string };

export function gayaBerkas(ext: string): { ikon: LucideIcon; warna: string; label: string } {
  const e = ext.toLowerCase();
  if (e === "link") return { ikon: Link2, warna: "#2563EB", label: "Link" };
  if (e === "pdf") return { ikon: FileText, warna: "#DC2626", label: "PDF" };
  if (["doc", "docx", "odt", "rtf", "txt"].includes(e)) return { ikon: FileText, warna: "#2563EB", label: "Dokumen" };
  if (["xls", "xlsx", "csv", "ods"].includes(e)) return { ikon: FileSpreadsheet, warna: "#16A34A", label: "Spreadsheet" };
  if (["ppt", "pptx", "odp"].includes(e)) return { ikon: Presentation, warna: "#EA580C", label: "Presentasi" };
  if (["jpg", "jpeg", "jfif", "png", "webp", "gif"].includes(e)) return { ikon: FileImage, warna: "#DB2777", label: "Gambar" };
  if (["zip", "rar", "7z"].includes(e)) return { ikon: FileArchive, warna: "#CA8A04", label: "Arsip" };
  if (["psd", "ai", "cdr", "fig", "xd", "sketch", "eps"].includes(e)) return { ikon: Palette, warna: "#2962FF", label: "Desain" };
  if (e === "mp4") return { ikon: FileVideo, warna: "#0891B2", label: "Video" };
  if (["mp3", "wav"].includes(e)) return { ikon: FileAudio, warna: "#0D9488", label: "Audio" };
  return { ikon: FileIcon, warna: "#64748B", label: "Berkas" };
}

export function fmtUkuran(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(b < 10 * 1024 ? 1 : 0)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`;
  return `${(b / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function infoUkuran(b: { link?: string | null; ukuran: number }) {
  return b.link ? "Link" : fmtUkuran(b.ukuran);
}

function labelIsi(list: { link?: string | null }[], ukuran: number) {
  const link = list.filter((b) => b.link).length;
  if (link === list.length) return `${link} link`;
  return `${list.length} berkas · ${fmtUkuran(ukuran)}`;
}

function bukaLink(url: string) {
  window.open(url, "_blank", "noopener,noreferrer");
}

function fmtBatas(iso: string) {
  return tglDMY(iso, { jam: true }) + " WIB";
}

function pisahBatas(iso: string | null) {
  if (!iso) return { tgl: "", jam: "23:59" };
  const d = new Date(new Date(iso).getTime() + 7 * 3600 * 1000).toISOString();
  return { tgl: d.slice(0, 10), jam: d.slice(11, 16) };
}

function LencanaIzin({ f, kecil = false }: { f: { pengumpulan: boolean; jenisPengumpulan?: string; ditutup: boolean }; kecil?: boolean }) {
  if (!f.pengumpulan) return null;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-md font-extrabold ${kecil ? "px-1.5 py-0.5 text-[9.5px]" : "px-2 py-0.5 text-[10.5px]"} ${f.ditutup ? "bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-300" : "bg-[#2962FF]/12 text-[#1745B0] dark:bg-[#2962FF]/30 dark:text-[#BFDBFE]"}`}>
      {f.ditutup ? <Lock size={kecil ? 9 : 10} /> : <Users size={kecil ? 9 : 10} />}{f.ditutup ? "Ditutup" : f.jenisPengumpulan === "LINK" ? "Siswa kirim link" : "Siswa unggah"}
    </span>
  );
}

function fmtTanggal(iso: string) {
  return tglDMY(iso);
}

function urlUnduh(id: string) {
  return `/api/berkas-penting/${encodeURIComponent(id)}/unduh`;
}

function IkonBerkas({ ext, besar = false }: { ext: string; besar?: boolean }) {
  const g = gayaBerkas(ext);
  return (
    <span className={`flex shrink-0 items-center justify-center ${besar ? "h-14 w-14 rounded-2xl" : "h-10 w-10 rounded-xl"}`} style={{ background: `${g.warna}1A`, color: g.warna }}>
      <g.ikon size={besar ? 26 : 18} />
    </span>
  );
}

function TombolUnduh({ b, kecil = false }: { b: { id: string; link?: string | null }; kecil?: boolean }) {
  if (b.link) {
    return (
      <a href={b.link} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} aria-label="Buka link" title={b.link}
        className={`flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB]/10 font-bold text-[#1D4ED8] transition-colors hover:bg-[#2563EB]/20 dark:bg-[#2563EB]/25 dark:text-[#BFDBFE] ${kecil ? "h-8 w-8" : "h-9 px-3 text-xs"}`}>
        <ExternalLink size={kecil ? 14 : 15} />{!kecil && "Buka"}
      </a>
    );
  }
  return (
    <a href={urlUnduh(b.id)} download onClick={(e) => e.stopPropagation()} aria-label="Unduh" title="Unduh"
      className={`flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#2962FF]/10 font-bold text-[#1745B0] transition-colors hover:bg-[#2962FF]/20 dark:bg-[#2962FF]/25 dark:text-[#93C5FD] ${kecil ? "h-8 w-8" : "h-9 px-3 text-xs"}`}>
      <Download size={kecil ? 14 : 15} />{!kecil && "Unduh"}
    </a>
  );
}

export function KartuBerkasPenting({ onBuka, versi }: { onBuka: (folderId?: string) => void; versi: number }) {
  const [data, setData] = useState<Ringkasan | null>(null);
  const [lihat, setLihat] = useState<BerkasItem | null>(null);
  const canManage = !!data?.bisaKelola;
  const tampilkan = (b: BerkasItem) => (b.link ? bukaLink(b.link) : setLihat(b));

  useEffect(() => {
    fetch("/api/berkas-penting/ringkasan", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d && Array.isArray(d.terbaru) ? d : { totalBerkas: 0, totalUkuran: 0, folders: [], terbaru: [] }))
      .catch(() => setData({ totalBerkas: 0, totalUkuran: 0, folders: [], terbaru: [] }));
  }, [versi]);

  return (
    <KartuSamping judul="Berkas Penting" ikon={<HardDrive size={18} className="text-[#2962FF]" />}
      aksi={
        <button type="button" data-keep-style onClick={() => onBuka()}
          className="flex h-8 items-center gap-1 rounded-full bg-slate-100 px-3 text-[11px] font-bold text-slate-600 hover:bg-[#2962FF]/10 hover:text-[#1745B0] dark:bg-slate-700 dark:text-slate-300">
          Semua <ChevronRight size={13} />
        </button>
      }>
      {!data ? (
        <div className="mt-4 space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-700/50" />)}</div>
      ) : (
        <>
          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#2962FF]/[0.07] px-3.5 py-3 dark:bg-[#2962FF]/15">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#A61B2E] shadow-sm dark:bg-slate-800 dark:text-[#F5A3AE]"><FolderOpen size={16} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">{data.totalBerkas} berkas</p>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{fmtUkuran(data.totalUkuran)} tersimpan</p>
            </div>
          </div>

          {data.folders.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {data.folders.slice(0, 4).map((f) => (
                <button key={f.id} type="button" onClick={() => onBuka(f.id)}
                  className="flex min-w-0 items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2.5 text-left transition-colors hover:bg-[#2962FF]/10 dark:bg-slate-900/40 dark:hover:bg-[#2962FF]/20">
                  <Folder size={16} className="shrink-0 text-[#2962FF]" fill="currentColor" fillOpacity={0.18} />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-slate-800 dark:text-slate-100">{f.nama}</span>
                    <span className="block truncate text-[10px] font-semibold text-slate-400">{f.pengumpulan ? (f.ditutup ? "Unggah ditutup" : "Siswa bisa unggah") : `${f.jumlahBerkas} berkas`}</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="mt-3 space-y-1.5">
            {data.terbaru.length === 0 ? (
              <p className="py-4 text-center text-xs font-semibold text-slate-400">{canManage ? "Belum ada berkas. Unggah berkas penting untuk siswa." : "Belum ada berkas"}</p>
            ) : data.terbaru.slice(0, 4).map((b) => (
              <div key={b.id} role="button" tabIndex={0} onClick={() => tampilkan(b)} onKeyDown={(e) => { if (e.key === "Enter") tampilkan(b); }}
                className="flex cursor-pointer items-center gap-2.5 rounded-2xl px-1.5 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-900/40">
                <IkonBerkas ext={b.ext} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-100" title={b.nama}>{b.nama}</p>
                  <p className="text-[10.5px] font-semibold text-slate-400">{infoUkuran(b)} · {fmtTanggal(b.createdAt)}</p>
                </div>
                <TombolUnduh b={b} kecil />
              </div>
            ))}
          </div>

          <button type="button" data-keep-style onClick={() => onBuka()}
            className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-bold shadow-[0_8px_20px_-10px_rgba(215,38,61,0.8)]"
            style={{ background: GRADIEN, color: "#FFFFFF" }}>
            {canManage ? <><CloudUpload size={15} /> Kelola Berkas</> : <><FolderOpen size={15} /> Buka Berkas Penting</>}
          </button>
        </>
      )}
      {lihat && <PratinjauBerkas berkas={lihat} keterangan={`${fmtUkuran(lihat.ukuran)} · ${fmtTanggal(lihat.createdAt)}`} onClose={() => setLihat(null)} />}
    </KartuSamping>
  );
}

export function BarisBerkasApp({ onBuka, versi }: { onBuka: () => void; versi: number }) {
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => {
    fetch("/api/berkas-penting/ringkasan", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => setTotal(d?.totalBerkas ?? 0)).catch(() => setTotal(0));
  }, [versi]);
  return (
    <button type="button" onClick={onBuka}
      className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left shadow-[0_6px_18px_-12px_rgba(166,27,46,0.45)] active:scale-[0.99] dark:bg-[#1E293B]">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><HardDrive size={16} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-extrabold text-slate-900 dark:text-white">Berkas Penting</span>
        <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">{total === null ? "Memuat..." : `${total} berkas`}</span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-slate-400" />
    </button>
  );
}

function DialogNama({ judul, awal, label, onBatal, onSimpan }: { judul: string; awal: string; label: string; onBatal: () => void; onSimpan: (v: string) => Promise<void> }) {
  const [nilai, setNilai] = useState(awal);
  const [simpan, setSimpan] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
  async function kirim() {
    if (!nilai.trim()) return;
    setSimpan(true);
    try { await onSimpan(nilai.trim()); } finally { setSimpan(false); }
  }
  return (
    <div data-plain className="fixed inset-0 z-[95] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/50" onClick={onBatal} />
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
        className="relative z-10 w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl dark:bg-[#1E293B]">
        <p className="text-base font-extrabold text-slate-900 dark:text-white">{judul}</p>
        <label className="mt-4 block text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</label>
        <input ref={ref} value={nilai} maxLength={150} onChange={(e) => setNilai(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") kirim(); if (e.key === "Escape") onBatal(); }}
          className="mt-1.5 h-11 w-full rounded-xl border-0 bg-slate-100 px-3.5 text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF] dark:bg-slate-800 dark:text-slate-100" />
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onBatal} className="h-10 flex-1 rounded-xl bg-slate-100 text-sm font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200">Batal</button>
          <button type="button" data-keep-style onClick={kirim} disabled={simpan || !nilai.trim()}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-50" style={{ background: GRADIEN, color: "#FFFFFF" }}>
            {simpan && <Loader2 size={14} className="animate-spin" />}Simpan
          </button>
        </div>
      </motion.div>
    </div>
  );
}

type IsiFolder = { nama: string; pengumpulan: boolean; jenisPengumpulan: "BERKAS" | "LINK"; batas: string | null };

function DialogLink({ judulFolder, onBatal, onKirim }: { judulFolder: string; onBatal: () => void; onKirim: (v: { url: string; nama: string }) => Promise<void> }) {
  const [url, setUrl] = useState("");
  const [nama, setNama] = useState("");
  const [kirim, setKirim] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  const valid = /^(https?:\/\/)?[^\s/]+\.[^\s]+$/i.test(url.trim());
  async function proses() {
    if (!valid) return;
    setKirim(true);
    try { await onKirim({ url: url.trim(), nama: nama.trim() }); } finally { setKirim(false); }
  }
  return (
    <div data-plain className="fixed inset-0 z-[95] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-slate-950/50" onClick={onBatal} />
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-[#1E293B] sm:rounded-3xl">
        <div className="flex items-center gap-3 px-5 py-4" style={{ background: UNGU, color: "#FFFFFF" }}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)" }}><Link2 size={17} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-base font-extrabold" style={{ color: "#FFFFFF" }}>Kirim Link</p>
            {judulFolder && <p className="truncate text-[11.5px] font-semibold" style={{ color: "rgba(255,255,255,0.8)" }}>{judulFolder}</p>}
          </div>
          <button type="button" data-keep-style onClick={onBatal} aria-label="Tutup" className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}><X size={16} /></button>
        </div>
        <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">Link</label>
          <input ref={ref} value={url} type="url" inputMode="url" maxLength={1000} placeholder="https://youtube.com/live/..." onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") proses(); if (e.key === "Escape") onBatal(); }}
            className="mt-1.5 h-11 w-full rounded-xl border-0 bg-slate-100 px-3.5 text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF] dark:bg-slate-800 dark:text-slate-100" />
          {url.trim() && !valid && <p className="mt-1.5 text-[11.5px] font-semibold text-[#DC2626]">Link belum valid</p>}
          <label className="mt-4 block text-[11px] font-bold uppercase tracking-wider text-slate-400">Judul (opsional)</label>
          <input value={nama} maxLength={150} placeholder="Contoh: Live streaming kelompok 1" onChange={(e) => setNama(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") proses(); if (e.key === "Escape") onBatal(); }}
            className="mt-1.5 h-11 w-full rounded-xl border-0 bg-slate-100 px-3.5 text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF] dark:bg-slate-800 dark:text-slate-100" />
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={onBatal} className="h-10 flex-1 rounded-xl bg-slate-100 text-sm font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200">Batal</button>
            <button type="button" data-keep-style onClick={proses} disabled={kirim || !valid}
              className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-50" style={{ background: UNGU, color: "#FFFFFF" }}>
              {kirim && <Loader2 size={14} className="animate-spin" />}Kirim
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function DialogFolder({ judul, awal, onBatal, onSimpan }: { judul: string; awal: IsiFolder; onBatal: () => void; onSimpan: (v: IsiFolder) => Promise<void> }) {
  const [nama, setNama] = useState(awal.nama);
  const [izin, setIzin] = useState(awal.pengumpulan);
  const [jenis, setJenis] = useState<"BERKAS" | "LINK">(awal.jenisPengumpulan);
  const awalBatas = pisahBatas(awal.batas);
  const [pakaiBatas, setPakaiBatas] = useState(!!awal.batas);
  const [tgl, setTgl] = useState(awalBatas.tgl);
  const [jam, setJam] = useState(awalBatas.jam);
  const [simpan, setSimpan] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
  const valid = !!nama.trim() && (!izin || !pakaiBatas || !!tgl);
  async function kirim() {
    if (!valid) return;
    setSimpan(true);
    try {
      await onSimpan({ nama: nama.trim(), pengumpulan: izin, jenisPengumpulan: izin ? jenis : "BERKAS", batas: izin && pakaiBatas && tgl ? new Date(`${tgl}T${jam || "23:59"}:00+07:00`).toISOString() : null });
    } finally { setSimpan(false); }
  }
  const saklar = (aktif: boolean, ubah: () => void, label: string) => (
    <button type="button" role="switch" aria-checked={aktif} aria-label={label} onClick={ubah}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${aktif ? "bg-[#2962FF]" : "bg-slate-300 dark:bg-slate-600"}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${aktif ? "left-[1.375rem]" : "left-0.5"}`} />
    </button>
  );
  return (
    <div data-plain className="fixed inset-0 z-[95] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-slate-950/50" onClick={onBatal} />
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl dark:bg-[#1E293B] sm:rounded-3xl sm:pb-5">
        <p className="text-base font-extrabold text-slate-900 dark:text-white">{judul}</p>
        <label className="mt-4 block text-[11px] font-bold uppercase tracking-wider text-slate-400">Nama folder</label>
        <input ref={ref} value={nama} maxLength={150} onChange={(e) => setNama(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") kirim(); if (e.key === "Escape") onBatal(); }}
          className="mt-1.5 h-11 w-full rounded-xl border-0 bg-slate-100 px-3.5 text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF] dark:bg-slate-800 dark:text-slate-100" />

        <div className="mt-4 rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Users size={16} /></span>
            <p className="min-w-0 flex-1 text-sm font-bold text-slate-800 dark:text-slate-100">Izinkan siswa mengunggah</p>
            {saklar(izin, () => setIzin((v) => !v), "Izinkan siswa mengunggah")}
          </div>
          {izin && (
            <div className="mt-3 space-y-3">
              <div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">Yang dikumpulkan</p>
                <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl bg-white p-1 dark:bg-slate-800">
                  {([["BERKAS", "Berkas", CloudUpload], ["LINK", "Link", Link2]] as const).map(([k, label, Ikon]) => (
                    <button key={k} type="button" onClick={() => setJenis(k)} aria-pressed={jenis === k}
                      className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${jenis === k ? "bg-[#2962FF] text-white" : "text-slate-500 hover:text-[#A61B2E] dark:text-slate-300"}`}>
                      <Ikon size={14} />{label}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{jenis === "LINK" ? "Siswa mengirim link (misalnya YouTube atau Google Drive), bukan berkas. " : ""}Setiap siswa hanya melihat kiriman miliknya sendiri. Guru dan admin melihat semua kiriman.</p>
              <div className="flex items-center gap-3">
                <p className="min-w-0 flex-1 text-xs font-bold text-slate-700 dark:text-slate-200">Batas waktu</p>
                {saklar(pakaiBatas, () => setPakaiBatas((v) => !v), "Pakai batas waktu")}
              </div>
              {pakaiBatas && (
                <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-center gap-2">
                  <TanggalDMY value={tgl} onChange={setTgl} ariaLabel="Tanggal batas"
                    kelas="h-10 w-full rounded-xl bg-white pl-3 pr-1 text-sm font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-100" />
                  <div className="flex items-center gap-1.5">
                    <TimeInput24 value={jam} onChange={setJam} className="h-10 rounded-xl border-0 bg-white px-1 text-sm font-bold tabular-nums text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF] dark:bg-slate-800 dark:text-slate-100" />
                    <span className="shrink-0 text-[10.5px] font-bold text-slate-400">WIB</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onBatal} className="h-10 flex-1 rounded-xl bg-slate-100 text-sm font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200">Batal</button>
          <button type="button" data-keep-style onClick={kirim} disabled={simpan || !valid}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-50" style={{ background: GRADIEN, color: "#FFFFFF" }}>
            {simpan && <Loader2 size={14} className="animate-spin" />}Simpan
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function unggahSatu(file: File, folderId: string | null, onProgres: (p: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const fd = new FormData();
    fd.append("berkas", file);
    if (folderId) fd.append("folderId", folderId);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/berkas-penting");
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgres(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else {
        let pesan = xhr.status === 413 ? "Berkas terlalu besar untuk server" : xhr.status === 401 ? "Sesi berakhir, silakan masuk lagi" : `Gagal mengunggah (${xhr.status})`;
        try { const d = JSON.parse(xhr.responseText); pesan = Array.isArray(d?.message) ? d.message[0] : d?.message ?? pesan; } catch {}
        reject(new Error(pesan));
      }
    };
    xhr.onerror = () => reject(new Error("Koneksi terputus, periksa internet lalu coba lagi"));
    xhr.ontimeout = () => reject(new Error("Unggahan terlalu lama, coba lagi"));
    xhr.send(fd);
  });
}

export function DriveBerkasModal({ folderAwal, onClose, onBerubah }: { folderAwal?: string; onClose: () => void; onBerubah: () => void }) {
  const toast = useToast();
  const [folderId, setFolderId] = useState<string | null>(folderAwal ?? null);
  const [data, setData] = useState<Daftar | null>(null);
  const [loading, setLoading] = useState(true);
  const [cari, setCari] = useState("");
  const [siswaPilih, setSiswaAktif] = useState<string | null>(null);
  const [filterKelas, setFilterKelas] = useState("");
  const [cariAktif, setCariAktif] = useState("");
  const [tampilan, setTampilan] = useState<"grid" | "list">("grid");
  const [antrean, setAntrean] = useState<Antrean[]>([]);
  const [seret, setSeret] = useState(false);
  const [lihat, setLihat] = useState<BerkasItem | null>(null);
  const [dialog, setDialog] = useState<null | { jenis: "folder-baru" } | { jenis: "ubah-folder"; f: { id: string; nama: string; pengumpulan: boolean; jenisPengumpulan?: string; batas: string | null } } | { jenis: "ubah-berkas"; b: BerkasItem }>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dialogLink, setDialogLink] = useState(false);
  const tampilkan = (b: BerkasItem) => (b.link ? bukaLink(b.link) : setLihat(b));

  useEffect(() => {
    const t = setTimeout(() => setCariAktif(cari.trim()), 300);
    return () => clearTimeout(t);
  }, [cari]);

  const muat = useCallback(async () => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (cariAktif) qs.set("q", cariAktif);
    else if (folderId) qs.set("folderId", folderId);
    try {
      const res = await fetch(`/api/berkas-penting?${qs}`, { cache: "no-store" });
      const d = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(d?.message ?? "Gagal memuat berkas", "");
        if (res.status === 404) setFolderId(null);
        return;
      }
      setData(d);
    } catch {
      toast.error("Server tidak dapat dijangkau", "");
    } finally {
      setLoading(false);
    }
  }, [folderId, cariAktif]);

  useEffect(() => { muat(); }, [muat]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !dialog && !lihat) onClose(); };
    window.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", esc); };
  }, [dialog, lihat, onClose]);

  function buka(id: string | null) {
    setCari("");
    setCariAktif("");
    setSiswaAktif(null);
    setFilterKelas("");
    setFolderId(id);
  }

  async function unggah(files: FileList | File[]) {
    const daftar = Array.from(files);
    if (!daftar.length) return;
    const tujuan = folderId;
    const item: Antrean[] = daftar.map((f, i) => ({
      id: `${Date.now()}-${i}`,
      nama: f.name,
      progres: 0,
      status: f.size > MAKS ? "gagal" : "menunggu",
      pesan: f.size > MAKS ? "Melebihi 100 MB" : undefined,
    }));
    setAntrean((a) => [...item, ...a]);
    let berhasil = 0;
    for (let i = 0; i < daftar.length; i++) {
      if (item[i].status === "gagal") continue;
      const id = item[i].id;
      setAntrean((a) => a.map((x) => (x.id === id ? { ...x, status: "proses" } : x)));
      try {
        await unggahSatu(daftar[i], tujuan, (p) => setAntrean((a) => a.map((x) => (x.id === id ? { ...x, progres: p } : x))));
        berhasil++;
        setAntrean((a) => a.map((x) => (x.id === id ? { ...x, status: "selesai", progres: 100 } : x)));
      } catch (e) {
        setAntrean((a) => a.map((x) => (x.id === id ? { ...x, status: "gagal", pesan: (e as Error).message } : x)));
      }
    }
    if (berhasil > 0) {
      toast.success(`${berhasil} berkas terunggah`, "");
      muat();
      onBerubah();
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  async function kirimJson(url: string, method: string, body?: unknown) {
    const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    const d = await res.json().catch(() => null);
    if (!res.ok) throw new Error(Array.isArray(d?.message) ? d.message[0] : d?.message ?? "Gagal menyimpan");
    return d;
  }

  async function simpanFolder(v: IsiFolder) {
    if (!dialog || dialog.jenis === "ubah-berkas") return;
    try {
      if (dialog.jenis === "folder-baru") await kirimJson("/api/berkas-penting/folder", "POST", { ...v, parentId: folderId ?? undefined });
      else await kirimJson(`/api/berkas-penting/folder/${dialog.f.id}`, "PATCH", v);
      toast.success(dialog.jenis === "folder-baru" ? "Folder dibuat" : "Folder diperbarui", "");
      setDialog(null);
      muat();
      onBerubah();
    } catch (e) {
      toast.error((e as Error).message, "");
    }
  }

  async function kirimLink(v: { url: string; nama: string }) {
    try {
      await kirimJson("/api/berkas-penting/link", "POST", { folderId, url: v.url, nama: v.nama || undefined });
      toast.success("Link terkirim", "");
      setDialogLink(false);
      muat();
      onBerubah();
    } catch (e) {
      toast.error((e as Error).message, "");
    }
  }

  async function simpanDialog(nilai: string) {
    if (!dialog || dialog.jenis !== "ubah-berkas") return;
    try {
      await kirimJson(`/api/berkas-penting/${dialog.b.id}`, "PATCH", { nama: nilai });
      toast.success("Nama diperbarui", "");
      setDialog(null);
      muat();
      onBerubah();
    } catch (e) {
      toast.error((e as Error).message, "");
    }
  }

  async function hapusFolder(f: FolderItem) {
    if (!await toast.confirm("Hapus folder?", `"${f.nama}" beserta semua isinya (${f.jumlahBerkas} berkas, ${f.jumlahFolder} folder) akan dihapus permanen.`)) return;
    try {
      await kirimJson(`/api/berkas-penting/folder/${f.id}`, "DELETE");
      toast.success("Folder dihapus", "");
      muat();
      onBerubah();
    } catch (e) {
      toast.error((e as Error).message, "");
    }
  }

  async function hapusGrup(g: { nama: string; berkas: BerkasItem[] }) {
    const jumlah = g.berkas.length;
    if (!await toast.confirm(`Hapus kiriman ${g.nama}?`, `${jumlah} ${g.berkas.every((b) => b.link) ? "link" : "berkas"} milik ${g.nama} di folder ini akan dihapus permanen.`)) return;
    let gagal = 0;
    let pesan = "";
    for (const b of g.berkas) {
      try { await kirimJson(`/api/berkas-penting/${b.id}`, "DELETE"); } catch (e) { gagal++; pesan = (e as Error).message; }
    }
    if (gagal) toast.error(`${gagal} dari ${jumlah} gagal dihapus`, pesan);
    else toast.success(`Kiriman ${g.nama} dihapus`, "");
    setSiswaAktif(null);
    muat();
    onBerubah();
  }

  async function hapusBerkas(b: BerkasItem) {
    if (!await toast.confirm("Hapus berkas?", `"${b.nama}" akan dihapus permanen.`)) return;
    try {
      await kirimJson(`/api/berkas-penting/${b.id}`, "DELETE");
      toast.success("Berkas dihapus", "");
      muat();
      onBerubah();
    } catch (e) {
      toast.error((e as Error).message, "");
    }
  }

  const folders = data?.folders ?? [];
  const berkas = data?.berkas ?? [];
  const jejak = data?.jejak ?? [];
  const staf = !!data?.staf;
  const kelompokkan = staf && !cariAktif;
  const grupSiswa = (() => {
    if (!kelompokkan) return [];
    const m = new Map<string, { id: string; nama: string; kelas: string | null; berkas: BerkasItem[]; ukuran: number; terakhir: string }>();
    for (const b of berkas) {
      if (b.uploader?.role !== "SISWA") continue;
      const id = b.uploaderId ?? b.uploader.nama;
      const g = m.get(id) ?? { id, nama: b.uploader.nama, kelas: b.uploader.kelas, berkas: [], ukuran: 0, terakhir: b.createdAt };
      g.berkas.push(b);
      g.ukuran += b.ukuran;
      if (b.createdAt > g.terakhir) g.terakhir = b.createdAt;
      m.set(id, g);
    }
    return [...m.values()].sort((a, b) => (a.kelas ?? "").localeCompare(b.kelas ?? "", "id", { numeric: true }) || a.nama.localeCompare(b.nama, "id"));
  })();
  const daftarKelas = [...new Set(grupSiswa.map((g) => g.kelas ?? "Tanpa kelas"))];
  const grupTampil = filterKelas ? grupSiswa.filter((g) => (g.kelas ?? "Tanpa kelas") === filterKelas) : grupSiswa;
  const grupAktif = siswaPilih ? grupSiswa.find((g) => g.id === siswaPilih) ?? null : null;
  const siswaAktif = grupAktif?.id ?? null;
  const berkasTampil = siswaAktif ? grupAktif?.berkas ?? [] : kelompokkan ? berkas.filter((b) => b.uploader?.role !== "SISWA") : berkas;
  const kosong = !loading && (siswaAktif ? berkasTampil.length === 0 : folders.length === 0 && berkas.length === 0);
  const prosesAktif = antrean.some((a) => a.status === "proses" || a.status === "menunggu");
  const bolehUnggah = !cariAktif && !!data?.izin?.unggah;
  const bolehFolder = !cariAktif && !!data?.izin?.buatFolder;
  const bolehLink = !cariAktif && !!data?.izin?.link;
  const aktif = data?.folder ?? null;
  const modeLink = aktif?.pengumpulan && aktif.jenisPengumpulan === "LINK";
  const pengirim = grupSiswa.length;

  return (
    <div data-plain className="fixed inset-0 z-[80] flex items-end justify-center lg:items-center lg:p-6">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose} className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" />
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", damping: 26, stiffness: 320 }}
        onDragOver={bolehUnggah ? (e) => { e.preventDefault(); setSeret(true); } : undefined}
        onDragLeave={bolehUnggah ? (e) => { if (e.currentTarget === e.target) setSeret(false); } : undefined}
        onDrop={bolehUnggah ? (e) => { e.preventDefault(); setSeret(false); if (e.dataTransfer.files?.length) unggah(e.dataTransfer.files); } : undefined}
        className="relative z-10 flex h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-t-[28px] bg-slate-100 shadow-2xl dark:bg-slate-900 lg:h-[86dvh] lg:rounded-[28px]">

        <div className="relative shrink-0 overflow-hidden px-5 pb-4 pt-5 lg:px-6" style={{ background: GRADIEN, color: "#FFFFFF" }}>
          <span className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
          <div className="relative flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: "rgba(255,255,255,0.16)" }}><HardDrive size={20} /></span>
            <p className="min-w-0 flex-1 truncate text-lg font-extrabold" style={{ color: "#FFFFFF" }}>Berkas Penting</p>
            <button type="button" data-keep-style onClick={onClose} aria-label="Tutup" className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}><X size={18} /></button>
          </div>
          <div className="relative mt-4 flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "rgba(255,255,255,0.75)" }} />
              <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari berkas atau folder..."
                className="h-10 w-full rounded-xl border-0 pl-10 pr-3 text-sm font-semibold outline-none placeholder:text-white/70 focus:ring-2 focus:ring-white/40"
                style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }} />
            </div>
            <div className="flex items-center gap-2">
              <div className="flex rounded-xl p-1" style={{ background: "rgba(255,255,255,0.16)" }}>
                {([["grid", LayoutGrid], ["list", List]] as const).map(([k, Ikon]) => (
                  <button key={k} type="button" data-keep-style onClick={() => setTampilan(k)} aria-label={k === "grid" ? "Tampilan kisi" : "Tampilan daftar"}
                    className="flex h-8 w-9 items-center justify-center rounded-lg"
                    style={tampilan === k ? { background: "rgba(255,255,255,0.96)", color: "#A61B2E" } : { color: "#FFFFFF" }}>
                    <Ikon size={15} />
                  </button>
                ))}
              </div>
              {bolehFolder && (
                <button type="button" data-keep-style onClick={() => setDialog({ jenis: "folder-baru" })}
                  className="flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
                  <FolderPlus size={15} /> Folder Baru
                </button>
              )}
              {bolehLink && (
                <button type="button" data-keep-style onClick={() => setDialogLink(true)}
                  className="flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>
                  <Link2 size={15} /> Kirim Link
                </button>
              )}
              {bolehUnggah && (
                <button type="button" data-keep-style onClick={() => inputRef.current?.click()}
                  className="flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold" style={bolehLink ? { background: "rgba(255,255,255,0.16)", color: "#FFFFFF" } : { background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>
                  <CloudUpload size={15} /> Unggah
                </button>
              )}
              <input ref={inputRef} type="file" multiple accept={EKSTENSI} className="hidden" onChange={(e) => e.target.files && unggah(e.target.files)} />
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 overflow-x-auto bg-white px-5 py-3 text-sm [scrollbar-width:none] dark:bg-[#1E293B] lg:px-6 [&::-webkit-scrollbar]:hidden">
          {cariAktif ? (
            <p className="truncate font-bold text-slate-700 dark:text-slate-200">Hasil pencarian &ldquo;{cariAktif}&rdquo;</p>
          ) : (
            <>
              <button type="button" onClick={() => buka(null)}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 font-bold ${jejak.length === 0 ? "text-slate-900 dark:text-white" : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"}`}>
                <HardDrive size={14} className="text-[#2962FF]" /> Semua Berkas
              </button>
              {jejak.map((j, i) => (
                <span key={j.id} className="flex shrink-0 items-center gap-1">
                  <ChevronRight size={14} className="text-slate-300" />
                  <button type="button" onClick={() => buka(j.id)}
                    className={`max-w-[12rem] truncate rounded-lg px-2 py-1 font-bold ${i === jejak.length - 1 ? "text-slate-900 dark:text-white" : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"}`}>
                    {j.nama}
                  </button>
                </span>
              ))}
              {siswaAktif && (
                <span className="flex shrink-0 items-center gap-1">
                  <ChevronRight size={14} className="text-slate-300" />
                  <span className="flex max-w-[14rem] items-center gap-1.5 truncate rounded-lg px-2 py-1 font-bold text-slate-900 dark:text-white">
                    <UserRound size={13} className="shrink-0 text-[#2962FF]" /><span className="truncate">{grupAktif?.nama ?? "Siswa"}</span>
                  </span>
                </span>
              )}
            </>
          )}
        </div>

        <div className="relative min-h-0 flex-1 overflow-y-auto px-5 py-5 lg:px-6">
          {!cariAktif && !siswaAktif && aktif && (aktif.pengumpulan || aktif.bisaKelola) && (
            <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3.5 shadow-sm dark:bg-[#1E293B]">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${aktif.pengumpulan && !aktif.ditutup ? "bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"}`}>
                {aktif.pengumpulan && !aktif.ditutup ? <Users size={18} /> : <Lock size={18} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {!aktif.pengumpulan ? "Siswa tidak bisa mengunggah di folder ini" : aktif.ditutup ? "Pengumpulan siswa sudah ditutup" : modeLink ? (staf ? "Siswa mengumpulkan link di folder ini" : "Kirim link kamu di folder ini") : staf ? "Siswa diizinkan mengunggah" : "Kamu bisa mengunggah berkas di folder ini"}
                </p>
                {aktif.pengumpulan && (
                  <p className="mt-0.5 text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                    {aktif.batas ? `Batas ${fmtBatas(aktif.batas)}` : "Tanpa batas waktu"}
                    {staf ? ` · ${pengirim} siswa sudah ${modeLink ? "mengirim" : "mengunggah"}` : ` · ${berkas.filter((b) => b.milikSaya).length} ${modeLink ? "link" : "berkas"} milikmu`}
                  </p>
                )}
              </div>
              {aktif.bisaKelola && (
                <button type="button" onClick={() => setDialog({ jenis: "ubah-folder", f: aktif })}
                  className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#2962FF]/10 px-3 text-xs font-bold text-[#1745B0] hover:bg-[#2962FF]/20 dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
                  <Settings2 size={14} /> Atur Izin
                </button>
              )}
            </div>
          )}
          {antrean.length > 0 && (
            <div className="mb-5 rounded-2xl bg-white p-4 shadow-sm dark:bg-[#1E293B]">
              <div className="mb-3 flex items-center gap-2">
                <CloudUpload size={15} className="text-[#2962FF]" />
                <p className="min-w-0 flex-1 text-sm font-extrabold text-slate-900 dark:text-white">Unggahan</p>
                {!prosesAktif && (
                  <button type="button" onClick={() => setAntrean([])} className="text-xs font-bold text-slate-400 hover:text-[#A61B2E]">Tutup</button>
                )}
              </div>
              <div className="max-h-40 space-y-2 overflow-y-auto">
                {antrean.map((a) => (
                  <div key={a.id}>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="min-w-0 flex-1 truncate font-semibold text-slate-700 dark:text-slate-200">{a.nama}</span>
                      <span className={`shrink-0 font-bold ${a.status === "gagal" ? "text-[#DC2626]" : a.status === "selesai" ? "text-[#16A34A]" : "text-[#A61B2E] dark:text-[#F5A3AE]"}`}>
                        {a.status === "gagal" ? a.pesan ?? "Gagal" : a.status === "selesai" ? "Selesai" : a.status === "menunggu" ? "Menunggu" : `${a.progres}%`}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                      <div className="h-full rounded-full transition-all" style={{ width: `${a.status === "gagal" ? 100 : a.progres}%`, background: a.status === "gagal" ? "#FCA5A5" : GRADIEN }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {loading && !data ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: 10 }).map((_, i) => <div key={i} className="h-40 animate-pulse rounded-2xl bg-white dark:bg-[#1E293B]" />)}
            </div>
          ) : kosong ? (
            <div className="flex h-full min-h-[18rem] flex-col items-center justify-center gap-3 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
                {cariAktif ? <Search size={26} /> : <FolderOpen size={28} />}
              </span>
              <p className="text-base font-extrabold text-slate-900 dark:text-white">{cariAktif ? "Tidak ada hasil" : "Folder ini masih kosong"}</p>
              {(bolehUnggah || bolehFolder || bolehLink) && (
                <>
                  {bolehLink && <p className="max-w-xs text-xs text-slate-500 dark:text-slate-400">Folder ini mengumpulkan link, bukan berkas.</p>}
                  {bolehUnggah && !bolehLink && <p className="max-w-xs text-xs text-slate-500 dark:text-slate-400">Seret berkas ke sini atau klik tombol di bawah.</p>}
                  <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                    {bolehFolder && (
                      <button type="button" onClick={() => setDialog({ jenis: "folder-baru" })}
                        className="flex h-10 items-center gap-2 rounded-xl bg-[#2962FF]/10 px-4 text-xs font-bold text-[#1745B0] hover:bg-[#2962FF]/20 dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
                        <FolderPlus size={15} /> Folder Baru
                      </button>
                    )}
                    {bolehLink && (
                      <button type="button" data-keep-style onClick={() => setDialogLink(true)}
                        className="flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold" style={{ background: UNGU, color: "#FFFFFF" }}>
                        <Link2 size={15} /> Kirim Link
                      </button>
                    )}
                    {bolehUnggah && !bolehLink && (
                      <button type="button" data-keep-style onClick={() => inputRef.current?.click()}
                        className="flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold" style={{ background: GRADIEN, color: "#FFFFFF" }}>
                        <CloudUpload size={15} /> Unggah Berkas
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className={`space-y-6 transition-opacity ${loading ? "opacity-60" : ""}`}>
              {siswaAktif && grupAktif && (
                <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-sm dark:bg-[#1E293B]">
                  <button type="button" onClick={() => setSiswaAktif(null)} aria-label="Kembali"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:bg-[#2962FF]/10 hover:text-[#1745B0] dark:hover:text-[#93C5FD] dark:bg-slate-800 dark:text-slate-300">
                    <ChevronRight size={16} className="rotate-180" />
                  </button>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><UserRound size={18} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">{grupAktif.nama}</p>
                    <p className="truncate text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">{grupAktif.kelas ?? "Tanpa kelas"} · {labelIsi(grupAktif.berkas, grupAktif.ukuran)}</p>
                  </div>
                  {grupAktif.berkas.length > 0 && grupAktif.berkas.every((b) => b.bisaHapus) && (
                    <button type="button" onClick={() => hapusGrup(grupAktif)}
                      className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#DC2626]/10 px-3 text-xs font-bold text-[#DC2626] hover:bg-[#DC2626]/20 dark:bg-[#DC2626]/20 dark:text-[#FCA5A5]">
                      <Trash2 size={14} /> Hapus Semua
                    </button>
                  )}
                </div>
              )}

              {!siswaAktif && grupSiswa.length > 0 && (
                <section>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <p className="mr-1 text-xs font-extrabold uppercase tracking-wider text-slate-400">Unggahan Siswa · {grupSiswa.length}</p>
                    {daftarKelas.length > 1 && ["", ...daftarKelas].map((k) => (
                      <button key={k || "semua"} type="button" onClick={() => setFilterKelas(k)}
                        className={`h-7 rounded-full px-3 text-[11px] font-bold transition-colors ${filterKelas === k ? "bg-[#2962FF] text-white" : "bg-white text-slate-500 hover:text-[#A61B2E] dark:bg-[#1E293B] dark:text-slate-300"}`}>
                        {k || "Semua"}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {grupTampil.map((g) => (
                      <div key={g.id} role="button" tabIndex={0} onClick={() => setSiswaAktif(g.id)} onKeyDown={(e) => { if (e.key === "Enter") setSiswaAktif(g.id); }}
                        className="flex min-w-0 cursor-pointer items-center gap-3 rounded-2xl bg-white px-3.5 py-3 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-14px_rgba(166,27,46,0.5)] dark:bg-[#1E293B]">
                        <Folder size={26} className="shrink-0 text-[#2962FF]" fill="currentColor" fillOpacity={0.2} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-slate-800 dark:text-slate-100" title={g.nama}>{g.nama}</span>
                          <span className="block truncate text-[11px] font-semibold text-slate-400">{g.kelas ?? "Tanpa kelas"} · {labelIsi(g.berkas, g.ukuran)}</span>
                        </span>
                        {g.berkas.every((b) => b.bisaHapus) && (
                          <button type="button" aria-label={`Hapus kiriman ${g.nama}`} title="Hapus" onClick={(e) => { e.stopPropagation(); hapusGrup(g); }}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-[#DC2626]/10 hover:text-[#DC2626]"><Trash2 size={14} /></button>
                        )}
                        <ChevronRight size={15} className="shrink-0 text-slate-300" />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {!siswaAktif && (folders.length > 0 || bolehFolder) && (
                <section>
                  <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-400">Folder</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {folders.map((f) => (
                      <div key={f.id} role="button" tabIndex={0} onClick={() => buka(f.id)} onKeyDown={(e) => { if (e.key === "Enter") buka(f.id); }}
                        className="group relative flex cursor-pointer items-center gap-3 rounded-2xl bg-white px-3.5 py-3 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-14px_rgba(166,27,46,0.5)] dark:bg-[#1E293B]">
                        <Folder size={26} className="shrink-0 text-[#2962FF]" fill="currentColor" fillOpacity={0.2} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100" title={f.nama}>{f.nama}</p>
                          <p className="truncate text-[11px] font-semibold text-slate-400">{f.jumlahBerkas} {f.pengumpulan && f.jenisPengumpulan === "LINK" ? "link" : "berkas"}{f.jumlahFolder > 0 ? ` · ${f.jumlahFolder} folder` : ""}{f.pengumpulan && f.jumlahPengirim !== undefined ? ` · ${f.jumlahPengirim} siswa` : ""}</p>
                          {f.pengumpulan && <div className="mt-1"><LencanaIzin f={f} kecil /></div>}
                        </div>
                        {f.bisaKelola && (
                          <div className="flex shrink-0 gap-1 opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100">
                            <button type="button" aria-label="Ganti nama" onClick={(e) => { e.stopPropagation(); setDialog({ jenis: "ubah-folder", f }); }}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-[#2962FF]/10 hover:text-[#1745B0]"><Pencil size={13} /></button>
                            <button type="button" aria-label="Hapus folder" onClick={(e) => { e.stopPropagation(); hapusFolder(f); }}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-[#DC2626]/10 hover:text-[#DC2626]"><Trash2 size={13} /></button>
                          </div>
                        )}
                      </div>
                    ))}
                    {bolehFolder && (
                      <button type="button" onClick={() => setDialog({ jenis: "folder-baru" })}
                        className="flex items-center gap-3 rounded-2xl bg-[#2962FF]/[0.06] px-3.5 py-3 text-left text-[#1745B0] transition-colors hover:bg-[#2962FF]/12 dark:bg-[#2962FF]/15 dark:text-[#93C5FD] dark:hover:bg-[#2962FF]/25">
                        <FolderPlus size={24} className="shrink-0" />
                        <span className="text-sm font-bold">Folder baru</span>
                      </button>
                    )}
                  </div>
                </section>
              )}

              {berkasTampil.length > 0 && (
                <section>
                  <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-400">{siswaAktif ? (modeLink ? "Link" : "Berkas") : aktif?.pengumpulan && !staf ? (modeLink ? "Link Saya" : "Berkas Saya") : grupSiswa.length ? "Berkas Guru / Admin" : "Berkas"}</p>
                  {tampilan === "grid" ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                      {berkasTampil.map((b) => {
                        const g = gayaBerkas(b.ext);
                        return (
                          <div key={b.id} className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-14px_rgba(166,27,46,0.5)] dark:bg-[#1E293B]">
                            <div className="relative flex h-28 items-center justify-center" style={{ background: `${g.warna}12` }}>
                              <button type="button" onClick={() => tampilkan(b)} aria-label={`Lihat ${b.nama}`} className="absolute inset-0 flex items-center justify-center">
                                <g.ikon size={40} style={{ color: g.warna }} />
                              </button>
                              <span className="absolute left-2.5 top-2.5 rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase" style={{ background: `${g.warna}22`, color: g.warna }}>{b.ext || "file"}</span>
                              {b.bisaHapus && (
                                <div className="absolute right-2 top-2 flex gap-1 opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100">
                                  <button type="button" aria-label="Ganti nama" onClick={() => setDialog({ jenis: "ubah-berkas", b })}
                                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/90 text-slate-500 shadow-sm hover:text-[#A61B2E] dark:bg-slate-800/90 dark:text-slate-300"><Pencil size={12} /></button>
                                  <button type="button" aria-label="Hapus berkas" onClick={() => hapusBerkas(b)}
                                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/90 text-slate-500 shadow-sm hover:text-[#DC2626] dark:bg-slate-800/90 dark:text-slate-300"><Trash2 size={12} /></button>
                                </div>
                              )}
                            </div>
                            <div className="flex flex-1 flex-col p-3">
                              <button type="button" onClick={() => tampilkan(b)} className="line-clamp-2 text-left text-[13px] font-bold leading-snug text-slate-800 hover:text-[#A61B2E] dark:text-slate-100" title={b.nama}>{b.nama}</button>
                              <p className="mt-1 text-[11px] font-semibold text-slate-400">{infoUkuran(b)} · {fmtTanggal(b.createdAt)}</p>
                              {staf && !siswaAktif && b.uploader?.role === "SISWA" && <p className="mt-0.5 flex items-center gap-1 truncate text-[10.5px] font-bold text-[#A61B2E] dark:text-[#F5A3AE]"><UserRound size={10} className="shrink-0" /><span className="truncate">{b.uploader.nama}{b.uploader.kelas ? ` · ${b.uploader.kelas}` : ""}</span></p>}
                              {b.link && <a href={b.link} target="_blank" rel="noopener noreferrer" title={b.link} className="mt-0.5 block truncate text-[10.5px] font-semibold text-[#2563EB] hover:underline dark:text-[#93C5FD]">{b.link}</a>}
                              {cariAktif && b.folder && <p className="mt-0.5 flex items-center gap-1 truncate text-[10.5px] font-semibold text-[#A61B2E] dark:text-[#F5A3AE]"><Folder size={10} />{b.folder.nama}</p>}
                              {b.link ? (
                                <div className="mt-auto pt-2.5">
                                  <a href={b.link} target="_blank" rel="noopener noreferrer"
                                    className="flex h-8 items-center justify-center gap-1.5 rounded-xl text-xs font-bold" style={{ background: "#2563EB", color: "#FFFFFF" }}>
                                    <ExternalLink size={13} /> Buka Link
                                  </a>
                                </div>
                              ) : (
                                <div className="mt-auto grid grid-cols-[minmax(0,1fr)_auto] gap-1.5 pt-2.5">
                                  <button type="button" onClick={() => tampilkan(b)}
                                    className="flex h-8 items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-white" style={{ background: GRADIEN }}>
                                    <Eye size={13} /> Lihat
                                  </button>
                                  <a href={urlUnduh(b.id)} download aria-label="Unduh" title="Unduh"
                                    className="flex h-8 w-9 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] transition-colors hover:bg-[#2962FF]/20 dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
                                    <Download size={13} />
                                  </a>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded-2xl bg-white shadow-sm dark:bg-[#1E293B]">
                      <div className="hidden grid-cols-[minmax(0,1fr)_7rem_8rem_5rem_auto] gap-3 border-b border-slate-100 px-4 py-2.5 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 dark:border-slate-700/60 lg:grid">
                        <span>Nama</span><span>Ukuran</span><span>Diunggah</span><span>Unduhan</span><span className="w-[9rem]" />
                      </div>
                      {berkasTampil.map((b) => (
                        <div key={b.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 lg:grid-cols-[minmax(0,1fr)_7rem_8rem_5rem_auto]">
                          <div className="flex min-w-0 items-center gap-3">
                            <IkonBerkas ext={b.ext} />
                            <div className="min-w-0">
                              <button type="button" onClick={() => tampilkan(b)} className="block max-w-full truncate text-left text-sm font-bold text-slate-800 hover:text-[#A61B2E] dark:text-slate-100" title={b.nama}>{b.nama}</button>
                              <p className="truncate text-[11px] font-semibold text-slate-400 lg:hidden">{infoUkuran(b)} · {fmtTanggal(b.createdAt)}</p>
                              {staf && !siswaAktif && b.uploader?.role === "SISWA" && <p className="truncate text-[10.5px] font-bold text-[#A61B2E] dark:text-[#F5A3AE]">{b.uploader.nama}{b.uploader.kelas ? ` · ${b.uploader.kelas}` : ""}</p>}
                              {b.link && <a href={b.link} target="_blank" rel="noopener noreferrer" className="block truncate text-[10.5px] font-semibold text-[#2563EB] hover:underline dark:text-[#93C5FD]">{b.link}</a>}
                              {cariAktif && b.folder && <p className="hidden truncate text-[10.5px] font-semibold text-[#A61B2E] dark:text-[#F5A3AE] lg:block">{b.folder.nama}</p>}
                            </div>
                          </div>
                          <span className="hidden text-xs font-semibold text-slate-500 dark:text-slate-400 lg:block">{infoUkuran(b)}</span>
                          <span className="hidden text-xs font-semibold text-slate-500 dark:text-slate-400 lg:block">{fmtTanggal(b.createdAt)}</span>
                          <span className="hidden text-xs font-semibold text-slate-500 dark:text-slate-400 lg:block">{b.link ? "-" : `${b.unduhan}×`}</span>
                          <div className="flex w-auto items-center justify-end gap-1 lg:w-[9rem]">
                            {b.bisaHapus && (
                              <>
                                <button type="button" aria-label="Ganti nama" onClick={() => setDialog({ jenis: "ubah-berkas", b })}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-[#2962FF]/10 hover:text-[#1745B0]"><Pencil size={13} /></button>
                                <button type="button" aria-label="Hapus berkas" onClick={() => hapusBerkas(b)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-[#DC2626]/10 hover:text-[#DC2626]"><Trash2 size={13} /></button>
                              </>
                            )}
                            {!b.link && (
                              <button type="button" onClick={() => tampilkan(b)} aria-label="Lihat" title="Lihat"
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] hover:bg-[#2962FF]/20 dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Eye size={14} /></button>
                            )}
                            <TombolUnduh b={b} kecil />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          <AnimatePresence>
            {seret && bolehUnggah && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="pointer-events-none absolute inset-3 flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-[#2962FF] bg-[#2962FF]/10 backdrop-blur-[2px]">
                <CloudUpload size={36} className="text-[#A61B2E]" />
                <p className="text-sm font-extrabold text-[#1745B0] dark:text-[#BFDBFE]">Lepaskan untuk mengunggah{jejak.length ? ` ke ${jejak[jejak.length - 1].nama}` : ""}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      {lihat && (
        <PratinjauBerkas berkas={lihat} onClose={() => setLihat(null)}
          keterangan={[fmtUkuran(lihat.ukuran), fmtTanggal(lihat.createdAt), lihat.uploader?.role === "SISWA" ? `${lihat.uploader.nama}${lihat.uploader.kelas ? ` · ${lihat.uploader.kelas}` : ""}` : ""].filter(Boolean).join(" · ")} />
      )}
      {dialog?.jenis === "ubah-berkas" && (
        <DialogNama judul="Ganti Nama Berkas" label="Nama berkas" awal={dialog.b.nama} onBatal={() => setDialog(null)} onSimpan={simpanDialog} />
      )}
      {dialog && dialog.jenis !== "ubah-berkas" && (
        <DialogFolder
          judul={dialog.jenis === "folder-baru" ? "Folder Baru" : "Atur Folder"}
          awal={dialog.jenis === "folder-baru" ? { nama: "", pengumpulan: false, jenisPengumpulan: "BERKAS", batas: null } : { nama: dialog.f.nama, pengumpulan: dialog.f.pengumpulan, jenisPengumpulan: dialog.f.jenisPengumpulan === "LINK" ? "LINK" : "BERKAS", batas: dialog.f.batas }}
          onBatal={() => setDialog(null)} onSimpan={simpanFolder} />
      )}
      {dialogLink && (
        <DialogLink judulFolder={aktif?.nama ?? ""} onBatal={() => setDialogLink(false)} onKirim={kirimLink} />
      )}
    </div>
  );
}
