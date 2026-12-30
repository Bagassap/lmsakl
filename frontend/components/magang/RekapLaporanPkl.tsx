"use client";

import { tglDMY } from "@/lib/tanggal";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Building2, ChevronRight, Eye, FileSpreadsheet, Loader2, Search, Users } from "lucide-react";
import { KartuSamping, PanelDesktopShell, PilihanSelect, StatistikRingkas } from "@/components/shared/PanelDesktop";
import { TabelPaginasi, usePaginasi } from "@/components/shared/TabelPaginasi";
import { JudulKolom } from "@/components/shared/JudulKolom";
import { Avatar } from "@/components/shared/Avatar";
import { useToast } from "@/components/shared/ToastSystem";
import { avatarColorFor } from "@/components/data-siswa/shared";
import { todayJakarta } from "@/components/absensi-harian/shared";
import { AppTabs } from "@/components/app/AppUI";
import { PilMapel } from "@/components/materi/AppMateriTugasUI";
import { DokumentasiProjectModal, NavMinggu, geserTanggal } from "@/components/absensi-magang/DokumentasiProject";
import { namaOrang, namaSiswa } from "@/lib/nama";
import { useIsAppMode } from "@/lib/pwaInstall";
import { LaporDiriTable } from "./LaporDiriTable";
import { LaporanAkhirTable } from "./LaporanAkhirTable";
import { LaporanAkhirReviewModal } from "./LaporanAkhirReviewModal";
import type { LaporDiriResponse, LaporDiriRow } from "./lapor-diri-types";
import type { LaporanAkhirRow } from "./laporan-akhir-types";

type Kategori = "lapor-diri" | "laporan" | "dokumentasi";

type RekapDok = {
  penempatanId: string;
  siswa: { id: string; nama: string | null; nis: string; fotoProfil: string | null; kelas: string | null };
  tempatMagang: { id: string; namaTempat: string };
  guruPembimbing: { nama: string | null } | null;
  terisi: string[];
  libur?: string[];
  keterangan?: Record<string, string>;
  terakhir: { tanggal: string; waktuKirim: string } | null;
};

const KATEGORI: { value: Kategori; label: string }[] = [
  { value: "lapor-diri", label: "Lapor Diri" },
  { value: "laporan", label: "Laporan Akhir" },
  { value: "dokumentasi", label: "Dokumentasi Project" },
];

const STATUS_OPSI: Record<Kategori, { value: string; label: string }[]> = {
  "lapor-diri": [
    { value: "", label: "Semua status" },
    { value: "SUDAH", label: "Sudah lapor" },
    { value: "BELUM", label: "Belum lapor" },
  ],
  laporan: [
    { value: "", label: "Semua status" },
    { value: "TERKIRIM", label: "Menunggu review" },
    { value: "REVISI", label: "Perlu revisi" },
    { value: "DITERIMA", label: "Diterima" },
    { value: "BELUM", label: "Belum mengirim" },
  ],
  dokumentasi: [
    { value: "", label: "Semua status" },
    { value: "HARI_INI", label: "Sudah kirim hari ini" },
    { value: "BELUM_HARI_INI", label: "Belum kirim hari ini" },
    { value: "KOSONG", label: "Kosong minggu ini" },
  ],
};

const GRADIEN = "linear-gradient(135deg, #A61B2E 0%, #D7263D 45%, #F0566A 100%)";

function senin(t: string) {
  const d = new Date(`${t}T00:00:00Z`);
  const h = d.getUTCDay();
  d.setUTCDate(d.getUTCDate() + (h === 0 ? -6 : 1 - h));
  return d.toISOString().slice(0, 10);
}

function hariWajib(list: string[], r: RekapDok) {
  return list.length - (r.libur?.length ?? 0);
}

function ChipLibur({ r }: { r: RekapDok }) {
  const n = r.libur?.length ?? 0;
  if (!n) return null;
  const jenis = [...new Set((r.libur ?? []).map((t) => r.keterangan?.[t] ?? "Libur"))].join("/");
  return <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-700 dark:text-slate-300">{jenis} {n} hari</span>;
}

function TitikMinggu({ list, terisi, libur = [] }: { list: string[]; terisi: string[]; libur?: string[] }) {
  const ada = new Set(terisi);
  const off = new Set(libur);
  const hari = ["S", "S", "R", "K", "J", "S", "M"];
  return (
    <div className="flex items-center gap-1">
      {list.map((t, i) => (
        <span key={t} title={off.has(t) ? `${t} · Libur` : t}
          className={`flex h-6 w-6 items-center justify-center rounded-lg text-[10px] font-extrabold ${ada.has(t) ? "bg-[#2962FF] text-white" : off.has(t) ? "bg-transparent text-slate-300 line-through dark:text-slate-600" : "bg-slate-100 text-slate-400 dark:bg-slate-700 dark:text-slate-500"}`}>
          {hari[i]}
        </span>
      ))}
    </div>
  );
}

function TabelDokumentasi({ rows, list, loading, onLihat, tampilPembimbing }: {
  rows: RekapDok[]; list: string[]; loading: boolean; onLihat: (r: RekapDok) => void; tampilPembimbing: boolean;
}) {
  const paginasi = usePaginasi(rows);
  if (loading) {
    return <div className="space-y-3 p-6">{[0, 1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-700" />)}</div>;
  }
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center py-16 text-center">
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-700"><Users size={24} className="text-slate-300 dark:text-slate-500" /></div>
        <p className="text-sm font-medium text-slate-400">Tidak ada siswa PKL aktif yang ditemukan</p>
      </div>
    );
  }
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-190 text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-900/40">
            <tr>
              {["Siswa", tampilPembimbing ? "Tempat PKL & Pembimbing" : "Tempat PKL", "Minggu Ini", "Terakhir Kirim", "Aksi"].map((j) => (
                <th key={j} className="whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500"><JudulKolom>{j}</JudulKolom></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paginasi.items.map((r) => {
              const nama = namaSiswa(r.siswa.nama ?? "—");
              return (
                <tr key={r.penempatanId} className="border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50 dark:border-slate-700/40 dark:hover:bg-slate-700/40">
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar src={r.siswa.fotoProfil} nama={nama} sizePx={36} fallbackBg={avatarColorFor(nama)} textClassName="text-[10px] font-extrabold" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-800 dark:text-white">{nama}</p>
                        <p className="font-mono text-xs text-slate-400">{r.siswa.nis}{r.siswa.kelas ? ` · ${r.siswa.kelas}` : ""}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{r.tempatMagang.namaTempat}</p>
                    {tampilPembimbing && <p className="text-[11px] text-slate-400">Pembimbing: {r.guruPembimbing?.nama ? namaOrang(r.guruPembimbing.nama) : "—"}</p>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex items-center gap-2">
                      <TitikMinggu list={list} terisi={r.terisi} libur={r.libur} />
                      <span className="text-xs font-extrabold tabular-nums text-slate-700 dark:text-slate-200">{r.terisi.length}/{hariWajib(list, r)}</span>
                      <ChipLibur r={r} />
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    {r.terakhir ? `${tglDMY(r.terakhir.tanggal, { hari: "short" })} · ${r.terakhir.waktuKirim}` : "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <button type="button" data-keep-style onClick={() => onLihat(r)}
                      className="flex items-center gap-1.5 rounded-lg bg-[#2962FF]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#1745B0] hover:bg-[#2962FF]/20 dark:bg-[#2962FF]/25 dark:text-[#BFDBFE]">
                      <Eye size={11} /> Lihat
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <TabelPaginasi className="flex" {...paginasi.props} />
    </>
  );
}

function DaftarDokumentasiApp({ rows, list, onLihat }: { rows: RekapDok[]; list: string[]; onLihat: (r: RekapDok) => void }) {
  if (rows.length === 0) return <p className="py-12 text-center text-xs font-semibold text-slate-400">Tidak ada siswa PKL aktif</p>;
  return (
    <div className="space-y-2.5">
      {rows.map((r) => {
        const nama = namaSiswa(r.siswa.nama ?? "—");
        return (
          <button key={r.penempatanId} type="button" data-keep-style onClick={() => onLihat(r)}
            className="flex w-full flex-col gap-2.5 rounded-2xl bg-white p-3 text-left shadow-[0_4px_16px_-8px_rgba(15,23,42,0.18)] dark:bg-[#1E293B]">
            <div className="flex w-full items-center gap-2.5">
              <Avatar src={r.siswa.fotoProfil} nama={nama} sizePx={36} fallbackBg={avatarColorFor(nama)} textClassName="text-[10px] font-extrabold" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{nama}</p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{r.tempatMagang.namaTempat}</p>
              </div>
              <span className="shrink-0 rounded-md bg-[#2962FF]/10 px-1.5 py-0.5 text-[10.5px] font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">{r.terisi.length}/{hariWajib(list, r)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <TitikMinggu list={list} terisi={r.terisi} libur={r.libur} />
              <ChipLibur r={r} />
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function RekapLaporanPkl({ peran }: { peran: "admin" | "guru" }) {
  const toast = useToast();
  const appMode = useIsAppMode();
  const hariIni = todayJakarta();

  const [kategori, setKategori] = useState<Kategori>("lapor-diri");
  const [status, setStatus] = useState("");
  const [instansi, setInstansi] = useState("");
  const [cari, setCari] = useState("");
  const [acuan, setAcuan] = useState(hariIni);

  const [laporDiri, setLaporDiri] = useState<LaporDiriResponse | null>(null);
  const [laporan, setLaporan] = useState<LaporanAkhirRow[]>([]);
  const [dok, setDok] = useState<{ tanggalList: string[]; rows: RekapDok[] } | null>(null);
  const [memuat, setMemuat] = useState({ ld: true, la: true, dk: true });
  const [review, setReview] = useState<LaporanAkhirRow | null>(null);
  const [lihatDok, setLihatDok] = useState<RekapDok | null>(null);
  const [unduh, setUnduh] = useState(false);

  const muatLaporDiri = useCallback(async () => {
    setMemuat((m) => ({ ...m, ld: true }));
    try {
      const res = await fetch("/api/magang/lapor-diri", { cache: "no-store" });
      const d = await res.json().catch(() => null);
      setLaporDiri(d && Array.isArray(d.rows) ? d : { summary: { total: 0, sudahLapor: 0, belumLapor: 0 }, rows: [] });
    } catch {
      toast.error("Gagal memuat data lapor diri PKL", "");
    } finally {
      setMemuat((m) => ({ ...m, ld: false }));
    }
  }, [toast]);

  const muatLaporan = useCallback(async () => {
    setMemuat((m) => ({ ...m, la: true }));
    try {
      const res = await fetch("/api/magang/laporan-akhir", { cache: "no-store" });
      const d = await res.json().catch(() => null);
      setLaporan(Array.isArray(d) ? d : []);
    } catch {
      toast.error("Gagal memuat data laporan akhir PKL", "");
    } finally {
      setMemuat((m) => ({ ...m, la: false }));
    }
  }, [toast]);

  const muatDok = useCallback(async () => {
    setMemuat((m) => ({ ...m, dk: true }));
    try {
      const res = await fetch(`/api/magang/dokumentasi/rekap?tanggal=${acuan}`, { cache: "no-store" });
      const d = await res.json().catch(() => null);
      setDok(d && Array.isArray(d.rows) ? d : { tanggalList: [], rows: [] });
    } catch {
      toast.error("Gagal memuat rekap dokumentasi", "");
    } finally {
      setMemuat((m) => ({ ...m, dk: false }));
    }
  }, [acuan, toast]);

  useEffect(() => { muatLaporDiri(); }, [muatLaporDiri]);
  useEffect(() => { muatLaporan(); }, [muatLaporan]);
  useEffect(() => { muatDok(); }, [muatDok]);

  function gantiKategori(k: Kategori) {
    setKategori(k);
    setStatus("");
  }

  async function handleReview(penempatanId: string, st: "DITERIMA" | "REVISI", pesanRevisi?: string) {
    const res = await fetch(`/api/magang/laporan-akhir/${penempatanId}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: st, pesanRevisi }),
    });
    if (res.ok) {
      toast.success(st === "DITERIMA" ? "Laporan diterima" : "Revisi terkirim", "");
      muatLaporan();
    } else {
      const d = await res.json().catch(() => null);
      toast.error(d?.message ?? "Gagal memperbarui status", "");
    }
  }

  async function unduhRekap() {
    setUnduh(true);
    try {
      const res = await fetch("/api/magang/rekap-laporan/export-excel", { cache: "no-store" });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        toast.error("Gagal mengunduh rekap", d?.message ?? "");
        return;
      }
      const blob = await res.blob();
      const nama = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "RekapPKL.xlsx";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nama;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      toast.error("Gagal mengunduh rekap", "Periksa koneksi internet Anda");
    } finally {
      setUnduh(false);
    }
  }

  const q = cari.trim().toLowerCase();
  const cocok = useCallback((s: { nama: string | null; nis: string }, t: { id: string; namaTempat: string }) =>
    (!instansi || t.id === instansi)
    && (!q || (s.nama ?? "").toLowerCase().includes(q) || s.nis.toLowerCase().includes(q) || t.namaTempat.toLowerCase().includes(q)), [instansi, q]);

  const ldRows = useMemo(() => (laporDiri?.rows ?? []).filter((r: LaporDiriRow) =>
    cocok(r.siswa, r.tempatMagang) && (!status || (status === "SUDAH" ? r.sudahLapor : !r.sudahLapor))), [laporDiri, cocok, status]);
  const laRows = useMemo(() => laporan.filter((r) =>
    cocok(r.siswa, r.tempatMagang) && (!status || (status === "BELUM" ? !r.laporan : r.laporan?.status === status))), [laporan, cocok, status]);
  const dkRows = useMemo(() => (dok?.rows ?? []).filter((r) =>
    cocok(r.siswa, r.tempatMagang)
    && (!status
      || (status === "HARI_INI" && r.terisi.includes(hariIni))
      || (status === "BELUM_HARI_INI" && !r.terisi.includes(hariIni) && !r.libur?.includes(hariIni))
      || (status === "KOSONG" && r.terisi.length === 0 && hariWajib(dok?.tanggalList ?? [], r) > 0))), [dok, cocok, status, hariIni]);

  const instansiList = useMemo(() => {
    const sumber: { tempatMagang: { id: string; namaTempat: string } }[] =
      kategori === "lapor-diri" ? laporDiri?.rows ?? [] : kategori === "laporan" ? laporan : dok?.rows ?? [];
    const peta = new Map<string, { id: string; nama: string; n: number }>();
    sumber.forEach((r) => {
      const g = peta.get(r.tempatMagang.id) ?? { id: r.tempatMagang.id, nama: r.tempatMagang.namaTempat, n: 0 };
      g.n += 1;
      peta.set(r.tempatMagang.id, g);
    });
    return [...peta.values()].sort((a, b) => a.nama.localeCompare(b.nama, "id", { sensitivity: "base" }));
  }, [kategori, laporDiri, laporan, dok]);

  const statistik = useMemo(() => {
    if (kategori === "lapor-diri") {
      const rows = laporDiri?.rows ?? [];
      const sudah = rows.filter((r) => r.sudahLapor).length;
      const belum = rows.length - sudah;
      return {
        persen: rows.length ? Math.round((sudah / rows.length) * 100) : 0,
        labelPersen: "siswa sudah lapor diri",
        status: { teks: belum === 0 ? "Semua sudah lapor" : `${belum} belum lapor`, ok: belum === 0 },
        segmen: [{ label: "Sudah lapor", nilai: sudah, warna: "#22A06B" }, { label: "Belum lapor", nilai: belum, warna: "#D97706" }],
        kaki: [{ label: "Total siswa", nilai: `${rows.length}` }, { label: "Total unggahan", nilai: `${rows.reduce((a, r) => a + (r.jumlah ?? 0), 0)}` }],
      };
    }
    if (kategori === "laporan") {
      const n = (st: string) => laporan.filter((r) => r.laporan?.status === st).length;
      const belum = laporan.filter((r) => !r.laporan).length;
      return {
        persen: laporan.length ? Math.round((n("DITERIMA") / laporan.length) * 100) : 0,
        labelPersen: "laporan akhir diterima",
        status: { teks: n("TERKIRIM") === 0 ? "Tidak ada antrean" : `${n("TERKIRIM")} perlu direview`, ok: n("TERKIRIM") === 0 },
        segmen: [
          { label: "Diterima", nilai: n("DITERIMA"), warna: "#22A06B" },
          { label: "Menunggu review", nilai: n("TERKIRIM"), warna: "#2962FF" },
          { label: "Perlu revisi", nilai: n("REVISI"), warna: "#D97706" },
          { label: "Belum mengirim", nilai: belum, warna: "#94A3B8" },
        ],
        kaki: [{ label: "Total siswa", nilai: `${laporan.length}` }, { label: "Sudah mengirim", nilai: `${laporan.length - belum}` }],
      };
    }
    const rows = dok?.rows ?? [];
    const daftarTgl = dok?.tanggalList ?? [];
    const wajibHariIni = rows.filter((r) => !r.libur?.includes(hariIni));
    const liburHariIni = rows.length - wajibHariIni.length;
    const sudah = wajibHariIni.filter((r) => r.terisi.includes(hariIni)).length;
    const kosong = rows.filter((r) => r.terisi.length === 0 && hariWajib(daftarTgl, r) > 0).length;
    const totalWajib = rows.reduce((t, r) => t + hariWajib(daftarTgl, r), 0);
    const rata = totalWajib ? Math.round((rows.reduce((t, r) => t + r.terisi.length, 0) / totalWajib) * 100) : 0;
    return {
      persen: wajibHariIni.length ? Math.round((sudah / wajibHariIni.length) * 100) : 0,
      labelPersen: "siswa kirim dokumentasi hari ini",
      status: { teks: kosong === 0 ? "Semua aktif minggu ini" : `${kosong} kosong minggu ini`, ok: kosong === 0 },
      segmen: [
        { label: "Sudah kirim hari ini", nilai: sudah, warna: "#2962FF" },
        { label: "Belum kirim hari ini", nilai: wajibHariIni.length - sudah, warna: "#D97706" },
        ...(liburHariIni ? [{ label: "Libur hari ini", nilai: liburHariIni, warna: "#94A3B8" }] : []),
      ],
      kaki: [{ label: "Total siswa", nilai: `${rows.length}` }, { label: "Hari terisi minggu ini", nilai: `${rata}%` }],
    };
  }, [kategori, laporDiri, laporan, dok, hariIni]);

  const jumlah = kategori === "lapor-diri" ? ldRows.length : kategori === "laporan" ? laRows.length : dkRows.length;
  const tanggalList = dok?.tanggalList ?? [];
  const bolehMaju = senin(acuan) < senin(hariIni);
  const navMinggu = <NavMinggu list={tanggalList} onGeser={(a) => setAcuan(geserTanggal(acuan, a * 7))} bolehMaju={bolehMaju} />;

  const tombolUnduh = (
    <button type="button" onClick={unduhRekap} disabled={unduh}
      className="flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white disabled:opacity-60" style={{ background: GRADIEN }}>
      {unduh ? <Loader2 size={14} className="animate-spin" /> : <FileSpreadsheet size={14} />} Unduh Rekap Excel
    </button>
  );

  return (
    <>
      <PanelDesktopShell
        judul="Rekap & Laporan PKL"
        aksi={tombolUnduh}
        kolomFilter={kategori === "dokumentasi" ? 4 : 3}
        filter={<>
          <PilihanSelect label="Kategori" value={kategori} onChange={gantiKategori} options={KATEGORI} />
          <PilihanSelect label="Status" value={status} onChange={setStatus} options={STATUS_OPSI[kategori]} />
          <PilihanSelect label="Tempat PKL" value={instansi} onChange={setInstansi}
            options={[{ value: "", label: "Semua tempat" }, ...instansiList.map((i) => ({ value: i.id, label: i.nama }))]} />
          {kategori === "dokumentasi" && <div className="self-center">{navMinggu}</div>}
        </>}
        sampingIkutTinggi
        judulData={KATEGORI.find((k) => k.value === kategori)!.label}
        jumlah={jumlah}
        cari={cari}
        onCari={setCari}
        placeholderCari="Cari siswa, NIS, tempat…"
        tabel={kategori === "lapor-diri"
          ? <LaporDiriTable loading={memuat.ld} rows={ldRows} showPembimbing={peran === "admin"} tanpaBingkai />
          : kategori === "laporan"
            ? <LaporanAkhirTable loading={memuat.la} rows={laRows} showPembimbing={peran === "admin"} onOpen={setReview} tanpaBingkai />
            : <TabelDokumentasi rows={dkRows} list={tanggalList} loading={memuat.dk} onLihat={setLihatDok} tampilPembimbing={peran === "admin"} />}
        samping={<>
          <KartuSamping judul="Statistik" ikon={<BarChart3 size={18} />}>
            <StatistikRingkas {...statistik} />
          </KartuSamping>
          <KartuSamping judul={`Tempat PKL (${instansiList.length})`} ikon={<Building2 size={18} />} warnaIkon="#FFF4E0" className="flex flex-col">
            <div className="-mr-2 mt-3 min-h-0 flex-1 space-y-1 overflow-y-auto pr-2">
              {instansiList.length === 0 ? (
                <p className="py-6 text-center text-xs font-semibold text-slate-400">Belum ada tempat PKL</p>
              ) : instansiList.map((i) => (
                <button key={i.id} type="button" onClick={() => setInstansi(instansi === i.id ? "" : i.id)}
                  className={`flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors ${instansi === i.id ? "bg-[#D7263D]/10 dark:bg-[#D7263D]/30" : "hover:bg-slate-50 dark:hover:bg-slate-700/50"}`}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF4E0] text-[#B45309] dark:bg-slate-700 dark:text-[#FDBA74]"><Building2 size={15} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-slate-800 dark:text-slate-100">{i.nama}</span>
                    <span className="block truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{i.n} siswa</span>
                  </span>
                  <ChevronRight size={14} className="shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          </KartuSamping>
        </>}
      />

      {appMode && (
        <div className="space-y-4 lg:hidden">
          <div data-pkl-header>
            <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">PKL</p>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Rekap &amp; Laporan PKL</h1>
          </div>
          <AppTabs tabs={[["lapor-diri", "Lapor Diri"], ["laporan", "Laporan Akhir"], ["dokumentasi", "Dokumentasi"]] as const}
            value={kategori} onChange={gantiKategori} layoutId={`app-rekap-${peran}-tab`} />

          <div className="grid grid-cols-3 gap-2">
            {statistik.segmen.slice(0, 3).map((s) => (
              <div key={s.label} className="rounded-2xl bg-white p-3 shadow-[0_4px_16px_-8px_rgba(15,23,42,0.18)] dark:bg-[#1E293B]">
                <p className="text-lg font-black tabular-nums text-slate-900 dark:text-white">{s.nilai}</p>
                <p className="mt-0.5 flex items-center gap-1 truncate text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: s.warna }} />{s.label}
                </p>
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 rounded-2xl bg-white px-3.5 py-2.5 shadow-[0_4px_16px_-8px_rgba(15,23,42,0.18)] focus-within:ring-2 focus-within:ring-[#2962FF] dark:bg-[#1E293B]">
            <Search size={15} className="shrink-0 text-slate-400" />
            <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari siswa, NIS, tempat…" aria-label="Cari siswa"
              className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100" />
          </label>

          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {STATUS_OPSI[kategori].map((o) => (
              <PilMapel key={o.value} aktif={status === o.value} onClick={() => setStatus(o.value)}>{o.value ? o.label : "Semua"}</PilMapel>
            ))}
          </div>

          {kategori === "dokumentasi" && navMinggu}

          {kategori === "lapor-diri" ? (
            <LaporDiriTable loading={memuat.ld} rows={ldRows} showPembimbing={peran === "admin"} mobileNative />
          ) : kategori === "laporan" ? (
            <LaporanAkhirTable loading={memuat.la} rows={laRows} showPembimbing={peran === "admin"} onOpen={setReview} mobileNative />
          ) : memuat.dk ? (
            <div className="space-y-2.5">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-white dark:bg-[#1E293B]" />)}</div>
          ) : (
            <DaftarDokumentasiApp rows={dkRows} list={tanggalList} onLihat={setLihatDok} />
          )}

          <button type="button" onClick={unduhRekap} disabled={unduh}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold text-white disabled:opacity-60" style={{ background: GRADIEN }}>
            {unduh ? <Loader2 size={15} className="animate-spin" /> : <FileSpreadsheet size={15} />} Unduh Rekap Excel
          </button>
        </div>
      )}

      <LaporanAkhirReviewModal row={review} onClose={() => setReview(null)} onReview={handleReview} />
      {lihatDok && (
        <DokumentasiProjectModal siswaIdAwal={lihatDok.siswa.id} tanggalAwal={acuan} onClose={() => setLihatDok(null)} />
      )}
    </>
  );
}

