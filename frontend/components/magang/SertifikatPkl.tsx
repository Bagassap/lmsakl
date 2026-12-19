"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Award, Building2, CalendarRange, Check, ChevronLeft, ChevronRight, Download, Eye, Hash, ImageIcon, Loader2, RotateCcw, Search, Sparkles, Upload, X } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { useIsAppMode } from "@/lib/pwaInstall";
import { namaOrang, namaSiswa } from "@/lib/nama";
import { Avatar } from "@/components/shared/Avatar";
import { JudulKolom } from "@/components/shared/JudulKolom";
import { PageSizeToggle, paginate } from "@/components/shared/PageSizeToggle";
import { GRADIEN_PKL } from "./SeksiPkl";

const API = "/api/magang/sertifikat";
const FORMAT_AWAL = "C.{no}/SMK.NU/XXII.05/2026";

type Baris = { penempatanId: string; nama: string; nis: string; kelas: string; instansi: string; pembimbing: string | null; status: string; nomor: string | null; rataRata: number | null };
type Data = { tp: string; daftarTp: string[]; siswa: Baris[] };
type Jenis = "sertifikat" | "nilai";
type InfoBackground = Record<Jenis, { kustom: boolean; ada: boolean }>;

async function unduhBerkas(url: string) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const d = await res.json().catch(() => null);
    throw new Error(typeof d?.message === "string" ? d.message : "Gagal mengunduh sertifikat");
  }
  const blob = await res.blob();
  const nama = /filename="?([^";]+)"?/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "Sertifikat_PKL.pdf";
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

const pesan = (d: unknown, cadangan: string) => {
  const m = (d as { message?: unknown } | null)?.message;
  return typeof m === "string" ? m : cadangan;
};

function PanelBackground() {
  const toast = useToast();
  const [info, setInfo] = useState<InfoBackground | null>(null);
  const [versi, setVersi] = useState(() => Date.now());
  const [proses, setProses] = useState<Jenis | null>(null);

  const ambilInfo = () => fetch(`${API}/background`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null));

  useEffect(() => {
    let batal = false;
    ambilInfo().then((d: InfoBackground | null) => { if (!batal && d) setInfo(d); }).catch(() => {});
    return () => { batal = true; };
  }, []);

  async function segarkan() {
    const d = await ambilInfo().catch(() => null);
    if (d) setInfo(d);
    setVersi(Date.now());
  }

  async function unggah(jenis: Jenis, file: File | undefined) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { toast.error("Format tidak didukung", "Gunakan JPG, PNG, atau WEBP"); return; }
    if (file.size > 15 * 1024 * 1024) { toast.error("Gambar terlalu besar", "Maksimal 15 MB"); return; }
    setProses(jenis);
    try {
      const fd = new FormData();
      fd.append("gambar", file);
      const r = await fetch(`${API}/background/${jenis}`, { method: "POST", body: fd });
      const d = await r.json().catch(() => null);
      if (!r.ok) { toast.error("Gagal mengganti background", pesan(d, "Coba lagi")); return; }
      toast.success("Background diganti", jenis === "sertifikat" ? "Halaman sertifikat" : "Halaman nilai");
      await segarkan();
    } finally {
      setProses(null);
    }
  }

  async function reset(jenis: Jenis) {
    setProses(jenis);
    try {
      const r = await fetch(`${API}/background/${jenis}`, { method: "DELETE" });
      if (!r.ok) { toast.error("Gagal mengembalikan background", "Coba lagi"); return; }
      toast.success("Background dikembalikan ke bawaan");
      await segarkan();
    } finally {
      setProses(null);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {(["sertifikat", "nilai"] as const).map((jenis) => {
        const i = info?.[jenis];
        return (
          <div key={jenis} className="flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B]">
            <div className="flex h-[52px] w-[74px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 shadow-sm dark:bg-slate-800">
              {i?.ada
                ? <img src={`${API}/background/${jenis}?v=${versi}`} alt="" className="h-full w-full object-cover" />
                : <ImageIcon size={16} className="text-slate-400" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-extrabold text-[#A61B2E] dark:text-[#F5A3AE]">Background {jenis === "sertifikat" ? "sertifikat" : "halaman nilai"}</p>
              <p className="truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">{!info ? "Memuat..." : i?.kustom ? "Gambar unggahan admin" : i?.ada ? "Gambar bawaan" : "Polos"}</p>
              <div className="mt-1.5 flex gap-1.5">
                <label data-keep-style className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${proses === jenis ? "pointer-events-none opacity-60" : ""}`} style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
                  {proses === jenis ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />} Ganti
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void unggah(jenis, f); }} />
                </label>
                {i?.kustom && (
                  <button type="button" disabled={proses === jenis} onClick={() => reset(jenis)}
                    className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-[#1745B0] disabled:opacity-60 dark:bg-slate-800 dark:text-[#93C5FD]">
                    <RotateCcw size={12} /> Bawaan
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Pratinjau PDF sertifikat dalam modal (iframe) dengan tombol unduh. */
function PratinjauSertifikat({ url, judul, onClose }: { url: string; judul: string; onClose: () => void }) {
  const toast = useToast();
  const [unduh, setUnduh] = useState(false);
  return (
    <div className="fixed inset-0 z-80 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900">
        <div className="flex shrink-0 items-center gap-3 px-5 py-4" style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)" }}><Award size={17} /></span>
          <p className="min-w-0 flex-1 truncate text-[15px] font-extrabold" style={{ color: "#FFFFFF" }}>{judul}</p>
          <button type="button" data-keep-style disabled={unduh}
            onClick={async () => { setUnduh(true); try { await unduhBerkas(`${url}?unduh=1`); } catch (e) { toast.error("Gagal mengunduh", e instanceof Error ? e.message : "Coba lagi"); } finally { setUnduh(false); } }}
            className="flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold disabled:opacity-60" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>
            {unduh ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />} Unduh PDF
          </button>
          <button type="button" data-keep-style onClick={onClose} aria-label="Tutup"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}><X size={16} /></button>
        </div>
        <iframe src={url} title={judul} className="min-h-0 flex-1 bg-slate-200 dark:bg-slate-800" />
      </div>
    </div>
  );
}

function LencanaNilai({ nilai }: { nilai: number | null }) {
  return nilai !== null ? (
    <span className="inline-block rounded-lg bg-[#2962FF]/10 px-2.5 py-1 text-xs font-extrabold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">{nilai}</span>
  ) : (
    <span className="inline-block rounded-lg bg-slate-100 px-2 py-1 text-[10.5px] font-bold text-slate-500 dark:bg-slate-700 dark:text-slate-300">Belum lengkap</span>
  );
}

export function SertifikatPkl({ peran }: { peran: "admin" | "guru" }) {
  const toast = useToast();
  const app = useIsAppMode();
  const router = useRouter();
  const bisaEdit = peran === "admin";
  const [data, setData] = useState<Data | null>(null);
  const [tp, setTp] = useState("");
  const [galat, setGalat] = useState("");
  const [cari, setCari] = useState("");
  const [filter, setFilter] = useState<"semua" | "siap" | "tanpa-nomor" | "belum-dinilai">("semua");
  const [draf, setDraf] = useState<Record<string, string>>({});
  const [simpan, setSimpan] = useState<string | null>(null);
  const [format, setFormat] = useState(FORMAT_AWAL);
  const [mulai, setMulai] = useState("1");
  const [timpa, setTimpa] = useState(false);
  const [otomatis, setOtomatis] = useState(false);
  const [lihat, setLihat] = useState<Baris | null>(null);
  const [unduh, setUnduh] = useState<string | null>(null);
  const [hal, setHal] = useState(0);
  const [ukuranHalaman, setUkuranHalaman] = useState<number>(25);

  const terapkan = useCallback((ok: boolean, d: unknown) => {
    if (!ok || !d || !Array.isArray((d as Data).siswa)) { setGalat(pesan(d, "Gagal memuat data sertifikat")); return; }
    const hasil = d as Data;
    setGalat("");
    setData(hasil);
    setTp(hasil.tp);
    setDraf(Object.fromEntries(hasil.siswa.map((b) => [b.penempatanId, b.nomor ?? ""])));
  }, []);

  const ambil = (t: string) => fetch(`${API}${t ? `?tp=${encodeURIComponent(t)}` : ""}`, { cache: "no-store" }).then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => null) }));

  const muat = async (t: string) => {
    try { const { ok, d } = await ambil(t); terapkan(ok, d); } catch { setGalat("Server tidak dapat dijangkau"); }
  };

  useEffect(() => {
    let batal = false;
    ambil("").then(({ ok, d }) => { if (!batal) terapkan(ok, d); }).catch(() => { if (!batal) setGalat("Server tidak dapat dijangkau"); });
    return () => { batal = true; };
  }, [terapkan]);

  const list = useMemo(() => data?.siswa ?? [], [data]);

  const ringkas = useMemo(() => ({
    total: list.length,
    siap: list.filter((b) => b.rataRata !== null && b.nomor).length,
    tanpaNomor: list.filter((b) => b.rataRata !== null && !b.nomor).length,
    belum: list.filter((b) => b.rataRata === null).length,
  }), [list]);

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return list.filter((b) => {
      if (filter === "siap" && !(b.rataRata !== null && b.nomor)) return false;
      if (filter === "tanpa-nomor" && !(b.rataRata !== null && !b.nomor)) return false;
      if (filter === "belum-dinilai" && b.rataRata !== null) return false;
      return !q || [b.nama, b.nis, b.kelas, b.instansi, b.nomor ?? ""].some((v) => v.toLowerCase().includes(q));
    });
  }, [list, cari, filter]);

  async function gantiTp(t: string) {
    setTp(t);
    setHal(0);
    setData(null);
    await muat(t);
  }

  async function simpanNomor(b: Baris) {
    const nomor = (draf[b.penempatanId] ?? "").trim();
    if (nomor === (b.nomor ?? "")) return;
    setSimpan(b.penempatanId);
    try {
      const r = await fetch(`${API}/${encodeURIComponent(b.penempatanId)}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nomor }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { toast.error("Gagal menyimpan nomor", pesan(d, "Coba lagi")); return; }
      setData((lama) => (lama ? { ...lama, siswa: lama.siswa.map((x) => (x.penempatanId === b.penempatanId ? { ...x, nomor: d?.nomor ?? null } : x)) } : lama));
      toast.success("Nomor sertifikat disimpan", namaOrang(b.nama));
    } finally {
      setSimpan(null);
    }
  }

  async function isiOtomatis() {
    setOtomatis(true);
    try {
      const r = await fetch(`${API}/nomor-otomatis`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tp, format, mulai: Number(mulai), timpa }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { toast.error("Gagal mengisi nomor", pesan(d, "Coba lagi")); return; }
      toast.success("Nomor sertifikat diisi", `${d?.diisi ?? 0} siswa`);
      await muat(tp);
    } finally {
      setOtomatis(false);
    }
  }

  const halAktif = Math.min(hal, Math.max(0, Math.ceil(tampil.length / (Number.isFinite(ukuranHalaman) ? ukuranHalaman : Math.max(1, tampil.length))) - 1));
  const halaman = paginate(tampil, halAktif, ukuranHalaman);

  const urlPdf = (b: Baris) => `${API}/${encodeURIComponent(b.penempatanId)}/pdf`;

  function bukaLihat(b: Baris) {
    if (app) window.open(urlPdf(b), "_blank", "noopener");
    else setLihat(b);
  }

  async function unduhSatu(b: Baris) {
    setUnduh(b.penempatanId);
    try { await unduhBerkas(`${urlPdf(b)}?unduh=1`); }
    catch (e) { toast.error("Gagal mengunduh", e instanceof Error ? e.message : "Coba lagi"); }
    finally { setUnduh(null); }
  }

  const FILTER: { key: typeof filter; label: string; jumlah: number }[] = [
    { key: "semua", label: "Semua", jumlah: ringkas.total },
    { key: "siap", label: "Siap", jumlah: ringkas.siap },
    { key: "tanpa-nomor", label: "Belum bernomor", jumlah: ringkas.tanpaNomor },
    { key: "belum-dinilai", label: "Nilai belum lengkap", jumlah: ringkas.belum },
  ];

  const kembali = () => router.push(`/${peran}/magang`);

  const inputNomor = (b: Baris, kecil: boolean) => {
    const berubah = (draf[b.penempatanId] ?? "") !== (b.nomor ?? "");
    return (
      <div className="flex min-w-0 items-center gap-1.5">
        <input value={draf[b.penempatanId] ?? ""} placeholder="Nomor sertifikat"
          onChange={(e) => setDraf((d) => ({ ...d, [b.penempatanId]: e.target.value }))}
          onKeyDown={(e) => { if (e.key === "Enter") void simpanNomor(b); }}
          className={`min-w-0 flex-1 rounded-lg bg-slate-100 px-2.5 font-mono text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-800 dark:text-slate-100 ${kecil ? "py-2 text-[11px]" : "py-1.5 text-[11.5px]"}`} />
        <button type="button" data-keep-style disabled={!berubah || simpan === b.penempatanId} onClick={() => simpanNomor(b)} aria-label="Simpan nomor" title="Simpan nomor"
          className={`flex shrink-0 items-center justify-center rounded-lg disabled:opacity-30 ${kecil ? "h-8 w-8" : "h-7 w-7"}`} style={{ background: "#D7263D", color: "#FFFFFF" }}>
          {simpan === b.penempatanId ? <Loader2 size={12} className="animate-spin" /> : <Check size={13} />}
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-24">
      {app ? (
        <div data-pkl-header className="flex items-center gap-2.5 lg:hidden">
          <button type="button" onClick={kembali} aria-label="Kembali"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#D7263D] shadow-[0_6px_16px_-10px_rgba(166,27,46,0.5)] dark:bg-[#1E293B] dark:text-[#93C5FD]">
            <ChevronLeft size={16} />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-lg font-extrabold text-slate-900 dark:text-white">Sertifikat PKL</h1>
        </div>
      ) : (
        <div className="relative -mx-4 -mt-4 lg:hidden" style={{ background: "#D7263D" }}>
          <div data-pkl-header className="app-header-row relative flex items-center px-4 pb-3 pt-4">
            <button type="button" onClick={kembali} aria-label="Kembali"
              className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
              <ChevronLeft size={18} />
            </button>
            <h1 className="absolute inset-x-14 truncate text-center text-base font-bold text-white">Sertifikat PKL</h1>
          </div>
          <div className="-mb-4 h-7 rounded-t-[28px] bg-surface dark:bg-[#0F172A]" />
        </div>
      )}

      {bisaEdit && <PanelBackground />}

      {bisaEdit && (
        <div className="flex flex-col gap-2.5 rounded-3xl bg-white p-3 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B] lg:flex-row lg:items-center">
          <span className="flex items-center gap-2 text-[12.5px] font-extrabold text-[#A61B2E] dark:text-[#F5A3AE]"><Sparkles size={14} /> Nomor otomatis</span>
          <input value={format} onChange={(e) => setFormat(e.target.value)} placeholder={FORMAT_AWAL}
            className="min-w-0 flex-1 rounded-xl bg-slate-100 px-3 py-2 font-mono text-xs text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-800 dark:text-slate-100" />
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              Mulai
              <input type="number" min={0} value={mulai} onChange={(e) => setMulai(e.target.value)}
                className="w-20 rounded-xl bg-slate-100 px-2.5 py-2 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-800 dark:text-slate-100" />
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={timpa} onChange={(e) => setTimpa(e.target.checked)} className="h-3.5 w-3.5 accent-[#2962FF]" />
              Timpa yang sudah ada
            </label>
            <button type="button" data-keep-style disabled={otomatis || !format.includes("{no}") || !data} onClick={isiOtomatis}
              className="ml-auto flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold disabled:opacity-50" style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
              {otomatis ? <Loader2 size={13} className="animate-spin" /> : <Hash size={13} />} Isi nomor
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2.5 rounded-3xl bg-white p-2.5 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B] lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {FILTER.map((f) => {
            const on = filter === f.key;
            return (
              <button key={f.key} type="button" data-keep-style onClick={() => { setFilter(f.key); setHal(0); }}
                className={`shrink-0 rounded-xl px-3 py-2 text-[11.5px] font-bold transition-colors lg:text-[12.5px] ${on ? "shadow-[0_8px_18px_-10px_rgba(215,38,61,0.8)]" : "text-slate-500 hover:bg-slate-50 hover:text-[#1745B0] dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-[#93C5FD]"}`}
                style={on ? { background: GRADIEN_PKL, color: "#FFFFFF" } : undefined}>
                {f.label} <span className="opacity-75">{f.jumlah}</span>
              </button>
            );
          })}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <label className="relative flex items-center">
            <CalendarRange size={14} className="pointer-events-none absolute left-3 text-[#1745B0] dark:text-[#93C5FD]" />
            <select value={tp} onChange={(e) => void gantiTp(e.target.value)} disabled={!tp} aria-label="Tahun pelajaran"
              className="rounded-xl bg-slate-100 py-2.5 pl-8 pr-3 text-[12px] font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-800 dark:text-slate-200">
              {(data?.daftarTp ?? (tp ? [tp] : [])).map((t) => <option key={t} value={t}>TP {t}</option>)}
            </select>
          </label>
          <div className="relative min-w-0 flex-1 lg:w-64 lg:flex-none">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={cari} onChange={(e) => { setCari(e.target.value); setHal(0); }} placeholder="Cari nama, kelas, instansi..."
              className="w-full rounded-xl bg-slate-100 py-2.5 pl-9 pr-3 text-xs text-slate-700 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-800 dark:text-slate-200" />
          </div>
        </div>
      </div>

      {galat ? (
        <p className="rounded-3xl bg-white px-8 py-16 text-center text-sm font-semibold text-slate-500 dark:bg-[#1E293B]">{galat}</p>
      ) : !data ? (
        <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin text-[#D7263D] dark:text-[#93C5FD]" /></div>
      ) : (
        <>
          <div className="space-y-2.5 lg:hidden">
            {tampil.length === 0 ? (
              <p className="rounded-3xl bg-white py-12 text-center text-xs font-semibold text-slate-400 dark:bg-[#1E293B]">Tidak ada siswa</p>
            ) : halaman.pageItems.map((b) => {
              const siap = b.rataRata !== null && !!b.nomor;
              return (
                <div key={b.penempatanId} className="rounded-2xl bg-white p-3 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B]">
                  <div className="flex items-center gap-2.5">
                    <Avatar nama={b.nama} sizePx={34} fallbackBg="#D7263D" textClassName="text-[10px] font-extrabold" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-slate-800 dark:text-slate-100">{namaSiswa(b.nama)}</p>
                      <p className="flex items-center gap-1 truncate text-[10.5px] font-medium text-slate-500 dark:text-slate-400"><Building2 size={10} className="shrink-0" /> <span className="truncate">{b.kelas} · {b.instansi}</span></p>
                    </div>
                    <LencanaNilai nilai={b.rataRata} />
                  </div>
                  <div className="mt-2.5">
                    {bisaEdit ? inputNomor(b, true) : <p className="truncate rounded-lg bg-slate-100 px-2.5 py-2 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">{b.nomor ?? "Nomor belum diisi"}</p>}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button type="button" disabled={!siap} onClick={() => bukaLihat(b)}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-[#2962FF]/10 py-2 text-[11px] font-bold text-[#1745B0] disabled:opacity-35 dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
                      <Eye size={12} /> Lihat
                    </button>
                    <button type="button" data-keep-style disabled={!siap || unduh === b.penempatanId} onClick={() => unduhSatu(b)}
                      className="flex items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-bold disabled:opacity-35" style={{ background: "#D7263D", color: "#FFFFFF" }}>
                      {unduh === b.penempatanId ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />} Unduh
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden overflow-hidden rounded-3xl bg-white shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B] lg:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr style={{ backgroundColor: "#0F172A" }}>
                    {[
                      { l: "No", c: "w-12 text-center", t: true },
                      { l: "Nama", c: "" },
                      { l: "Kelas", c: "w-28" },
                      { l: "Instansi", c: "w-[20%]" },
                      { l: "Nilai", c: "w-28 text-center", t: true },
                      { l: "Nomor Sertifikat", c: "w-[26%]" },
                      { l: "Aksi", c: "w-44 text-right", k: true },
                    ].map((h) => (
                      <th key={h.l} className={`px-3 py-3 text-[10px] font-bold uppercase tracking-wider text-white ${h.c}`}>
                        <JudulKolom tengah={h.t} kanan={h.k}>{h.l}</JudulKolom>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-700/30">
                  {tampil.length === 0 ? (
                    <tr><td colSpan={7} className="py-14 text-center text-sm font-medium text-slate-400 dark:text-slate-500">Tidak ada siswa</td></tr>
                  ) : halaman.pageItems.map((b, idx) => {
                    const dinilai = b.rataRata !== null;
                    const siap = dinilai && !!b.nomor;
                    return (
                      <tr key={b.penempatanId} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/40">
                        <td className="px-3 py-3 text-center text-[11px] font-bold text-slate-300 dark:text-slate-600">{halaman.start + idx}</td>
                        <td className="px-3 py-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Avatar nama={b.nama} sizePx={34} fallbackBg="#D7263D" textClassName="text-[10px] font-extrabold" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{namaSiswa(b.nama)}</p>
                              <p className="truncate text-[11px] font-medium tabular-nums text-slate-400 dark:text-slate-500">{b.nis}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300">{b.kelas}</td>
                        <td className="px-3 py-3"><p className="line-clamp-2 text-xs font-semibold text-slate-600 dark:text-slate-300">{b.instansi}</p></td>
                        <td className="px-3 py-3 text-center"><LencanaNilai nilai={b.rataRata} /></td>
                        <td className="px-3 py-3">
                          {bisaEdit ? inputNomor(b, false) : <span className="block truncate font-mono text-[11.5px] text-slate-600 dark:text-slate-300">{b.nomor ?? "—"}</span>}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button type="button" disabled={!siap} onClick={() => bukaLihat(b)} title={siap ? "Lihat sertifikat" : dinilai ? "Isi nomor dulu" : "Nilai PKL belum lengkap"}
                              className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 transition-all hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-35 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600">
                              <Eye size={11} /> Lihat
                            </button>
                            <button type="button" data-keep-style disabled={!siap || unduh === b.penempatanId} onClick={() => unduhSatu(b)}
                              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold shadow-sm transition-all hover:shadow-md disabled:cursor-not-allowed disabled:opacity-35" style={{ background: "#D7263D", color: "#FFFFFF" }}>
                              {unduh === b.penempatanId ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />} Unduh
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {tampil.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-xs text-slate-400 dark:text-slate-500">{halaman.start}–{halaman.end} dari {tampil.length}</span>
              <div className="flex items-center gap-2.5">
                <PageSizeToggle value={ukuranHalaman} onChange={(v) => { setUkuranHalaman(v); setHal(0); }} />
                {halaman.pageCount > 1 && (
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setHal((p) => Math.max(0, p - 1))} disabled={halAktif === 0} aria-label="Sebelumnya"
                      className="flex h-7 w-7 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-slate-700"><ChevronLeft size={14} /></button>
                    <span className="px-1 text-xs font-bold text-slate-500 dark:text-slate-400">{halAktif + 1} / {halaman.pageCount}</span>
                    <button type="button" onClick={() => setHal((p) => Math.min(halaman.pageCount - 1, p + 1))} disabled={halAktif >= halaman.pageCount - 1} aria-label="Berikutnya"
                      className="flex h-7 w-7 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-slate-700"><ChevronRight size={14} /></button>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
      {lihat && <PratinjauSertifikat url={urlPdf(lihat)} judul={`Sertifikat PKL ${namaOrang(lihat.nama)}`} onClose={() => setLihat(null)} />}
    </div>
  );
}

type InfoSaya = { adaPkl: boolean; adaNilai: boolean; rataRata: number | null; nomor: string | null; siap: boolean };

export function KartuSertifikatPklSaya() {
  const toast = useToast();
  const app = useIsAppMode();
  const [info, setInfo] = useState<InfoSaya | null>(null);
  const [lihat, setLihat] = useState(false);
  const [unduh, setUnduh] = useState(false);

  useEffect(() => {
    let batal = false;
    fetch(`${API}/saya`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: InfoSaya | null) => { if (!batal && d) setInfo(d); })
      .catch(() => {});
    return () => { batal = true; };
  }, []);

  if (!info) return null;
  const url = `${API}/saya/pdf`;
  const ket = !info.adaPkl ? "Belum ada data PKL" : info.siap ? `No. ${info.nomor}` : info.adaNilai ? "Menunggu nomor dari admin" : "Tersedia setelah semua nilai PKL lengkap";

  return (
    <>
      <div className="relative overflow-hidden rounded-3xl p-4 shadow-[0_18px_40px_-22px_rgba(166,27,46,0.9)] sm:p-5" style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
        <span className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
        <div className="relative flex flex-col gap-3.5 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl sm:h-12 sm:w-12" style={{ background: "rgba(255,255,255,0.16)" }}><Award size={19} /></span>
            <div className="min-w-0">
              <p className="text-sm font-extrabold leading-tight sm:text-base" style={{ color: "#FFFFFF" }}>Sertifikat PKL</p>
              <p className="mt-0.5 truncate text-[11px] font-medium sm:text-xs" style={{ color: "rgba(255,255,255,0.8)" }}>{ket}</p>
            </div>
            {info.rataRata !== null && (
              <span className="ml-auto shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold sm:ml-0" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>{info.rataRata}</span>
            )}
          </div>
          {info.siap && (
            <div className="flex shrink-0 gap-2">
              <button type="button" data-keep-style onClick={() => (app ? window.open(url, "_blank", "noopener") : setLihat(true))}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold sm:flex-none" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
                <Eye size={14} /> Lihat
              </button>
              <button type="button" data-keep-style disabled={unduh}
                onClick={async () => { setUnduh(true); try { await unduhBerkas(`${url}?unduh=1`); } catch (e) { toast.error("Gagal mengunduh", e instanceof Error ? e.message : "Coba lagi"); } finally { setUnduh(false); } }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-60 sm:flex-none" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>
                {unduh ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Unduh
              </button>
            </div>
          )}
        </div>
      </div>
      {lihat && <PratinjauSertifikat url={url} judul="Sertifikat PKL" onClose={() => setLihat(false)} />}
    </>
  );
}
