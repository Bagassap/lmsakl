"use client";

import { tglDMY } from "@/lib/tanggal";
import { useEffect, useMemo, useState } from "react";
import { Portal } from "@/components/shared/Portal";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowDownWideNarrow, CalendarCheck2, ChevronLeft, ChevronRight, Eye, CalendarRange, Download, FileText, Loader2, Percent, Search, Users, X } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { Avatar } from "@/components/shared/Avatar";
import { JudulKolom } from "@/components/shared/JudulKolom";
import { PageSizeToggle, paginate } from "@/components/shared/PageSizeToggle";
import { STATUS_CFG, avatarColor } from "./shared";
import { HeaderHalaman } from "@/components/shared/HeaderHalaman";
import { namaSiswa } from "@/lib/nama";
import { daftarBulan, daftarSemester } from "@/lib/periode";
import { unduhBerkas } from "@/lib/unduhBerkas";

const GRADIEN = "linear-gradient(135deg, #A61B2E 0%, #D7263D 45%, #F0566A 100%)";
const KUNCI_BATAS = "lms_batas_hadir";

type St = "HADIR" | "IZIN" | "SAKIT" | "ALPA" | "LIBUR";
type Baris = { siswaId: string; nis: string; nama: string; fotoProfil: string | null; HADIR: number; IZIN: number; SAKIT: number; ALPA: number; LIBUR?: number; persen: number | null; tidakHadir: { tanggal: string; status: St }[] };
type Data = { kelas: { id: string; nama: string }; dari: string; sampai: string; hariEfektif: number; totalLibur?: number; siswa: Baris[] };
type Filter = "semua" | "perhatian" | "alpa";

const gridRekap = (n: number) => `20px 32px minmax(0,2fr) minmax(0,1fr) ${"3.5rem ".repeat(n)}minmax(0,1.6fr) minmax(0,1.1fr) 5.5rem`;
const ST_SEKOLAH = ["HADIR", "IZIN", "SAKIT", "ALPA"] as const;
const ST_PKL = ["HADIR", "IZIN", "SAKIT", "LIBUR", "ALPA"] as const;

const WARNA_ST: Record<St, string> = {
  HADIR: "bg-[#22A06B]/12 text-[#15803D] dark:bg-[#22A06B]/20 dark:text-[#86EFAC]",
  IZIN: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  SAKIT: "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  ALPA: "bg-[#D97706]/12 text-[#C2410C] dark:bg-[#D97706]/20 dark:text-[#FDBA74]",
  LIBUR: "bg-slate-100 text-slate-500 dark:bg-slate-700/60 dark:text-slate-300",
};

function tglPanjang(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  return tglDMY(Date.UTC(y, m - 1, d), { hari: "short" });
}

function kategori(b: Baris, batas: number): "perhatian" | "alpa" | "baik" | null {
  if (b.persen === null) return null;
  if (b.persen < batas) return "perhatian";
  if (b.ALPA >= 3) return "alpa";
  return "baik";
}

function Lencana({ k }: { k: ReturnType<typeof kategori> }) {
  if (k === "perhatian") return <span className="inline-flex items-center gap-1 rounded-full bg-[#D97706]/12 px-2 py-0.5 text-[10px] font-bold text-[#C2410C] dark:bg-[#D97706]/20 dark:text-[#FDBA74]"><AlertTriangle size={10} /> Perlu perhatian</span>;
  if (k === "alpa") return <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">Sering alpa</span>;
  return null;
}

function BatangPersen({ persen, batas }: { persen: number | null; batas: number }) {
  const p = persen ?? 0;
  const warna = persen === null ? "#CBD5E1" : p < batas ? "#D97706" : "#2962FF";
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 min-w-16 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
        <div className="h-full rounded-full" style={{ width: `${p}%`, background: warna }} />
      </div>
      <span className="w-12 shrink-0 text-right text-xs font-extrabold tabular-nums" style={{ color: warna }}>{persen === null ? "–" : `${persen}%`}</span>
    </div>
  );
}

export function RekapKehadiran({ modal, pkl }: { modal?: boolean; pkl?: boolean } = {}) {
  const toast = useToast();
  const api = pkl ? "/api/rekap-kehadiran-pkl" : "/api/rekap-kehadiran";
  const daftarSt = pkl ? ST_PKL : ST_SEKOLAH;
  const GRID_REKAP = gridRekap(daftarSt.length);
  const bulan = useMemo(() => daftarBulan(), []);
  const semester = useMemo(() => daftarSemester(), []);
  const [kelasList, setKelasList] = useState<{ id: string; nama: string }[] | null>(null);
  const [kelasId, setKelasId] = useState("");
  const [periode, setPeriode] = useState(bulan[0].key);
  const [batas, setBatas] = useState(80);
  const [data, setData] = useState<Data | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState("");
  const [cari, setCari] = useState("");
  const [filter, setFilter] = useState<Filter>("semua");
  const [urutPersen, setUrutPersen] = useState(false);
  const [detail, setDetail] = useState<Baris | null>(null);
  const [unduh, setUnduh] = useState(false);
  const [unduhPdf, setUnduhPdf] = useState(false);
  const [hal, setHal] = useState(0);
  const [ukuran, setUkuran] = useState<number>(25);

  const rentang = [...bulan, ...semester].find((p) => p.key === periode) ?? bulan[0];

  useEffect(() => {
    let batal = false;
    try {
      const b = Number(localStorage.getItem(KUNCI_BATAS));
      if (b > 0 && b <= 100) queueMicrotask(() => { if (!batal) setBatas(b); });
    } catch {}
    fetch(`${api}/kelas`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d: { id: string; nama: string }[]) => {
        if (batal) return;
        const list = Array.isArray(d) ? d : [];
        setKelasList(list);
        setKelasId((v) => v || list[0]?.id || "");
      })
      .catch(() => { if (!batal) { setKelasList([]); setGalat("Server tidak dapat dijangkau"); } });
    return () => { batal = true; };
  }, [api]);

  const qs = useMemo(() => new URLSearchParams({ kelasId, dari: rentang.dari, sampai: rentang.sampai }).toString(), [kelasId, rentang.dari, rentang.sampai]);

  useEffect(() => {
    if (!kelasId) return;
    let batal = false;
    queueMicrotask(() => { if (!batal) { setMemuat(true); setGalat(""); } });
    fetch(`${api}?${qs}`, { cache: "no-store" })
      .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => null) }))
      .then(({ ok, d }) => {
        if (batal) return;
        if (!ok) { setData(null); setGalat(typeof d?.message === "string" ? d.message : "Gagal memuat rekap"); return; }
        setData(d as Data);
      })
      .catch(() => { if (!batal) setGalat("Server tidak dapat dijangkau"); })
      .finally(() => { if (!batal) setMemuat(false); });
    return () => { batal = true; };
  }, [qs, kelasId, api]);

  const hitung = useMemo(() => {
    const list = data?.siswa ?? [];
    const persen = list.map((b) => b.persen).filter((x): x is number => x !== null);
    return {
      rata: persen.length ? Math.round((persen.reduce((a, b) => a + b, 0) / persen.length) * 10) / 10 : null,
      perhatian: list.filter((b) => kategori(b, batas) === "perhatian").length,
      alpa: list.filter((b) => kategori(b, batas) === "alpa").length,
    };
  }, [data, batas]);

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    const list = (data?.siswa ?? []).filter((b) => {
      if (filter !== "semua" && kategori(b, batas) !== filter) return false;
      return !q || b.nama.toLowerCase().includes(q) || b.nis.toLowerCase().includes(q);
    });
    return urutPersen ? [...list].sort((a, b) => (a.persen ?? 101) - (b.persen ?? 101) || b.ALPA - a.ALPA) : list;
  }, [data, cari, filter, batas, urutPersen]);

  const jumlahHal = Number.isFinite(ukuran) ? Math.max(1, Math.ceil(tampil.length / ukuran)) : 1;
  const halAktif = Math.min(hal, jumlahHal - 1);
  const halaman = paginate(tampil, halAktif, ukuran);

  function gantiBatas(v: string) {
    const n = Math.max(0, Math.min(100, Number(v) || 0));
    setBatas(n);
    try { localStorage.setItem(KUNCI_BATAS, String(n)); } catch {}
  }

  async function unduhExcel() {
    setUnduh(true);
    try { await unduhBerkas(`${api}/excel?${qs}&batas=${batas}`, pkl ? "Rekap_Kehadiran_PKL.xlsx" : "Rekap_Kehadiran.xlsx"); }
    catch (e) { toast.error("Gagal mengunduh", e instanceof Error ? e.message : "Coba lagi"); }
    finally { setUnduh(false); }
  }

  async function unduhPdfRekap() {
    setUnduhPdf(true);
    try { await unduhBerkas(`${api}/pdf?${qs}&batas=${batas}`, pkl ? "Rekap_Kehadiran_PKL.pdf" : "Rekap_Kehadiran.pdf"); }
    catch (e) { toast.error("Gagal mengunduh", e instanceof Error ? e.message : "Coba lagi"); }
    finally { setUnduhPdf(false); }
  }

  const PILIH = "w-full min-w-0 rounded-xl bg-slate-100 px-3 py-2.5 text-[12.5px] font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-900/60 dark:text-slate-200";
  const KARTU = "rounded-3xl bg-white shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B]";
  const FILTER: { key: Filter; label: string; n: number }[] = [
    { key: "semua", label: "Semua", n: data?.siswa.length ?? 0 },
    { key: "perhatian", label: "Perlu perhatian", n: hitung.perhatian },
    { key: "alpa", label: "Sering alpa", n: hitung.alpa },
  ];

  return (
    <div className={modal ? "space-y-4" : "space-y-4 pb-24"}>
      {modal ? (data && data.siswa.length > 0 && (
        <div className="flex gap-2 sm:justify-end">
          <button type="button" data-keep-style onClick={unduhPdfRekap} disabled={unduhPdf}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2962FF]/10 px-4 py-2.5 text-xs font-bold text-[#1745B0] disabled:opacity-60 dark:bg-[#2962FF]/25 dark:text-[#BFDBFE] sm:flex-none">
            {unduhPdf ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />} Unduh PDF
          </button>
          <button type="button" data-keep-style onClick={unduhExcel} disabled={unduh}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-60 sm:flex-none" style={{ background: "#D7263D", color: "#FFFFFF" }}>
            {unduh ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Unduh Excel
          </button>
        </div>
      )) : (
      <HeaderHalaman judul="Rekap Kehadiran" ikon={CalendarCheck2}
        aksi={data && data.siswa.length > 0 ? (
          <div className="flex shrink-0 gap-2">
            <button type="button" data-keep-style onClick={unduhPdfRekap} disabled={unduhPdf}
              className="flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-60" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
              {unduhPdf ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />} Unduh PDF
            </button>
            <button type="button" data-keep-style onClick={unduhExcel} disabled={unduh}
              className="flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-60" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>
              {unduh ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Unduh Excel
            </button>
          </div>
        ) : undefined} />
      )}

      {kelasList && kelasList.length === 0 ? (
        <p className={`${KARTU} px-6 py-14 text-center text-sm font-semibold text-slate-500 dark:text-slate-400`}>{pkl ? "Belum ada instansi PKL dengan siswa aktif" : "Rekap kehadiran tersedia untuk wali kelas"}</p>
      ) : (
        <>
          <div className={`${KARTU} grid grid-cols-2 gap-2 p-3 lg:grid-cols-[1fr_1.4fr_auto]`}>
            <label className="relative flex items-center">
              <Users size={13} className="pointer-events-none absolute left-3 text-[#A61B2E] dark:text-[#F5A3AE]" />
              <select value={kelasId} onChange={(e) => setKelasId(e.target.value)} aria-label={pkl ? "Instansi" : "Kelas"} className={`${PILIH} pl-8`}>
                {!kelasList && <option value="">Memuat…</option>}
                {kelasList?.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select>
            </label>
            <label className="relative flex items-center">
              <CalendarRange size={13} className="pointer-events-none absolute left-3 text-[#A61B2E] dark:text-[#F5A3AE]" />
              <select value={periode} onChange={(e) => setPeriode(e.target.value)} aria-label="Periode" className={`${PILIH} pl-8`}>
                <optgroup label="Bulan">{bulan.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}</optgroup>
                <optgroup label="Semester">{semester.map((s) => <option key={s.key} value={s.key}>Semester {s.label}</option>)}</optgroup>
              </select>
            </label>
            <label className="col-span-2 flex items-center gap-2 rounded-xl bg-slate-100 px-3 text-[11.5px] font-bold text-slate-600 dark:bg-slate-900/60 dark:text-slate-300 lg:col-span-1">
              Batas hadir
              <input type="number" min={0} max={100} value={batas} onChange={(e) => gantiBatas(e.target.value)}
                className="w-12 bg-transparent py-2.5 text-center text-[12.5px] font-extrabold text-slate-800 outline-none dark:text-slate-100" />
              <Percent size={12} />
            </label>
          </div>

          {data && (
            <div className={`grid gap-2.5 ${pkl ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-3"}`}>
              {[
                { label: pkl ? "Hari kerja" : "Hari efektif", nilai: data.hariEfektif },
                ...(pkl ? [{ label: "Total hari libur", nilai: data.totalLibur ?? 0 }] : []),
                { label: "Rata-rata hadir", nilai: hitung.rata === null ? "–" : `${hitung.rata}%` },
                { label: "Perlu perhatian", nilai: hitung.perhatian },
              ].map((r) => (
                <div key={r.label} className={`${KARTU} p-3 lg:p-4`}>
                  <p className="text-base font-extrabold tabular-nums text-slate-900 dark:text-white lg:text-xl">{r.nilai}</p>
                  <p className="truncate text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 lg:text-xs">{r.label}</p>
                </div>
              ))}
            </div>
          )}

          <div className={`${KARTU} flex flex-col gap-2 p-2.5 lg:flex-row lg:items-center`}>
            <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
              {FILTER.map((f) => {
                const on = filter === f.key;
                return (
                  <button key={f.key} type="button" data-keep-style onClick={() => setFilter(f.key)}
                    className={`shrink-0 rounded-xl px-3 py-2 text-[11.5px] font-bold transition-colors ${on ? "" : "text-slate-500 hover:bg-slate-50 hover:text-[#A61B2E] dark:text-slate-400 dark:hover:bg-slate-800/60"}`}
                    style={on ? { background: GRADIEN, color: "#FFFFFF" } : undefined}>
                    {f.label} <span className="opacity-75">{f.n}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" data-keep-style onClick={() => setUrutPersen((v) => !v)} aria-pressed={urutPersen}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2.5 text-[11.5px] font-bold ${urutPersen ? "bg-[#2962FF]/15 text-[#1745B0] dark:bg-[#2962FF]/30 dark:text-[#BFDBFE]" : "bg-slate-100 text-slate-500 dark:bg-slate-900/60 dark:text-slate-400"}`}>
                <ArrowDownWideNarrow size={13} /> Terendah
              </button>
              <div className="relative min-w-0 flex-1 lg:w-60 lg:flex-none">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama atau NIS..."
                  className="w-full rounded-xl bg-slate-100 py-2.5 pl-9 pr-3 text-xs text-slate-700 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-900/60 dark:text-slate-200" />
              </div>
            </div>
          </div>

          {galat ? (
            <p className={`${KARTU} px-6 py-14 text-center text-sm font-semibold text-slate-500`}>{galat}</p>
          ) : memuat || !data ? (
            <div className="flex justify-center py-16"><Loader2 className="animate-spin text-[#2962FF]" /></div>
          ) : data.hariEfektif === 0 ? (
            <p className={`${KARTU} px-6 py-14 text-center text-sm font-semibold text-slate-500 dark:text-slate-400`}>Belum ada hari absensi pada periode ini</p>
          ) : (
            <>
              <div className="space-y-2 lg:hidden">
                {tampil.length === 0 && <p className={`${KARTU} py-10 text-center text-xs font-semibold text-slate-400`}>Tidak ada siswa</p>}
                {tampil.map((b) => (
                  <button key={b.siswaId} type="button" data-keep-style onClick={() => setDetail(b)} className={`${KARTU} block w-full p-3 text-left active:scale-[0.99]`}>
                    <div className="flex items-center gap-2.5">
                      <Avatar src={b.fotoProfil} nama={b.nama} sizePx={34} fallbackBg="#D7263D" textClassName="text-[10px] font-extrabold" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-slate-800 dark:text-slate-100">{namaSiswa(b.nama)}</p>
                        <p className="text-[10.5px] font-medium tabular-nums text-slate-500 dark:text-slate-400">H {b.HADIR} · I {b.IZIN} · S {b.SAKIT}{pkl ? ` · L ${b.LIBUR ?? 0}` : ""} · A {b.ALPA}</p>
                      </div>
                      <Lencana k={kategori(b, batas)} />
                    </div>
                    <div className="mt-2"><BatangPersen persen={b.persen} batas={batas} /></div>
                  </button>
                ))}
              </div>

              <div className={`${KARTU} hidden overflow-hidden lg:block`}>
                <div className="grid items-center gap-2 px-3 py-3" style={{ gridTemplateColumns: GRID_REKAP, backgroundColor: "#0F172A" }}>
                  <span />
                  <span />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom>Nama</JudulKolom></span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom>NIS</JudulKolom></span>
                  {daftarSt.map((k) => (
                    <span key={k} className="text-center text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom tengah>{STATUS_CFG[k].label}</JudulKolom></span>
                  ))}
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom>Kehadiran</JudulKolom></span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom>Keterangan</JudulKolom></span>
                  <span className="text-right text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom kanan>Aksi</JudulKolom></span>
                </div>
                {tampil.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800"><Users size={24} className="text-slate-300 dark:text-slate-600" /></div>
                    <p className="text-sm font-medium text-slate-400 dark:text-slate-500">Tidak ada siswa</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-50 dark:divide-slate-700/30">
                    {halaman.pageItems.map((b, idx) => (
                      <motion.div key={b.siswaId} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: idx * 0.02 }}
                        className="grid items-center gap-2 px-3 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-600"
                        style={{ gridTemplateColumns: GRID_REKAP }}>
                        <span className="text-center text-[11px] font-bold text-slate-300 dark:text-slate-600">{halaman.start + idx}</span>
                        <Avatar src={b.fotoProfil} nama={b.nama} sizePx={36} fallbackBg={avatarColor(b.nama)} textClassName="text-[10px] font-extrabold" />
                        <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{namaSiswa(b.nama)}</p>
                        <p className="truncate text-xs font-medium tabular-nums text-slate-400 dark:text-slate-500">{b.nis || "—"}</p>
                        {daftarSt.map((k) => (
                          <span key={k} className="flex justify-center">
                            <span className="inline-flex min-w-8 justify-center rounded-lg px-2 py-1 text-[11px] font-bold tabular-nums"
                              style={b[k] ? { backgroundColor: STATUS_CFG[k].bg, color: STATUS_CFG[k].clr } : { color: "#CBD5E1" }}>{b[k] ?? 0}</span>
                          </span>
                        ))}
                        <BatangPersen persen={b.persen} batas={batas} />
                        <span><Lencana k={kategori(b, batas)} /></span>
                        <div className="flex justify-end">
                          <button type="button" onClick={() => setDetail(b)}
                            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition-all hover:scale-105 hover:shadow-md active:scale-95"
                            style={{ background: "#D7263D" }}>
                            <Eye size={11} /> Lihat
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
                {tampil.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <span className="text-xs text-slate-400 dark:text-slate-500">{halaman.start}–{halaman.end} dari {tampil.length}</span>
                    <div className="flex items-center gap-2.5">
                      <PageSizeToggle value={ukuran} onChange={(v) => { setUkuran(v); setHal(0); }} />
                      {halaman.pageCount > 1 && (
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => setHal(Math.max(0, halAktif - 1))} disabled={halAktif === 0} aria-label="Sebelumnya"
                            className="flex h-7 w-7 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-500 dark:hover:bg-slate-700">
                            <ChevronLeft size={14} />
                          </button>
                          {Array.from({ length: halaman.pageCount }, (_, i) => i)
                            .filter((i) => i === 0 || i === halaman.pageCount - 1 || Math.abs(i - halAktif) <= 1)
                            .map((i, n, arr) => (
                              <span key={i} className="flex items-center">
                                {n > 0 && arr[n - 1] !== i - 1 && <span className="px-1 text-xs font-semibold text-slate-300 dark:text-slate-600">…</span>}
                                <button type="button" onClick={() => setHal(i)}
                                  className={`flex h-7 w-7 items-center justify-center rounded-xl text-xs font-bold transition-colors ${i === halAktif ? "bg-[#D7263D] text-white shadow-sm" : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700"}`}>
                                  {i + 1}
                                </button>
                              </span>
                            ))}
                          <button type="button" onClick={() => setHal(Math.min(halaman.pageCount - 1, halAktif + 1))} disabled={halAktif >= halaman.pageCount - 1} aria-label="Berikutnya"
                            className="flex h-7 w-7 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-500 dark:hover:bg-slate-700">
                            <ChevronRight size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div className="flex gap-2 lg:hidden">
                <button type="button" data-keep-style onClick={unduhPdfRekap} disabled={unduhPdf}
                  className="flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#2962FF]/10 text-sm font-bold text-[#1745B0] disabled:opacity-60 dark:bg-[#2962FF]/25 dark:text-[#BFDBFE]">
                  {unduhPdf ? <Loader2 size={15} className="animate-spin" /> : <FileText size={15} />} Unduh PDF
                </button>
                <button type="button" data-keep-style onClick={unduhExcel} disabled={unduh}
                  className="flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl text-sm font-bold disabled:opacity-60" style={{ background: GRADIEN, color: "#FFFFFF" }}>
                  {unduh ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Unduh Excel
                </button>
              </div>
            </>
          )}
        </>
      )}

      <AnimatePresence>
        {detail && (
          <motion.div className="fixed inset-0 z-70 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={(e) => { if (e.target === e.currentTarget) setDetail(null); }}>
            <motion.div initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }}
              className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl dark:bg-slate-800 sm:rounded-3xl">
              <div className="app-sheet-header flex shrink-0 items-center gap-3 px-5 py-4" style={{ background: GRADIEN, color: "#FFFFFF" }}>
                <Avatar src={detail.fotoProfil} nama={detail.nama} sizePx={36} fallbackBg="rgba(255,255,255,0.2)" textClassName="text-[10px] font-extrabold" />
                <p className="min-w-0 flex-1 truncate text-[15px] font-extrabold" style={{ color: "#FFFFFF" }}>{namaSiswa(detail.nama)}</p>
                <button type="button" data-keep-style onClick={() => setDetail(null)} aria-label="Tutup"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}><X size={16} /></button>
              </div>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                <div className={`grid gap-2 ${pkl ? "grid-cols-5" : "grid-cols-4"}`}>
                  {daftarSt.map((k) => (
                    <div key={k} className={`rounded-2xl px-2 py-2.5 text-center ${WARNA_ST[k]}`}>
                      <p className="text-lg font-extrabold tabular-nums">{detail[k] ?? 0}</p>
                      <p className="text-[10px] font-bold capitalize">{k.toLowerCase()}</p>
                    </div>
                  ))}
                </div>
                <BatangPersen persen={detail.persen} batas={batas} />
                {detail.tidakHadir.length === 0 ? (
                  <p className="rounded-2xl bg-slate-50 py-6 text-center text-xs font-semibold text-slate-500 dark:bg-slate-900/40 dark:text-slate-400">{pkl ? "Hadir setiap hari kerja" : "Hadir setiap hari"}</p>
                ) : (
                  <div className="space-y-1.5">
                    {detail.tidakHadir.map((t) => (
                      <div key={t.tanggal} className="flex items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-900/40">
                        <span className="text-[12.5px] font-semibold text-slate-700 dark:text-slate-200">{tglPanjang(t.tanggal)}</span>
                        <span className={`rounded-lg px-2 py-0.5 text-[10.5px] font-bold capitalize ${WARNA_ST[t.status]}`}>{t.status.toLowerCase()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function TombolRekapKehadiran({ kartu, pkl }: { kartu?: boolean; pkl?: boolean }) {
  const [buka, setBuka] = useState(false);

  useEffect(() => {
    if (!buka) return;
    const lama = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tutup = (e: KeyboardEvent) => { if (e.key === "Escape") setBuka(false); };
    window.addEventListener("keydown", tutup);
    return () => { document.body.style.overflow = lama; window.removeEventListener("keydown", tutup); };
  }, [buka]);

  return (
    <>
      {kartu ? (
        <button type="button" onClick={() => setBuka(true)}
          className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] active:bg-slate-50 dark:bg-[#1E293B]">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "#D7263D", color: "#FFFFFF" }}><CalendarCheck2 size={16} /></span>
          <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-slate-800 dark:text-slate-100">Rekap Kehadiran</span>
          <span className="text-[11px] font-bold text-[#A61B2E] dark:text-[#F5A3AE]">Buka</span>
        </button>
      ) : (
        <button type="button" onClick={() => setBuka(true)}
          className="flex h-10 items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600">
          <CalendarCheck2 size={14} /> Rekap Kehadiran
        </button>
      )}
      {buka && (
        <Portal>
          <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={() => setBuka(false)}>
            <div className="flex h-[94dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl dark:bg-[#0F172A] sm:h-[90vh] sm:max-w-6xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex shrink-0 items-center gap-3 px-4 py-3.5 sm:px-5" style={{ background: "linear-gradient(135deg, #A61B2E 0%, #D7263D 45%, #F0566A 100%)", color: "#FFFFFF" }}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)" }}><CalendarCheck2 size={17} /></span>
                <h2 className="min-w-0 flex-1 truncate text-sm font-extrabold sm:text-base" style={{ color: "#FFFFFF" }}>{pkl ? "Rekap Kehadiran PKL" : "Rekap Kehadiran"}</h2>
                <button type="button" aria-label="Tutup" onClick={() => setBuka(false)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}><X size={16} /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-3 sm:p-5">
                <RekapKehadiran modal pkl={pkl} />
              </div>
            </div>
          </div>
        </Portal>
      )}
    </>
  );
}
