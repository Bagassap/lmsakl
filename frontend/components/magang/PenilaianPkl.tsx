"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useIsAppMode } from "@/lib/pwaInstall";
import { Award, Building2, CalendarCheck, CalendarRange, ChevronLeft, ChevronRight, ClipboardPen, Copy, Download, ExternalLink, Link2, Link2Off, ListChecks, Loader2, Printer, MessageCircle, RefreshCw, Save, Search, Settings2, UserCheck, Users } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { namaOrang, namaSiswa } from "@/lib/nama";
import { GRADIEN_PKL, KosongPkl, SeksiPkl } from "@/components/magang/SeksiPkl";
import { AturKomponenModal, HeroInstansi, RekapPkl, UjiPkl, type DataRekap, type DataUji, type KomponenUji } from "@/components/magang/PenilaianUjiPkl";

type AspekPkl = { id: string; label: string };
type ElemenPkl = { id: string; nama: string; kelompok: { nama: string; aspek: AspekPkl[] }[] };
const aspekDari = (e: ElemenPkl) => e.kelompok.flatMap((k) => k.aspek);

type Kehadiran = { sakit: number | null; izin: number | null; alpa: number | null };
type Instansi = { tempatMagangId: string; namaTempat: string; pembimbing: string[]; jumlahSiswa: number; lengkap: number };
type SiswaNilai = {
  penempatanId: string; status: string; nama: string; nis: string; kelas: string; pembimbing: string | null;
  skor: Record<string, number>; catatan: string | null; divisi: string | null;
  kehadiran: Kehadiran; kehadiranOtomatis: { sakit: number; izin: number; alpa: number };
  total: number | null; rataRata: number | null; predikat: string | null;
};
type DataInstruktur = { nama: string; jabatan: string; nip: string; namaPimpinan: string; jabatanPimpinan: string; nipPimpinan: string };
type Detail = {
  instansi: { id: string; namaTempat: string; namaPimpinan: string | null; noWaUsaha: string | null; kontak: string | null };
  instruktur: { [K in keyof DataInstruktur]: string | null };
  link: { token: string | null; diisiAt: string | null };
  pembimbing: string[];
  siswa: SiswaNilai[];
};
type DrafSiswa = { skor: Record<string, string>; catatan: string; divisi: string; sakit: string; izin: string; alpa: string };
type Draf = Record<string, DrafSiswa>;

type ModePenilaian = "DUDI" | "LAPOR_DIRI_DUDI";

const INSTRUKTUR_KOSONG: DataInstruktur = { nama: "", jabatan: "", nip: "", namaPimpinan: "", jabatanPimpinan: "", nipPimpinan: "" };

const kelasInput = "w-full rounded-xl bg-slate-100 px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:bg-white focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900";

/** Warna penanda per elemen (E1..E4) supaya kolom skor mudah dikelompokkan. */
const WARNA_ELEMEN = ["#2962FF", "#0EA5E9", "#7C3AED", "#D7263D"];

function fmt(n: number | null) {
  if (n === null) return "–";
  return Number.isInteger(n) ? String(n) : n.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

/** Rubrik Pedoman Penilaian PKL: 91-100 Sangat Baik, 81-90 Baik, 71-80 Cukup Baik, 0-70 Kurang Baik. */
function predikat(n: number | null) {
  if (n === null) return null;
  if (n >= 91) return "Sangat Baik";
  if (n >= 81) return "Baik";
  if (n >= 71) return "Cukup Baik";
  return "Kurang Baik";
}

const bulat2 = (n: number) => Math.round(n * 100) / 100;

/** Rata-rata elemen = total skor elemen / jumlah aspek; nilai akhir = rata-rata ke-4 elemen. */
function hitung(elemen: ElemenPkl[], skor: Record<string, string>) {
  const angka = (k: string) => {
    const v = (skor[k] ?? "").trim().replace(",", ".");
    const n = Number(v);
    return v !== "" && Number.isFinite(n) ? n : null;
  };
  const perElemen = elemen.map((e) => {
    const isi = aspekDari(e).map((a) => angka(a.id));
    return isi.every((v) => v !== null) && isi.length ? bulat2((isi as number[]).reduce((a, b) => a + b, 0) / isi.length) : null;
  });
  const semua = elemen.flatMap(aspekDari).map((a) => angka(a.id)).filter((v): v is number => v !== null);
  const rataRata = perElemen.length && perElemen.every((v) => v !== null) ? bulat2((perElemen as number[]).reduce((a, b) => a + b, 0) / perElemen.length) : null;
  return { total: semua.length ? bulat2(semua.reduce((a, b) => a + b, 0)) : null, perElemen, rataRata, predikat: predikat(rataRata) };
}

const teksAngka = (v: number | null | undefined) => (v === undefined || v === null ? "" : String(v));

function drafDari(elemen: ElemenPkl[], d: Detail): Draf {
  const kunci = elemen.flatMap(aspekDari).map((a) => a.id);
  return Object.fromEntries(d.siswa.map((s) => [s.penempatanId, {
    skor: Object.fromEntries(kunci.map((k) => [k, teksAngka(s.skor[k])])),
    catatan: s.catatan ?? "",
    divisi: s.divisi ?? "",
    sakit: teksAngka(s.kehadiran.sakit),
    izin: teksAngka(s.kehadiran.izin),
    alpa: teksAngka(s.kehadiran.alpa),
  }]));
}

async function json<T>(r: Response): Promise<T> {
  const d = await r.json().catch(() => null);
  if (!r.ok) throw new Error(typeof d?.message === "string" ? d.message : "Permintaan gagal");
  return d as T;
}

function WarnaPredikat({ p }: { p: string | null }) {
  if (!p) return <span className="text-[11px] text-slate-400">–</span>;
  const warna = p === "Sangat Baik" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
    : p === "Baik" ? "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300"
      : p === "Cukup Baik" ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
        : "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300";
  return <span className={`inline-block whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-extrabold ${warna}`}>{p}</span>;
}

function nomorWa(no: string | null | undefined) {
  const d = (no ?? "").replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("62")) return d;
  if (d.startsWith("0")) return `62${d.slice(1)}`;
  if (d.startsWith("8")) return `62${d}`;
  return d;
}

function LinkInstruktur({ detail, onUbah }: { detail: Detail; onUbah: (link: Detail["link"]) => void }) {
  const toast = useToast();
  const [proses, setProses] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setOrigin(window.location.origin), 0);
    return () => clearTimeout(t);
  }, []);
  const token = detail.link.token;
  const url = token ? `${origin}/penilaian-pkl/${token}` : "";
  const wa = nomorWa(detail.instansi.noWaUsaha || detail.instansi.kontak);
  const pesanWa = `Yth. Bapak/Ibu Instruktur ${detail.instansi.namaTempat},\n\nMohon kesediaannya mengisi penilaian Praktik Kerja Lapangan (PKL) siswa SMK Ma'arif NU 01 Limpung melalui link berikut:\n${url}\n\nTerima kasih.`;

  async function aksi(jenis: "buat" | "ulang" | "hapus") {
    if (jenis === "ulang" && !window.confirm("Buat link baru? Link lama tidak bisa dipakai lagi.")) return;
    if (jenis === "hapus" && !window.confirm("Nonaktifkan link? Instruktur tidak bisa membuka link ini lagi.")) return;
    setProses(jenis);
    try {
      const r = await fetch(`/api/magang/penilaian/instansi/${encodeURIComponent(detail.instansi.id)}/link`, {
        method: jenis === "hapus" ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: jenis === "hapus" ? undefined : JSON.stringify({ baru: jenis === "ulang" }),
      });
      const d = await json<{ token: string | null }>(r);
      onUbah({ ...detail.link, token: d.token });
      toast.success(jenis === "hapus" ? "Link dinonaktifkan" : jenis === "ulang" ? "Link baru dibuat" : "Link penilaian dibuat");
    } catch (e) {
      toast.error("Gagal memproses link", e instanceof Error ? e.message : "Coba lagi");
    } finally {
      setProses(null);
    }
  }

  async function salin() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link disalin", "Kirimkan ke instruktur instansi");
    } catch {
      window.prompt("Salin link ini:", url);
    }
  }

  return (
    <SeksiPkl ikon={Link2} judul="Link Penilaian Instruktur"
      aksi={detail.link.diisiAt ? (
        <span className="shrink-0 rounded-full bg-[#2962FF]/10 px-3 py-1.5 text-[11px] font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
          Diisi {new Date(detail.link.diisiAt).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric" })}
        </span>
      ) : undefined}>
      {!token ? (
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <p className="flex-1 text-[13px] text-slate-600 dark:text-slate-300">Buat link agar instruktur di instansi bisa mengisi nilai langsung tanpa login.</p>
          <button type="button" data-keep-style disabled={!!proses} onClick={() => aksi("buat")}
            className="flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-bold disabled:opacity-60" style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
            {proses === "buat" ? <Loader2 size={15} className="animate-spin" /> : <Link2 size={15} />} Buat Link
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl bg-slate-100 py-1.5 pl-3.5 pr-1.5 dark:bg-slate-800">
            <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-slate-700 dark:text-slate-200">{url}</span>
            <button type="button" data-keep-style onClick={salin}
              className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold" style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
              <Copy size={13} /> Salin
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={wa ? `https://wa.me/${wa}?text=${encodeURIComponent(pesanWa)}` : `https://wa.me/?text=${encodeURIComponent(pesanWa)}`} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-xl bg-[#2962FF]/10 px-3.5 py-2 text-[12px] font-bold text-[#1745B0] hover:bg-[#2962FF]/15 dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
              <MessageCircle size={14} /> {wa ? "Kirim WA ke instansi" : "Bagikan via WA"}
            </a>
            <a href={url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2 text-[12px] font-bold text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300">
              <ExternalLink size={14} /> Buka
            </a>
            <button type="button" disabled={!!proses} onClick={() => aksi("ulang")}
              className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2 text-[12px] font-bold text-slate-600 hover:bg-slate-200 disabled:opacity-60 dark:bg-slate-800 dark:text-slate-300">
              {proses === "ulang" ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Buat ulang
            </button>
            <button type="button" disabled={!!proses} onClick={() => aksi("hapus")}
              className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-3.5 py-2 text-[12px] font-bold text-rose-600 hover:bg-rose-100 disabled:opacity-60 dark:bg-rose-500/15 dark:text-rose-300">
              {proses === "hapus" ? <Loader2 size={14} className="animate-spin" /> : <Link2Off size={14} />} Nonaktifkan
            </button>
          </div>
        </div>
      )}
    </SeksiPkl>
  );
}

export function PenilaianPkl({ peran }: { peran: "admin" | "guru" }) {
  const toast = useToast();
  const router = useRouter();
  const appMode = useIsAppMode();
  const [aspek, setAspek] = useState<ElemenPkl[]>([]);
  const [daftar, setDaftar] = useState<Instansi[] | null>(null);
  const [cari, setCari] = useState("");
  const [aktifId, setAktifId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [muatDetail, setMuatDetail] = useState(false);
  const [draf, setDraf] = useState<Draf>({});
  const [instruktur, setInstruktur] = useState<DataInstruktur>(INSTRUKTUR_KOSONG);
  const [berubah, setBerubah] = useState(false);
  const [simpan, setSimpan] = useState(false);
  const [unduh, setUnduh] = useState(false);
  const [cetak, setCetak] = useState<string | null>(null);
  const kunciAspek = useMemo(() => aspek.flatMap(aspekDari).map((a) => a.id), [aspek]);
  const [tp, setTp] = useState("");
  const [opsiTp, setOpsiTp] = useState<string[]>([]);
  const [komponen, setKomponen] = useState<KomponenUji[]>([]);
  const [tab, setTab] = useState("");
  const [berubahUji, setBerubahUji] = useState(false);
  const [aturKomponen, setAturKomponen] = useState(false);
  const [mode, setMode] = useState<ModePenilaian>("DUDI");
  const [simpanMode, setSimpanMode] = useState(false);
  const [dataUji, setDataUji] = useState<DataUji | null>(null);
  const [dataRekap, setDataRekap] = useState<DataRekap | null>(null);
  const [gagalTab, setGagalTab] = useState("");

  const daftarTab = [
    ...(mode === "LAPOR_DIRI_DUDI" ? komponen.map((k) => ({ key: k.id, label: k.nama })) : []),
    { key: "instansi", label: "Lembar Penilaian" },
    { key: "rekap", label: "Rekap" },
  ];
  const tabAktif = daftarTab.some((t) => t.key === tab) ? tab : daftarTab[0].key;

  const ambilDaftar = useCallback((t: string) => fetch(`/api/magang/penilaian/instansi?tp=${encodeURIComponent(t)}`, { cache: "no-store" }).then((r) => json<Instansi[]>(r)), []);

  useEffect(() => {
    let batal = false;
    Promise.all([
      fetch("/api/magang/penilaian/tahun", { cache: "no-store" }).then((r) => json<{ daftar: string[]; aktif: string }>(r)),
      fetch("/api/magang/penilaian/aspek", { cache: "no-store" }).then((r) => json<ElemenPkl[]>(r)),
      fetch("/api/magang/penilaian/komponen", { cache: "no-store" }).then((r) => json<KomponenUji[]>(r)),
      fetch("/api/magang/penilaian/mode", { cache: "no-store" }).then((r) => json<{ mode: ModePenilaian }>(r)).catch(() => ({ mode: "DUDI" as ModePenilaian })),
    ])
      .then(([t, a, k, m]) => {
        if (batal) return;
        setOpsiTp(t.daftar.includes(t.aktif) ? t.daftar : [t.aktif, ...t.daftar]);
        setTp(t.aktif);
        setAspek(a);
        setKomponen(k);
        setMode(m.mode);
      })
      .catch(() => { if (!batal) setDaftar([]); });
    return () => { batal = true; };
  }, []);

  useEffect(() => {
    if (!tp) return;
    let batal = false;
    ambilDaftar(tp)
      .then((d) => { if (!batal) setDaftar(d); })
      .catch(() => { if (!batal) setDaftar([]); });
    return () => { batal = true; };
  }, [tp, ambilDaftar]);

  useEffect(() => {
    if (!tp || tabAktif === "instansi") return;
    let batal = false;
    const url = tabAktif === "rekap"
      ? `/api/magang/penilaian/rekap?tp=${encodeURIComponent(tp)}`
      : `/api/magang/penilaian/uji/${encodeURIComponent(tabAktif)}?tp=${encodeURIComponent(tp)}`;
    fetch(url, { cache: "no-store" })
      .then((r) => (tabAktif === "rekap" ? json<DataRekap>(r).then((d) => { if (!batal) setDataRekap(d); }) : json<DataUji>(r).then((d) => { if (!batal) setDataUji(d); })))
      .catch(() => { if (!batal) setGagalTab(`${tabAktif}|${tp}`); });
    return () => { batal = true; };
  }, [tabAktif, tp, komponen, mode]);

  function bolehPindah() {
    return !(berubah || berubahUji) || window.confirm("Perubahan nilai belum disimpan. Tetap pindah?");
  }

  function gantiTab(t: string) {
    if (t === tabAktif || !bolehPindah()) return;
    setBerubah(false);
    setBerubahUji(false);
    setDataUji(null);
    setDataRekap(null);
    setTab(t);
    if (t === "instansi" && aktifId) {
      const id = aktifId;
      setAktifId(null);
      setDetail(null);
      setTimeout(() => pilih(id, true), 0);
    }
  }

  function gantiTp(t: string) {
    if (t === tp || !bolehPindah()) return;
    setBerubah(false);
    setBerubahUji(false);
    setDaftar(null);
    setAktifId(null);
    setDetail(null);
    setDataUji(null);
    setDataRekap(null);
    setTp(t);
  }

  function terapkanDetail(d: Detail) {
    setDetail(d);
    setDraf(drafDari(aspek, d));
    setInstruktur(Object.fromEntries(Object.keys(INSTRUKTUR_KOSONG).map((k) => [k, d.instruktur[k as keyof DataInstruktur] ?? ""])) as DataInstruktur);
    setBerubah(false);
  }

  async function pilih(id: string, paksa = false) {
    if (id === aktifId && !paksa) return;
    if (!paksa && (berubah || berubahUji) && !window.confirm("Perubahan nilai belum disimpan. Tetap pindah instansi?")) return;
    if (typeof window !== "undefined" && window.innerWidth < 1024) window.scrollTo({ top: 0 });
    if (tabAktif !== "instansi") {
      setBerubahUji(false);
      setAktifId(id);
      setDetail(null);
      return;
    }
    setAktifId(id);
    setDetail(null);
    setMuatDetail(true);
    try {
      terapkanDetail(await json<Detail>(await fetch(`/api/magang/penilaian/instansi/${encodeURIComponent(id)}?tp=${encodeURIComponent(tp)}`, { cache: "no-store" })));
    } catch (e) {
      toast.error("Gagal memuat instansi", e instanceof Error ? e.message : "Coba lagi");
    } finally {
      setMuatDetail(false);
    }
  }

  function ubahSkor(pid: string, k: string, v: string) {
    if (v !== "" && !/^\d{0,3}([.,]\d{0,2})?$/.test(v)) return;
    const angka = Number(v.replace(",", "."));
    if (v !== "" && angka > 100) return;
    setDraf((d) => ({ ...d, [pid]: { ...d[pid], skor: { ...d[pid].skor, [k]: v } } }));
    setBerubah(true);
  }

  function ubahIsian(pid: string, kolom: "catatan" | "divisi", v: string) {
    setDraf((d) => ({ ...d, [pid]: { ...d[pid], [kolom]: v } }));
    setBerubah(true);
  }

  function ubahHari(pid: string, kolom: "sakit" | "izin" | "alpa", v: string) {
    if (v !== "" && !/^\d{0,3}$/.test(v)) return;
    setDraf((d) => ({ ...d, [pid]: { ...d[pid], [kolom]: v } }));
    setBerubah(true);
  }

  async function kirim() {
    if (!detail || !aktifId) return;
    setSimpan(true);
    try {
      const hari = (v: string | undefined) => (v && v.trim() !== "" ? Number(v) : null);
      const nilai = detail.siswa.map((s) => {
        const d = draf[s.penempatanId];
        return {
          penempatanId: s.penempatanId,
          skor: Object.fromEntries(kunciAspek.map((k) => [k, (d?.skor[k] ?? "").replace(",", ".")]).filter(([, v]) => v !== "").map(([k, v]) => [k, Number(v)])),
          catatan: d?.catatan ?? "",
          divisi: d?.divisi ?? "",
          sakit: hari(d?.sakit),
          izin: hari(d?.izin),
          alpa: hari(d?.alpa),
        };
      });
      const hasil = await json<Detail>(await fetch(`/api/magang/penilaian/instansi/${encodeURIComponent(aktifId)}?tp=${encodeURIComponent(tp)}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ instruktur, nilai }),
      }));
      terapkanDetail(hasil);
      toast.success("Penilaian disimpan", hasil.instansi.namaTempat);
      ambilDaftar(tp).then(setDaftar).catch(() => {});
    } catch (e) {
      toast.error("Gagal menyimpan penilaian", e instanceof Error ? e.message : "Coba lagi");
    } finally {
      setSimpan(false);
    }
  }

  async function gantiMode(m: ModePenilaian) {
    if (m === mode || !bolehPindah()) return;
    setSimpanMode(true);
    try {
      const hasil = await json<{ mode: ModePenilaian }>(await fetch("/api/magang/penilaian/mode", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: m }),
      }));
      setMode(hasil.mode);
      setDataRekap(null);
      // Tab Lapor Diri hilang di mode DU/DI saja: pindah ke Lembar Penilaian dan muat ulang instansi aktif.
      if (hasil.mode === "DUDI" && tabAktif !== "instansi" && tabAktif !== "rekap") {
        setBerubahUji(false);
        setDataUji(null);
        setTab("instansi");
        if (aktifId) {
          const id = aktifId;
          setAktifId(null);
          setDetail(null);
          setTimeout(() => pilih(id, true), 0);
        }
      }
      toast.success("Mode penilaian diubah", hasil.mode === "DUDI" ? "Hanya Lembar Penilaian DU/DI" : "Lapor Diri + Lembar Penilaian DU/DI");
    } catch (e) {
      toast.error("Gagal mengubah mode", e instanceof Error ? e.message : "Coba lagi");
    } finally {
      setSimpanMode(false);
    }
  }

  async function unduhExcel() {
    setUnduh(true);
    try {
      const r = await fetch(`/api/magang/penilaian/export-excel?tp=${encodeURIComponent(tp)}`, { cache: "no-store" });
      if (!r.ok) { await json(r); return; }
      const blob = await r.blob();
      const nama = /filename="?([^";]+)"?/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? "Penilaian_PKL.xlsx";
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = nama;
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (e) {
      toast.error("Gagal mengunduh Excel", e instanceof Error ? e.message : "Coba lagi");
    } finally {
      setUnduh(false);
    }
  }

  /** Unduh PDF Lembar Penilaian / Sertifikat: satu siswa (penempatanId) atau semua siswa di instansi aktif. */
  async function cetakPdf(penempatanId?: string, jenis: "lembar" | "sertifikat" = "lembar") {
    if (!aktifId) return;
    if (berubah) { toast.error("Simpan penilaian dulu", "PDF dibuat dari data yang sudah disimpan"); return; }
    setCetak(`${jenis}:${penempatanId ?? "semua"}`);
    try {
      const qs = new URLSearchParams({ tp });
      if (penempatanId) qs.set("penempatanId", penempatanId);
      const r = await fetch(`/api/magang/penilaian/instansi/${encodeURIComponent(aktifId)}/${jenis === "sertifikat" ? "sertifikat" : "pdf"}?${qs}`, { cache: "no-store" });
      if (!r.ok) { await json(r); return; }
      const blob = await r.blob();
      const nama = /filename="?([^";]+)"?/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? "Lembar_Penilaian_PKL.pdf";
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = nama;
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (e) {
      toast.error(jenis === "sertifikat" ? "Gagal membuat sertifikat" : "Gagal membuat PDF", e instanceof Error ? e.message : "Coba lagi");
    } finally {
      setCetak(null);
    }
  }

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return (daftar ?? []).filter((i) => !q || i.namaTempat.toLowerCase().includes(q) || i.pembimbing.some((p) => p.toLowerCase().includes(q)));
  }, [daftar, cari]);


  const progres = (i: Instansi) => {
    if (tabAktif === "instansi") return { isi: i.lengkap, n: i.jumlahSiswa };
    const rows: { tempatMagangId: string; selesai: boolean }[] = tabAktif === "rekap"
      ? (dataRekap?.siswa ?? []).map((x) => ({ tempatMagangId: x.tempatMagangId, selesai: x.rataRata !== null }))
      : (dataUji?.siswa ?? []).map((x) => ({ tempatMagangId: x.tempatMagangId, selesai: x.nilai !== null }));
    const milik = rows.filter((x) => x.tempatMagangId === i.tempatMagangId);
    return { isi: milik.filter((x) => x.selesai).length, n: milik.length || i.jumlahSiswa };
  };
  const instansiAktif = daftar?.find((i) => i.tempatMagangId === aktifId) ?? null;
  const memuat = gagalTab === `${tabAktif}|${tp}`
    ? <p className="rounded-3xl bg-white py-20 text-center text-xs font-semibold text-slate-500 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B] dark:text-slate-400">Gagal memuat data penilaian</p>
    : <div className="flex justify-center rounded-3xl bg-white py-24 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B]"><Loader2 className="animate-spin text-[#2962FF]" /></div>;

  function kembaliMobile() {
    if (!aktifId) {
      router.push(`/${peran}/magang`);
      return;
    }
    if (!bolehPindah()) return;
    setBerubah(false);
    setBerubahUji(false);
    setAktifId(null);
    setDetail(null);
  }

  const judulMobile = aktifId ? (instansiAktif?.namaTempat ?? detail?.instansi.namaTempat ?? "Penilaian PKL") : "Penilaian PKL";

  return (
    <div className="space-y-4 pb-24">
      {appMode ? (
        <div data-pkl-header className="flex items-center gap-2.5 lg:hidden">
          <button type="button" onClick={kembaliMobile} aria-label="Kembali"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#D7263D] shadow-[0_6px_16px_-10px_rgba(166,27,46,0.5)] dark:bg-[#1E293B] dark:text-[#F5A3AE]">
            <ChevronLeft size={16} />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-lg font-extrabold text-slate-900 dark:text-white">{judulMobile}</h1>
        </div>
      ) : (
        <div className="relative -mx-4 -mt-4 lg:hidden" style={{ background: "#D7263D" }}>
          <div data-pkl-header className="app-header-row relative flex items-center px-4 pb-3 pt-4">
            <button type="button" onClick={kembaliMobile} aria-label="Kembali"
              className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
              <ChevronLeft size={18} />
            </button>
            <h1 className="absolute inset-x-14 truncate text-center text-base font-bold text-white">{judulMobile}</h1>
          </div>
          <div className="-mb-4 h-7 rounded-t-[28px] bg-surface dark:bg-[#0F172A]" />
        </div>
      )}

      <div className="flex flex-col gap-2.5 rounded-3xl bg-white p-2.5 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B] lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {daftarTab.map((t) => {
            const on = t.key === tabAktif;
            return (
              <button key={t.key} type="button" data-keep-style onClick={() => gantiTab(t.key)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-[12px] font-bold transition-colors lg:px-4 lg:py-2.5 lg:text-[13px] ${on ? "shadow-[0_8px_18px_-10px_rgba(215,38,61,0.8)]" : "text-slate-500 hover:bg-slate-50 hover:text-[#A61B2E] dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-[#F5A3AE]"}`}
                style={on ? { background: GRADIEN_PKL, color: "#FFFFFF" } : undefined}>{t.label}</button>
            );
          })}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <label className="relative flex min-w-0 flex-1 items-center lg:flex-none">
            <CalendarRange size={14} className="pointer-events-none absolute left-3 text-[#A61B2E] dark:text-[#F5A3AE]" />
            <select value={tp} onChange={(e) => gantiTp(e.target.value)} disabled={!tp} aria-label="Tahun pelajaran"
              className="w-full rounded-xl bg-slate-100 py-2.5 pl-8 pr-3 text-[12.5px] font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-800 dark:text-slate-200">
              {opsiTp.map((t) => <option key={t} value={t}>TP {t}</option>)}
            </select>
          </label>
          {peran === "admin" && (
            <label className="relative flex min-w-0 flex-1 items-center lg:flex-none" title="Mode penilaian PKL">
              {simpanMode ? <Loader2 size={14} className="pointer-events-none absolute left-3 animate-spin text-[#A61B2E] dark:text-[#F5A3AE]" /> : <ListChecks size={14} className="pointer-events-none absolute left-3 text-[#A61B2E] dark:text-[#F5A3AE]" />}
              <select value={mode} onChange={(e) => gantiMode(e.target.value as ModePenilaian)} disabled={simpanMode} aria-label="Mode penilaian"
                className="w-full rounded-xl bg-slate-100 py-2.5 pl-8 pr-3 text-[12.5px] font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-800 dark:text-slate-200">
                <option value="DUDI">Mode: Lembar DU/DI saja</option>
                <option value="LAPOR_DIRI_DUDI">Mode: Lapor Diri + DU/DI</option>
              </select>
            </label>
          )}
          {peran === "admin" && mode === "LAPOR_DIRI_DUDI" && (
            <button type="button" onClick={() => setAturKomponen(true)} disabled={!komponen.length}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#2962FF]/10 px-3.5 py-2.5 text-[12.5px] font-bold text-[#1745B0] hover:bg-[#2962FF]/15 disabled:opacity-50 dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
              <Settings2 size={14} /> <span className="hidden sm:inline">Atur Komponen</span>
            </button>
          )}
          <button type="button" data-keep-style onClick={unduhExcel} disabled={unduh || !tp}
            className="flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[12.5px] font-bold shadow-[0_8px_18px_-10px_rgba(215,38,61,0.8)] disabled:opacity-60" style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
            {unduh ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} <span className="hidden sm:inline">Unduh Excel</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[290px_minmax(0,1fr)]">
        <div className={`rounded-3xl bg-white p-4 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B] lg:sticky lg:top-4 lg:block ${aktifId ? "hidden" : ""}`}>
          <div className="relative mb-3">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari instansi atau pembimbing..."
              className="w-full rounded-xl bg-slate-100 py-2.5 pl-9 pr-3 text-xs text-slate-700 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-800 dark:text-slate-200" />
          </div>
          <div className="space-y-1.5 pr-0.5 lg:max-h-[calc(100vh-17rem)] lg:overflow-y-auto">
            {!daftar ? (
              <div className="flex justify-center py-10"><Loader2 className="animate-spin text-[#2962FF]" /></div>
            ) : tampil.length === 0 ? (
              <p className="py-10 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">{daftar.length ? "Instansi tidak ditemukan" : "Belum ada siswa PKL aktif"}</p>
            ) : tampil.map((i) => {
              const on = i.tempatMagangId === aktifId;
              const pr = progres(i);
              const selesai = pr.n > 0 && pr.isi === pr.n;
              return (
                <button key={i.tempatMagangId} type="button" data-keep-style onClick={() => pilih(i.tempatMagangId)}
                  className={`relative flex w-full items-center gap-3 overflow-hidden rounded-2xl p-2.5 text-left transition-colors ${on ? "bg-[#2962FF]/10 dark:bg-[#2962FF]/25" : "hover:bg-slate-50 dark:hover:bg-slate-800/60"}`}>
                  {on && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-[#2962FF]" />}
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={on ? { background: GRADIEN_PKL, color: "#FFFFFF" } : { background: "rgba(124,58,237,0.10)", color: "#A61B2E" }}><Building2 size={17} /></span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[13px] ${on ? "font-extrabold text-slate-900 dark:text-white" : "font-bold text-slate-700 dark:text-slate-200"}`}>{i.namaTempat}</span>
                    <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{i.pembimbing.length ? i.pembimbing.map(namaOrang).join(", ") : "Belum ada pembimbing"}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${selesai ? "bg-[#2962FF] text-white" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"}`}>{pr.isi}/{pr.n}</span>
                  <ChevronRight size={14} className="shrink-0 text-slate-400 lg:hidden" />
                </button>
              );
            })}
          </div>
        </div>

        <div className={`min-w-0 space-y-4 lg:block ${aktifId ? "" : "hidden"}`}>
          {!aktifId ? (
            <KosongPkl ikon={ClipboardPen} judul="Pilih instansi PKL" />
          ) : tabAktif === "rekap" ? (
            dataRekap ? <RekapPkl data={dataRekap} tempatMagangId={aktifId} namaInstansi={instansiAktif?.namaTempat ?? "-"} /> : memuat
          ) : tabAktif !== "instansi" ? (
            dataUji && dataUji.komponen.id === tabAktif
              ? <UjiPkl key={`${aktifId}|${dataUji.tp}|${JSON.stringify(dataUji.komponen)}`} data={dataUji} tempatMagangId={aktifId} namaInstansi={instansiAktif?.namaTempat ?? "-"} tp={tp} onSimpan={setDataUji} onBerubah={setBerubahUji} />
              : memuat
          ) : muatDetail || !detail ? (
            <div className="flex justify-center rounded-3xl bg-white py-24 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B]"><Loader2 className="animate-spin text-[#2962FF]" /></div>
          ) : (
            <>
              <HeroInstansi nama={detail.instansi.namaTempat} pembimbing={detail.pembimbing} jumlah={detail.siswa.length} />
              <LinkInstruktur detail={detail} onUbah={(link) => setDetail((d) => (d ? { ...d, link } : d))} />

              <SeksiPkl ikon={UserCheck} judul="Pembimbing DU/DI & Data Sertifikat">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {([
                    ["nama", "Nama pembimbing DU/DI/instansi", "Nama lengkap beserta gelar"],
                    ["jabatan", "Jabatan pembimbing", "Jabatan"],
                    ["nip", "NIP pembimbing", "Kosongkan bila tidak ada"],
                    ["namaPimpinan", "Nama pimpinan instansi", detail.instansi.namaPimpinan ?? "Nama pimpinan"],
                    ["jabatanPimpinan", "Jabatan pimpinan", "Jabatan"],
                    ["nipPimpinan", "NIP pimpinan", "Kosongkan bila tidak ada"],
                  ] as [keyof DataInstruktur, string, string][]).map(([k, label, ph]) => (
                    <label key={k} className="block">
                      <span className="mb-1.5 block text-[11.5px] font-bold text-slate-500 dark:text-slate-400">{label}</span>
                      <input value={instruktur[k]} onChange={(e) => { setInstruktur((x) => ({ ...x, [k]: e.target.value })); setBerubah(true); }}
                        placeholder={ph} className={kelasInput} />
                    </label>
                  ))}
                </div>
              </SeksiPkl>

              <SeksiPkl ikon={Users} judul="Nilai Siswa" aksi={detail.siswa.length > 0 ? (
                <div className="flex shrink-0 items-center gap-1.5">
                  <button type="button" data-keep-style onClick={() => cetakPdf()} disabled={cetak !== null} title="Unduh Lembar Penilaian PDF semua siswa (satu halaman per siswa)"
                    className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#2962FF]/10 px-3 py-2 text-[12px] font-bold text-[#1745B0] transition hover:bg-[#2962FF]/15 disabled:opacity-50 dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
                    {cetak === "lembar:semua" ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />} <span className="hidden sm:inline">Lembar Penilaian</span>
                  </button>
                  <button type="button" data-keep-style onClick={() => cetakPdf(undefined, "sertifikat")} disabled={cetak !== null} title="Unduh sertifikat PKL semua siswa yang penilaiannya lengkap"
                    className="flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500/10 px-3 py-2 text-[12px] font-bold text-emerald-700 transition hover:bg-emerald-500/15 disabled:opacity-50 dark:bg-emerald-500/20 dark:text-emerald-300">
                    {cetak === "sertifikat:semua" ? <Loader2 size={14} className="animate-spin" /> : <Award size={14} />} <span className="hidden sm:inline">Sertifikat</span>
                  </button>
                </div>
              ) : undefined}>
                {detail.siswa.length === 0 ? (
                  <p className="py-10 text-center text-xs font-semibold text-slate-500">Tidak ada siswa</p>
                ) : (
                  <>
                    <div className="hidden overflow-x-auto rounded-2xl lg:block">
                      <table className="w-full min-w-[1180px] border-collapse text-left">
                        <thead>
                          <tr style={{ backgroundColor: "#0F172A" }}>
                            <th rowSpan={2} className="w-10 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-white">No</th>
                            <th rowSpan={2} className="min-w-[190px] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-white">Nama Siswa</th>
                            {aspek.map((e, ei) => (
                              <th key={e.id} colSpan={aspekDari(e).length + 1} title={e.nama}
                                className="border-l border-white/10 px-1 py-1.5 text-center text-[9.5px] font-extrabold uppercase tracking-wide text-white"
                                style={{ background: WARNA_ELEMEN[ei % WARNA_ELEMEN.length] }}>
                                E{ei + 1} · {e.nama.length > 22 ? `${e.nama.slice(0, 20)}…` : e.nama}
                              </th>
                            ))}
                            <th rowSpan={2} className="w-16 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-white">Nilai Akhir</th>
                            <th rowSpan={2} className="w-24 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-white">Predikat</th>
                            <th rowSpan={2} className="w-20 px-1 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-white">Cetak</th>
                          </tr>
                          <tr style={{ backgroundColor: "#1E293B" }}>
                            {aspek.map((e) => (
                              <Fragment key={e.id}>
                                {aspekDari(e).map((a) => (
                                  <th key={a.id} title={a.label} className="w-12 px-1 py-2 text-center text-[10px] font-extrabold text-white">{a.id.slice(1)}</th>
                                ))}
                                <th title={`Rata-rata ${e.nama}`} className="w-12 bg-white/10 px-1 py-2 text-center text-[9.5px] font-extrabold uppercase text-white">Rata</th>
                              </Fragment>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700/40">
                          {detail.siswa.map((s, idx) => {
                            const d = draf[s.penempatanId];
                            const h = hitung(aspek, d?.skor ?? {});
                            return (
                              <tr key={s.penempatanId} className="align-middle transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                <td className="px-2 py-3 text-center text-[11px] font-bold text-slate-400">{idx + 1}</td>
                                <td className="px-3 py-3">
                                  <p className="truncate text-[13px] font-bold text-slate-800 dark:text-slate-100">{namaSiswa(s.nama)}</p>
                                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{s.kelas} · {s.nis}</p>
                                </td>
                                {aspek.map((e, ei) => (
                                  <Fragment key={e.id}>
                                    {aspekDari(e).map((a) => (
                                      <td key={a.id} className="px-0.5 py-2.5">
                                        <input inputMode="decimal" value={d?.skor[a.id] ?? ""} onChange={(ev) => ubahSkor(s.penempatanId, a.id, ev.target.value)} title={a.label}
                                          className="w-full rounded-lg bg-slate-100 px-1 py-2 text-center text-[13px] font-bold tabular-nums text-slate-800 outline-none focus:bg-white focus:ring-2 focus:ring-[#2962FF]/50 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900" />
                                      </td>
                                    ))}
                                    <td className="px-1 py-3 text-center text-[12px] font-extrabold tabular-nums" style={{ color: WARNA_ELEMEN[ei % WARNA_ELEMEN.length] }}>{fmt(h.perElemen[ei] ?? null)}</td>
                                  </Fragment>
                                ))}
                                <td className="px-2 py-3 text-center">
                                  <span className={`inline-block min-w-11 rounded-lg px-2 py-1 text-[12px] font-extrabold tabular-nums ${h.rataRata !== null ? "bg-[#2962FF] text-white" : "text-slate-400"}`}>{fmt(h.rataRata)}</span>
                                </td>
                                <td className="px-2 py-3 text-center"><WarnaPredikat p={h.predikat} /></td>
                                <td className="px-1 py-3 text-center">
                                  <div className="inline-flex gap-1">
                                    <button type="button" data-keep-style onClick={() => cetakPdf(s.penempatanId)} disabled={cetak !== null} title="Cetak Lembar Penilaian PDF"
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition hover:bg-[#2962FF]/10 hover:text-[#1745B0] disabled:opacity-50 dark:bg-slate-800 dark:text-slate-300">
                                      {cetak === `lembar:${s.penempatanId}` ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
                                    </button>
                                    <button type="button" data-keep-style onClick={() => cetakPdf(s.penempatanId, "sertifikat")} disabled={cetak !== null || h.rataRata === null}
                                      title={h.rataRata === null ? "Sertifikat tersedia setelah 12 aspek dinilai dan disimpan" : "Cetak Sertifikat PKL"}
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition hover:bg-emerald-500/10 hover:text-emerald-700 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-300">
                                      {cetak === `sertifikat:${s.penempatanId}` ? <Loader2 size={14} className="animate-spin" /> : <Award size={14} />}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="space-y-3 lg:hidden">
                      {detail.siswa.map((s) => {
                        const d = draf[s.penempatanId];
                        const h = hitung(aspek, d?.skor ?? {});
                        return (
                          <div key={s.penempatanId} className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
                            <div className="mb-3 flex items-center gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{namaSiswa(s.nama)}</p>
                                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{s.kelas} · Nilai akhir {fmt(h.rataRata)}</p>
                              </div>
                              <WarnaPredikat p={h.predikat} />
                              <button type="button" data-keep-style onClick={() => cetakPdf(s.penempatanId)} disabled={cetak !== null} title="Cetak Lembar Penilaian PDF"
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-600 disabled:opacity-50 dark:bg-slate-900 dark:text-slate-300">
                                {cetak === `lembar:${s.penempatanId}` ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
                              </button>
                              <button type="button" data-keep-style onClick={() => cetakPdf(s.penempatanId, "sertifikat")} disabled={cetak !== null || h.rataRata === null} title="Cetak Sertifikat PKL"
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-700 disabled:opacity-40 dark:bg-slate-900 dark:text-emerald-300">
                                {cetak === `sertifikat:${s.penempatanId}` ? <Loader2 size={14} className="animate-spin" /> : <Award size={14} />}
                              </button>
                            </div>
                            <div className="space-y-2.5">
                              {aspek.map((e, ei) => (
                                <div key={e.id} className="rounded-xl bg-white p-2.5 dark:bg-slate-900">
                                  <div className="mb-2 flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: WARNA_ELEMEN[ei % WARNA_ELEMEN.length] }} />
                                    <span className="min-w-0 flex-1 truncate text-[11px] font-extrabold text-slate-700 dark:text-slate-200">E{ei + 1} · {e.nama}</span>
                                    <span className="shrink-0 text-[11px] font-extrabold tabular-nums" style={{ color: WARNA_ELEMEN[ei % WARNA_ELEMEN.length] }}>{fmt(h.perElemen[ei] ?? null)}</span>
                                  </div>
                                  <div className="grid grid-cols-4 gap-1.5">
                                    {aspekDari(e).map((a) => (
                                      <label key={a.id} className="block" title={a.label}>
                                        <span className="mb-0.5 block text-center text-[10px] font-extrabold text-slate-500 dark:text-slate-400">{a.id.slice(1)}</span>
                                        <input inputMode="decimal" value={d?.skor[a.id] ?? ""} onChange={(ev) => ubahSkor(s.penempatanId, a.id, ev.target.value)}
                                          className="w-full rounded-lg bg-slate-100 px-1 py-2 text-center text-[13px] font-bold text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF]/50 dark:bg-slate-800 dark:text-slate-100" />
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </SeksiPkl>

              {detail.siswa.length > 0 && (
                <SeksiPkl ikon={CalendarCheck} judul="Divisi, Kehadiran & Catatan Guru">
                  <p className="mb-3 text-[11.5px] text-slate-500 dark:text-slate-400">
                    Kehadiran yang dikosongkan memakai rekap absensi PKL otomatis (angka abu-abu). Isi angka bila ingin menyesuaikan.
                  </p>
                  <div className="space-y-2.5">
                    {detail.siswa.map((s) => {
                      const d = draf[s.penempatanId];
                      const kelasHari = "w-full rounded-lg bg-white px-1 py-2 text-center text-[13px] font-bold tabular-nums text-slate-800 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-[#2962FF]/50 dark:bg-slate-900 dark:text-slate-100";
                      return (
                        <div key={s.penempatanId} className="grid grid-cols-1 gap-2 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/50 lg:grid-cols-[190px_200px_210px_minmax(0,1fr)] lg:items-center">
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-bold text-slate-800 dark:text-slate-100">{namaSiswa(s.nama)}</p>
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{s.kelas}</p>
                          </div>
                          <input value={d?.divisi ?? ""} onChange={(e) => ubahIsian(s.penempatanId, "divisi", e.target.value)} placeholder="Divisi / pekerjaan"
                            className="w-full rounded-lg bg-white px-2.5 py-2 text-[12px] text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-900 dark:text-slate-100" />
                          <div className="grid grid-cols-3 gap-1.5">
                            {([["sakit", "Sakit"], ["izin", "Ijin"], ["alpa", "Tanpa ket."]] as const).map(([k, label]) => (
                              <label key={k} className="block">
                                <span className="mb-0.5 block text-center text-[9.5px] font-bold text-slate-500 dark:text-slate-400">{label}</span>
                                <input inputMode="numeric" value={d?.[k] ?? ""} onChange={(e) => ubahHari(s.penempatanId, k, e.target.value)}
                                  placeholder={String(s.kehadiranOtomatis[k])} className={kelasHari} />
                              </label>
                            ))}
                          </div>
                          <textarea rows={1} value={d?.catatan ?? ""} onChange={(e) => ubahIsian(s.penempatanId, "catatan", e.target.value)} placeholder="Catatan guru pembimbing"
                            className="w-full resize-y rounded-lg bg-white px-2.5 py-2 text-[12px] text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-900 dark:text-slate-100" />
                        </div>
                      );
                    })}
                  </div>
                </SeksiPkl>
              )}

              <SeksiPkl ikon={ListChecks} judul="Aspek Penilaian">
                <div className="space-y-3">
                  {aspek.map((e, ei) => (
                    <div key={e.id} className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/50">
                      <p className="mb-2 flex items-center gap-2 text-[12.5px] font-extrabold text-slate-800 dark:text-slate-100">
                        <span className="flex h-6 w-8 shrink-0 items-center justify-center rounded-md text-[10.5px] font-extrabold text-white" style={{ background: WARNA_ELEMEN[ei % WARNA_ELEMEN.length] }}>E{ei + 1}</span>
                        {e.nama}
                      </p>
                      {e.kelompok.map((k) => (
                        <div key={k.nama} className="mb-1.5 pl-10 last:mb-0">
                          <p className="mb-1 text-[11px] font-bold italic text-slate-500 dark:text-slate-400">{k.nama}</p>
                          <ol className="space-y-1">
                            {k.aspek.map((a) => (
                              <li key={a.id} className="flex items-start gap-2 text-[12px] leading-snug text-slate-700 dark:text-slate-200">
                                <span className="w-5 shrink-0 text-right font-extrabold text-slate-400">{a.id.slice(1)}.</span>{a.label}
                              </li>
                            ))}
                          </ol>
                        </div>
                      ))}
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-2 rounded-2xl bg-slate-50 p-3 text-[11.5px] text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                    <span className="font-bold">Rubrik:</span>
                    <span>91–100 Sangat Baik</span>·<span>81–90 Baik</span>·<span>71–80 Cukup Baik</span>·<span>0–70 Kurang Baik</span>
                    <span className="w-full text-slate-500 dark:text-slate-400">Rata-rata elemen = total skor ÷ jumlah aspek. Nilai akhir = rata-rata ke-4 elemen.</span>
                  </div>
                </div>
              </SeksiPkl>
            </>
          )}
        </div>
      </div>

      {tabAktif === "instansi" && detail && berubah && (
        <div className="fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 lg:bottom-4">
          <div className="flex items-center gap-3 rounded-2xl bg-white py-2.5 pl-4 pr-2.5 shadow-[0_18px_40px_-12px_rgba(166,27,46,0.55)] dark:bg-[#1E293B]">
            <span className="text-[12.5px] font-bold text-slate-600 dark:text-slate-300">Ada perubahan yang belum disimpan</span>
            <button type="button" data-keep-style disabled={simpan} onClick={kirim}
              className="flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-bold disabled:opacity-60" style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
              {simpan ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Simpan
            </button>
          </div>
        </div>
      )}

      {aturKomponen && <AturKomponenModal komponen={komponen} onClose={() => setAturKomponen(false)} onSimpan={setKomponen} />}
    </div>
  );
}
