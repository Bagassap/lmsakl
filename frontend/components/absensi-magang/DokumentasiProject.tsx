"use client";

import { tglDMY } from "@/lib/tanggal";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Camera, ChevronLeft, ChevronRight, Clock, FileSpreadsheet, FileText, ImageIcon, Loader2, NotebookPen, Search, Send, Trash2, X } from "lucide-react";
import { Portal } from "@/components/shared/Portal";
import { Avatar } from "@/components/shared/Avatar";
import { useToast } from "@/components/shared/ToastSystem";
import { resolveMediaSrc } from "@/lib/media";
import { compressImage, readAsDataUrl, describePhotoError } from "@/lib/compressImage";
import { namaSiswa } from "@/lib/nama";
import { warnaInisial } from "@/lib/inisial";

const GRADIEN = "linear-gradient(135deg, #A61B2E 0%, #D7263D 45%, #F0566A 100%)";
const KARTU = "rounded-3xl bg-white p-4 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B] lg:p-5";

type ItemDok = { id: string; tanggal: string; waktuKirim: string; foto: string; deskripsi: string };

export type DataMinggu = {
  siswa: { id: string; nama: string; nis: string; kelas: string | null };
  tempatMagang: { namaTempat: string } | null;
  guruPembimbing: { nama: string; nip: string | null } | null;
  tanggalList: string[];
  items: Record<string, ItemDok | null>;
  libur?: string[];
  keterangan?: Record<string, string>;
};

type DataSaya = {
  hasPenempatan: boolean;
  jendela?: { buka: boolean; label: string; tanggal: string; bebas: boolean; libur?: boolean; pesan?: string | null };
  hariIni?: ItemDok | null;
  minggu?: DataMinggu;
};

export function geserTanggal(t: string, hari: number) {
  const d = new Date(`${t}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + hari);
  return d.toISOString().slice(0, 10);
}

function fmt(t: string, opsi: Intl.DateTimeFormatOptions) {
  return new Date(`${t}T00:00:00Z`).toLocaleDateString("id-ID", { ...opsi, timeZone: "UTC" });
}

export function labelMinggu(list: string[]) {
  if (list.length === 0) return "";
  return `${tglDMY(list[0])} – ${tglDMY(list[list.length - 1])}`;
}

function useUnduh() {
  const toast = useToast();
  const [proses, setProses] = useState<"pdf" | "excel" | null>(null);
  const unduh = useCallback(async (jenis: "pdf" | "excel", params: URLSearchParams) => {
    setProses(jenis);
    try {
      const res = await fetch(`/api/magang/dokumentasi/export-${jenis}?${params}`, { cache: "no-store" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        toast.error("Gagal mengunduh", data?.message ?? "Coba lagi beberapa saat lagi");
        return;
      }
      const blob = await res.blob();
      const nama = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? `DokumentasiPKL.${jenis === "pdf" ? "pdf" : "xlsx"}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nama;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      toast.error("Gagal mengunduh", "Periksa koneksi internet Anda");
    } finally {
      setProses(null);
    }
  }, [toast]);
  return { proses, unduh };
}

function TombolUnduh({ params, kecil, pdfSaja }: { params: URLSearchParams; kecil?: boolean; pdfSaja?: boolean }) {
  const { proses, unduh } = useUnduh();
  const kelas = kecil ? "h-9 px-3 text-[11px]" : "h-10 px-4 text-xs";
  return (
    <div className="flex gap-2">
      <button type="button" data-keep-style onClick={() => unduh("pdf", params)} disabled={!!proses}
        className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl font-bold text-white disabled:opacity-60 ${kelas}`} style={{ background: GRADIEN }}>
        {proses === "pdf" ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}PDF
      </button>
      {!pdfSaja && (
        <button type="button" data-keep-style onClick={() => unduh("excel", params)} disabled={!!proses}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2962FF]/10 font-bold text-[#1745B0] disabled:opacity-60 dark:bg-[#2962FF]/25 dark:text-[#BFDBFE] ${kelas}`}>
          {proses === "excel" ? <Loader2 size={14} className="animate-spin" /> : <FileSpreadsheet size={14} />}Excel
        </button>
      )}
    </div>
  );
}

const LAPIS = "bg-white shadow-[0_2px_10px_-4px_rgba(15,23,42,0.15)] dark:bg-slate-800 lg:bg-slate-50 lg:shadow-none lg:dark:bg-slate-900/60";

export function NavMinggu({ list, onGeser, bolehMaju = true, lapis }: { list: string[]; onGeser: (arah: -1 | 1) => void; bolehMaju?: boolean; lapis?: boolean }) {
  return (
    <div className={`flex items-center gap-2 rounded-2xl p-1.5 ${lapis ? LAPIS : "bg-slate-50 dark:bg-slate-900/60"}`}>
      <button type="button" data-keep-style onClick={() => onGeser(-1)} aria-label="Minggu sebelumnya"
        className={`flex h-8 w-8 items-center justify-center rounded-xl text-slate-600 shadow-sm dark:text-slate-300 ${lapis ? "bg-[#2962FF]/10 text-[#1745B0] shadow-none dark:bg-[#2962FF]/25 dark:text-[#93C5FD] lg:bg-white lg:text-slate-600 lg:shadow-sm lg:dark:bg-slate-800 lg:dark:text-slate-300" : "bg-white dark:bg-slate-800"}`}><ChevronLeft size={15} /></button>
      <p className="min-w-0 flex-1 truncate text-center text-xs font-extrabold tabular-nums text-slate-700 dark:text-slate-200">{labelMinggu(list)}</p>
      <button type="button" data-keep-style onClick={() => onGeser(1)} disabled={!bolehMaju} aria-label="Minggu berikutnya"
        className={`flex h-8 w-8 items-center justify-center rounded-xl text-slate-600 shadow-sm disabled:opacity-40 dark:text-slate-300 ${lapis ? "bg-[#2962FF]/10 text-[#1745B0] shadow-none dark:bg-[#2962FF]/25 dark:text-[#93C5FD] lg:bg-white lg:text-slate-600 lg:shadow-sm lg:dark:bg-slate-800 lg:dark:text-slate-300" : "bg-white dark:bg-slate-800"}`}><ChevronRight size={15} /></button>
    </div>
  );
}

export function DaftarMingguDokumentasi({ data, onHapus, menghapus, lapis }: { data: DataMinggu; onHapus?: (tanggal: string) => void; menghapus?: string | null; lapis?: boolean }) {
  const [foto, setFoto] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      {data.tanggalList.map((t) => {
        const item = data.items[t];
        return (
          <div key={t} className={`flex gap-2.5 rounded-2xl p-2.5 lg:gap-3 ${lapis ? LAPIS : "bg-slate-50 dark:bg-slate-900/60"}`}>
            <div className="w-11 shrink-0 text-center lg:w-14">
              <p className="text-[10.5px] font-bold uppercase text-slate-500 dark:text-slate-400">{fmt(t, { weekday: "short" })}</p>
              <p className="text-base font-extrabold leading-tight text-slate-900 dark:text-white lg:text-lg">{fmt(t, { day: "numeric" })}</p>
              <p className="text-[10px] font-semibold text-slate-400">{fmt(t, { month: "short" })}</p>
            </div>
            {item ? (
              <>
                <button type="button" data-keep-style onClick={() => setFoto(resolveMediaSrc(item.foto) ?? null)}
                  className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-700 lg:h-16 lg:w-16" aria-label="Lihat foto dokumentasi">
                  <img src={resolveMediaSrc(item.foto) ?? ""} alt="" className="h-full w-full object-cover" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-3 text-[11.5px] font-medium leading-relaxed text-slate-700 dark:text-slate-200 lg:text-xs">{item.deskripsi}</p>
                  <p className="mt-1 flex items-center gap-1 text-[10.5px] font-bold text-[#A61B2E] dark:text-[#F5A3AE]"><Clock size={10} />{item.waktuKirim} WIB</p>
                </div>
                {onHapus && (
                  <button type="button" data-keep-style onClick={() => onHapus(t)} disabled={!!menghapus} aria-label="Hapus dokumentasi" title="Hapus dokumentasi"
                    className="flex h-8 w-8 shrink-0 items-center justify-center self-center rounded-xl bg-rose-50 text-rose-500 hover:bg-rose-100 disabled:opacity-50 dark:bg-rose-500/15 dark:text-rose-300">
                    {menghapus === item.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  </button>
                )}
              </>
            ) : (
              <p className="flex flex-1 items-center text-[11.5px] font-semibold text-slate-400 lg:text-xs">{data.libur?.includes(t) ? data.keterangan?.[t] ?? "Libur" : "Belum ada dokumentasi"}</p>
            )}
          </div>
        );
      })}
      {foto && (
        <Portal>
          <div data-plain className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/85 p-4" onClick={() => setFoto(null)}>
            <img src={foto} alt="Foto dokumentasi" className="max-h-full max-w-full rounded-2xl object-contain" />
            <button type="button" aria-label="Tutup" className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl text-white" style={{ background: "rgba(255,255,255,0.16)" }}>
              <X size={18} />
            </button>
          </div>
        </Portal>
      )}
    </div>
  );
}

export type StatusDokumentasiSaya = { terkirim: string | null; buka: boolean; label: string; libur: boolean };

export function DokumentasiProjectSiswa({ onStatus, penuh = false }: { onStatus?: (s: StatusDokumentasiSaya) => void; penuh?: boolean }) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const galeriRef = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<DataSaya | null>(null);
  const [minggu, setMinggu] = useState<DataMinggu | null>(null);
  const [acuan, setAcuan] = useState<string | null>(null);
  const [deskripsi, setDeskripsi] = useState("");
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [kompres, setKompres] = useState(false);
  const [kirim, setKirim] = useState(false);
  const [ubah, setUbah] = useState(false);

  const muat = useCallback(async () => {
    const res = await fetch("/api/magang/dokumentasi/saya", { cache: "no-store" });
    const d: DataSaya | null = await res.json().catch(() => null);
    if (!res.ok || !d) return;
    setData(d);
    if (d.jendela) onStatus?.({ terkirim: d.hariIni?.waktuKirim ?? null, buka: d.jendela.buka, label: d.jendela.bebas ? "Jam bebas" : d.jendela.label, libur: !!d.jendela.libur });
    setMinggu(d.minggu ?? null);
    setAcuan(d.jendela?.tanggal ?? null);
  }, [onStatus]);

  useEffect(() => { muat(); }, [muat]);

  async function geser(arah: -1 | 1) {
    if (!acuan) return;
    const baru = geserTanggal(acuan, arah * 7);
    setAcuan(baru);
    const res = await fetch(`/api/magang/dokumentasi/minggu?tanggal=${baru}`, { cache: "no-store" });
    const d = await res.json().catch(() => null);
    if (res.ok && d) setMinggu(d);
  }

  async function pilihFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setKompres(true);
    try {
      const c = await compressImage(file);
      setFotoFile(c);
      setFotoPreview(await readAsDataUrl(c));
    } catch {
      const { title, detail } = describePhotoError();
      toast.error(title, detail);
    } finally {
      setKompres(false);
    }
  }

  async function simpan() {
    const isi = deskripsi.trim();
    if (!data?.hariIni && !fotoFile) { toast.error("Foto dokumentasi wajib", "Ambil foto atau pilih dari galeri"); return; }
    if (isi.length < 5) { toast.error("Deskripsi wajib diisi", "Minimal 5 karakter"); return; }
    setKirim(true);
    try {
      const fd = new FormData();
      fd.append("deskripsi", isi);
      if (fotoFile) fd.append("foto", fotoFile);
      const res = await fetch("/api/magang/dokumentasi/saya", { method: "POST", body: fd });
      const d = await res.json().catch(() => null);
      if (!res.ok) { toast.error("Gagal mengirim dokumentasi", Array.isArray(d?.message) ? d.message.join(", ") : d?.message ?? ""); return; }
      toast.success("Dokumentasi terkirim", `Tercatat pukul ${d?.waktuKirim ?? ""} WIB`);
      setFotoFile(null);
      setFotoPreview(null);
      setDeskripsi("");
      setUbah(false);
      await muat();
    } finally {
      setKirim(false);
    }
  }

  const params = useMemo(() => new URLSearchParams(acuan ? { tanggal: acuan } : {}), [acuan]);

  if (!data) {
    return (
      <div className={`${KARTU} space-y-3`}>
        <div className="h-9 w-48 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-700" />
        <div className="h-32 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-700" />
      </div>
    );
  }
  if (!data.hasPenempatan || !data.jendela) return null;
  const j = data.jendela;
  const hariIni = data.hariIni;
  const tampilForm = j.buka && (!hariIni || ubah);
  const fotoTampil = fotoPreview ?? (ubah && hariIni ? resolveMediaSrc(hariIni.foto) ?? null : null);
  const fotoKurang = !fotoTampil && !kompres;
  const deskripsiKurang = deskripsi.trim().length < 5;
  const lengkap = !!fotoTampil && !deskripsiKurang;

  return (
    <div className={penuh ? `${KARTU} flex h-full min-h-0 flex-col gap-4` : `${KARTU} space-y-4`}>
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-700/60">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><NotebookPen size={16} /></span>
        <p className="min-w-0 flex-1 truncate text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">Dokumentasi Project</p>
        <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10.5px] font-bold ${j.buka
          ? "bg-[#22A06B]/12 text-[#15803D] dark:bg-[#22A06B]/20 dark:text-[#86EFAC]"
          : "bg-slate-200/70 text-slate-500 dark:bg-slate-700 dark:text-slate-300"}`}>{j.bebas ? "Jam bebas" : j.label}</span>
      </div>

      {hariIni && !ubah ? (
        <div className="flex gap-3 rounded-2xl bg-[#2962FF]/[0.06] p-3 dark:bg-[#2962FF]/15">
          <img src={resolveMediaSrc(hariIni.foto) ?? ""} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold text-[#15803D] dark:text-[#86EFAC]">Terkirim {hariIni.waktuKirim} WIB</p>
            <p className="mt-0.5 line-clamp-3 text-xs font-medium leading-relaxed text-slate-700 dark:text-slate-200">{hariIni.deskripsi}</p>
          </div>
        </div>
      ) : tampilForm ? (
        <div className="space-y-3">
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={pilihFoto} />
          <input ref={galeriRef} type="file" accept="image/*" className="hidden" onChange={pilihFoto} />
          <button type="button" data-keep-style onClick={() => fileRef.current?.click()} disabled={kompres}
            className={`relative flex h-40 w-full items-center justify-center overflow-hidden rounded-2xl bg-slate-50 text-slate-500 dark:bg-slate-900/60 dark:text-slate-400 ${fotoKurang ? "ring-2 ring-[#2962FF]/40" : ""}`}>
            {fotoTampil ? (
              <img src={fotoTampil} alt="Pratinjau foto" className="h-full w-full object-cover" />
            ) : kompres ? (
              <Loader2 size={22} className="animate-spin" />
            ) : (
              <span className="flex flex-col items-center gap-1.5 text-xs font-bold"><Camera size={22} />Foto project hari ini</span>
            )}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" data-keep-style onClick={() => fileRef.current?.click()} disabled={kompres}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#2962FF]/10 text-xs font-bold text-[#1745B0] disabled:opacity-50 dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
              <Camera size={14} /> {fotoTampil ? "Foto ulang" : "Kamera"}
            </button>
            <button type="button" data-keep-style onClick={() => galeriRef.current?.click()} disabled={kompres}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#2962FF]/10 text-xs font-bold text-[#1745B0] disabled:opacity-50 dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
              <ImageIcon size={14} /> Galeri
            </button>
          </div>
          {fotoKurang && <p className="-mt-1 text-[11px] font-semibold text-[#A61B2E] dark:text-[#F5A3AE]">Foto project wajib diisi</p>}
          <textarea value={deskripsi} onChange={(e) => setDeskripsi(e.target.value)} maxLength={1000} rows={3}
            placeholder="Deskripsi project yang dikerjakan hari ini..."
            className={`w-full resize-none rounded-2xl border-0 bg-slate-50 px-3.5 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2962FF] dark:bg-slate-900/60 dark:text-slate-100 ${deskripsiKurang ? "ring-2 ring-[#2962FF]/40" : ""}`} />
          {deskripsiKurang && <p className="-mt-1 text-[11px] font-semibold text-[#A61B2E] dark:text-[#F5A3AE]">Deskripsi wajib diisi, minimal 5 karakter</p>}
          <div className="flex gap-2">
            {ubah && (
              <button type="button" data-keep-style onClick={() => { setUbah(false); setFotoFile(null); setFotoPreview(null); }}
                className="h-11 rounded-xl bg-slate-100 px-4 text-sm font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200">Batal</button>
            )}
            <button type="button" data-keep-style onClick={simpan} disabled={kirim || kompres || !lengkap}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-bold text-white disabled:opacity-60" style={{ background: GRADIEN }}>
              {kirim ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}Kirim Dokumentasi
            </button>
          </div>
        </div>
      ) : (
        <p className="rounded-2xl bg-slate-50 px-3.5 py-3 text-xs font-semibold text-slate-500 dark:bg-slate-900/60 dark:text-slate-400">
          {j.pesan ?? (j.label === "Libur" ? "Hari ini libur, tidak ada dokumentasi project." : `Dokumentasi project hari ini dapat dikirim pukul ${j.label}.`)}
        </p>
      )}

      {minggu && (
        <div className={penuh ? "flex min-h-0 flex-1 flex-col gap-2.5" : "space-y-2.5"}>
          <NavMinggu list={minggu.tanggalList} onGeser={geser} />
          <div className={penuh ? "-mr-2 min-h-0 flex-1 overflow-y-auto pr-2" : ""}>
            <DaftarMingguDokumentasi data={minggu} />
          </div>
          <TombolUnduh params={params} pdfSaja />
        </div>
      )}
    </div>
  );
}

type BarisSiswa = {
  id: string;
  tempatMagang: { id: string; namaTempat: string };
  siswa: { id: string; nis: string; user: { nama: string; fotoProfil?: string | null } | null; kelas: { nama: string } | null };
};

function hariIniJakarta() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

export function DokumentasiProjectModal({ tempatId, siswaIdAwal, tanggalAwal, onClose }: { tempatId?: string; siswaIdAwal?: string; tanggalAwal?: string; onClose: () => void }) {
  const [rows, setRows] = useState<BarisSiswa[]>([]);
  const [loading, setLoading] = useState(true);
  const [cari, setCari] = useState("");
  const [dipilih, setDipilih] = useState<BarisSiswa | null>(null);
  const [acuan, setAcuan] = useState(tanggalAwal ?? hariIniJakarta());
  const [minggu, setMinggu] = useState<DataMinggu | null>(null);
  const [memuatMinggu, setMemuatMinggu] = useState(false);
  const [menghapus, setMenghapus] = useState<string | null>(null);
  const toast = useToast();
  const [galat, setGalat] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/magang/penempatan/jadwal", { cache: "no-store" });
        const d = await res.json().catch(() => []);
        const daftar: BarisSiswa[] = Array.isArray(d) ? d : [];
        setRows(daftar);
        if (siswaIdAwal) setDipilih(daftar.find((r) => r.siswa.id === siswaIdAwal) ?? null);
      } finally {
        setLoading(false);
      }
    })();
  }, [siswaIdAwal]);

  useEffect(() => {
    if (!dipilih) return;
    let batal = false;
    (async () => {
      setMemuatMinggu(true);
      setGalat("");
      try {
        const res = await fetch(`/api/magang/dokumentasi/minggu?siswaId=${dipilih.siswa.id}&tanggal=${acuan}`, { cache: "no-store" });
        const d = await res.json().catch(() => null);
        if (batal) return;
        if (!res.ok) { setMinggu(null); setGalat(d?.message ?? "Gagal memuat dokumentasi"); return; }
        setMinggu(d);
      } finally {
        if (!batal) setMemuatMinggu(false);
      }
    })();
    return () => { batal = true; };
  }, [dipilih, acuan]);

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return rows
      .slice()
      .sort((a, b) => Number(b.tempatMagang.id === tempatId) - Number(a.tempatMagang.id === tempatId))
      .filter((r) => (q ? (r.siswa.user?.nama ?? "").toLowerCase().includes(q) || r.tempatMagang.namaTempat.toLowerCase().includes(q) : true));
  }, [rows, cari, tempatId]);

  const params = useMemo(() => new URLSearchParams(dipilih ? { siswaId: dipilih.siswa.id, tanggal: acuan } : {}), [dipilih, acuan]);
  const terisi = minggu ? minggu.tanggalList.filter((t) => minggu.items[t]).length : 0;

  async function hapusDokumentasi(tanggal: string) {
    const item = minggu?.items[tanggal];
    if (!item) return;
    const ok = await toast.confirm("Hapus dokumentasi ini?", `${tglDMY(tanggal, { hari: "long" })}. Siswa bisa mengirim ulang selama jam dokumentasi hari itu masih buka.`);
    if (!ok) return;
    setMenghapus(item.id);
    try {
      const res = await fetch(`/api/magang/dokumentasi/${encodeURIComponent(item.id)}`, { method: "DELETE" });
      const d = await res.json().catch(() => null);
      if (!res.ok) { toast.error("Gagal menghapus", d?.message ?? "Coba lagi"); return; }
      setMinggu((m) => (m ? { ...m, items: { ...m.items, [tanggal]: null } } : m));
      toast.success("Dokumentasi dihapus");
    } catch {
      toast.error("Gagal menghapus", "Periksa koneksi internet Anda");
    } finally {
      setMenghapus(null);
    }
  }

  return (
    <Portal>
      <div data-plain className="fixed inset-0 z-[80] flex items-end justify-center lg:items-center lg:p-6">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose} className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" />
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", damping: 26, stiffness: 320 }}
          className="relative z-10 flex h-[100dvh] w-full max-w-5xl flex-col overflow-hidden bg-slate-100 shadow-2xl dark:bg-slate-900 lg:h-[84dvh] lg:rounded-[28px]">
          <div className="relative flex shrink-0 items-center gap-2.5 overflow-hidden px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white lg:gap-3 lg:px-6 lg:py-4" style={{ background: GRADIEN }}>
            <span className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl lg:h-10 lg:w-10 lg:rounded-2xl" style={{ background: "rgba(255,255,255,0.16)" }}>
              <NotebookPen size={17} />
            </span>
            <h2 className="relative min-w-0 flex-1 truncate text-[15px] font-extrabold lg:text-base" style={{ color: "#FFFFFF" }}>Dokumentasi Project PKL</h2>
            <button type="button" onClick={onClose} aria-label="Tutup" className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl lg:h-9 lg:w-9" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
              <X size={16} />
            </button>
          </div>

          <div className="grid min-h-0 flex-1 lg:grid-cols-[20rem_minmax(0,1fr)]">
            <div className={`min-h-0 flex-col ${dipilih ? "hidden lg:flex" : "flex"}`}>
              <div className="shrink-0 p-3 lg:p-4">
                <label className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-sm focus-within:ring-2 focus-within:ring-[#2962FF] dark:bg-slate-800 lg:py-2.5">
                  <Search size={14} className="shrink-0 text-slate-400" />
                  <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari siswa atau instansi..." aria-label="Cari siswa atau instansi"
                    className="min-w-0 flex-1 bg-transparent text-[13px] lg:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100" />
                </label>
              </div>
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))] lg:px-4 lg:pb-4">
                {loading ? (
                  [0, 1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-white dark:bg-slate-800" />)
                ) : tampil.length === 0 ? (
                  <p className="py-12 text-center text-sm font-semibold text-slate-400">Tidak ada siswa PKL aktif</p>
                ) : tampil.map((r) => {
                  const nama = namaSiswa(r.siswa.user?.nama ?? "Siswa");
                  const aktif = r.id === dipilih?.id;
                  return (
                    <button key={r.id} type="button" data-keep-style onClick={() => setDipilih(r)}
                      className={`flex w-full items-center gap-2.5 rounded-2xl bg-white p-2.5 text-left shadow-[0_2px_10px_-4px_rgba(15,23,42,0.15)] transition-all dark:bg-slate-800 lg:gap-3 lg:p-3 lg:shadow-none ${aktif ? "ring-2 ring-[#2962FF]" : "hover:shadow-md"}`}>
                      <Avatar src={r.siswa.user?.fotoProfil} nama={nama} sizePx={34} fallbackBg={warnaInisial(nama)} textClassName="text-[10px] font-bold" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold text-slate-900 dark:text-white lg:text-sm">{nama}</span>
                        <span className="block truncate text-[10.5px] lg:text-[11px] font-medium text-slate-500 dark:text-slate-400">{r.tempatMagang.namaTempat}</span>
                      </span>
                      <ChevronRight size={15} className="shrink-0 text-slate-400" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`min-h-0 flex-col lg:flex lg:bg-white/60 lg:dark:bg-slate-800/40 ${dipilih ? "flex" : "hidden"}`}>
              {dipilih ? (
                <>
                <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3 lg:space-y-3 lg:p-5">
                  <div className="flex items-center gap-2.5 rounded-2xl bg-white p-2.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.15)] dark:bg-slate-800 lg:gap-3 lg:bg-transparent lg:p-0 lg:shadow-none lg:dark:bg-transparent">
                    <button type="button" data-keep-style onClick={() => setDipilih(null)} aria-label="Kembali ke daftar"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] lg:hidden dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
                      <ChevronLeft size={16} />
                    </button>
                    <Avatar src={dipilih.siswa.user?.fotoProfil} nama={namaSiswa(dipilih.siswa.user?.nama ?? "Siswa")} sizePx={34} fallbackBg={warnaInisial(namaSiswa(dipilih.siswa.user?.nama ?? "Siswa"))} textClassName="text-[10px] font-bold" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] lg:text-sm font-extrabold text-slate-900 dark:text-white">{namaSiswa(dipilih.siswa.user?.nama ?? "Siswa")}</p>
                      <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{dipilih.tempatMagang.namaTempat}</p>
                    </div>
                    <span className="shrink-0 rounded-md bg-[#2962FF]/10 px-1.5 py-0.5 text-[10.5px] font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">{terisi}/{(minggu?.tanggalList.length ?? 7) - (minggu?.libur?.length ?? 0)} hari</span>
                  </div>
                  <NavMinggu lapis list={minggu?.tanggalList ?? []} onGeser={(a) => setAcuan(geserTanggal(acuan, a * 7))} />
                  <div className="hidden lg:block lg:max-w-md"><TombolUnduh params={params} kecil /></div>
                  {memuatMinggu ? (
                    <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-white dark:bg-slate-800" />)}</div>
                  ) : galat ? (
                    <p className="py-10 text-center text-sm font-semibold text-slate-400">{galat}</p>
                  ) : minggu ? (
                    <DaftarMingguDokumentasi lapis data={minggu} onHapus={hapusDokumentasi} menghapus={menghapus} />
                  ) : null}
                </div>
                <div className="shrink-0 bg-white px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:bg-slate-800 lg:hidden">
                  <TombolUnduh params={params} />
                </div>
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                  <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><NotebookPen size={24} /></span>
                  <p className="text-sm font-bold text-slate-600 dark:text-slate-300">Pilih siswa untuk melihat dokumentasi project</p>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </Portal>
  );
}
