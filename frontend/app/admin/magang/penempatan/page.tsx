"use client";

import { JudulKolom } from "@/components/shared/JudulKolom";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { BarChart3, Building2, ChevronLeft, ChevronRight, Clock, FileClock, FileDown, FileText, Loader2, Search, Trash2, Users } from "lucide-react";
import { BelumIsiFormModal } from "@/components/magang/BelumIsiFormModal";
import { KartuSamping, PanelDesktopShell, PilihanSelect, StatistikRingkas } from "@/components/shared/PanelDesktop";
import { useToast } from "@/components/shared/ToastSystem";

import { KelolaTempatModal } from "@/components/magang/KelolaTempatModal";
import { PenempatanTempatModal } from "@/components/magang/PenempatanTempatModal";
import { FormSiswaModal } from "@/components/magang/FormSiswaModal";
import { PengajuanPklModal } from "@/components/magang/PengajuanPklModal";
import { EditPenempatanModal } from "@/components/magang/EditPenempatanModal";
import type { PenempatanStatusFilter } from "@/components/magang/PenempatanFilterBar";
import { KuotaTerpenuhiChip } from "@/components/magang/KuotaTerpenuhiChip";
import { UnduhRekapPklButton } from "@/components/magang/UnduhRekapPklButton";
import { TablePager, usePagedList } from "@/components/shared/TablePager";
import { StatusFilterCard, type StatusFilterItem } from "@/components/magang/StatusFilterCard";
import { formatAlamat, type PendaftaranMagang, type TempatMagang, type PenempatanMagang, type StatusPenempatan } from "@/components/magang/types";
import { namaSiswa } from "@/lib/nama";
import { useAutoRefresh } from "@/lib/useAutoRefresh";

type GuruOption = { id: string; user: { id: string; nama: string } };

const CHIP_STATUS: { value: StatusPenempatan; label: string; bg: string; clr: string }[] = [
  { value: "MENUNGGU", label: "menunggu", bg: "#FDECEE", clr: "#D7263D" },
  { value: "AKTIF", label: "aktif", bg: "#E4F5EC", clr: "#22A06B" },
  { value: "SELESAI", label: "selesai", bg: "#FFF4E0", clr: "#D97706" },
  { value: "BATAL", label: "batal", bg: "#FEE2E2", clr: "#DC2626" },
];

const GRID_COLS = "2.5rem minmax(9rem,1fr) minmax(10rem,1.3fr) minmax(9rem,13rem) 13.5rem";

const STATUS_FILTER: Omit<StatusFilterItem<PenempatanStatusFilter>, "count">[] = [
  { value: "", label: "Semua", bg: "#E0F2FE", clr: "#0EA5E9", icon: Users },
  { value: "MENUNGGU", label: "Perlu diproses", bg: "#FDECEE", clr: "#D7263D", icon: Clock },
];

export default function AdminMagangPenempatanPage() {
  const router = useRouter();
  const toast = useToast();
  const [tempatList, setTempatList] = useState<TempatMagang[]>([]);
  const [penempatanList, setPenempatanList] = useState<PenempatanMagang[]>([]);
  const [guruList, setGuruList] = useState<GuruOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showKelolaTempat, setShowKelolaTempat] = useState(false);
  const [pengajuanRows, setPengajuanRows] = useState<PenempatanMagang[] | null>(null);
  const [editTarget, setEditTarget] = useState<PenempatanMagang | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<PenempatanStatusFilter>("");
  const [kelasFilter, setKelasFilter] = useState("");
  const [guruFilter, setGuruFilter] = useState("");
  const [bukaBelumIsi, setBukaBelumIsi] = useState(false);
  const [bukaTempat, setBukaTempat] = useState<string | null>(null);
  const [terverifikasi, setTerverifikasi] = useState<PendaftaranMagang[]>([]);
  const [unduhId, setUnduhId] = useState<string | null>(null);
  const [hapusId, setHapusId] = useState<string | null>(null);
  const [formTempat, setFormTempat] = useState<string | null>(null);

  const loadTempat = useCallback(async () => {
    const res = await fetch("/api/magang/tempat", { cache: "no-store" });
    const list = await res.json().catch(() => []);
    setTempatList(Array.isArray(list) ? list : []);
  }, []);

  const loadTerverifikasi = useCallback(async () => {
    const res = await fetch("/api/magang/pendaftaran?status=DITERIMA", { cache: "no-store" });
    const list = await res.json().catch(() => []);
    setTerverifikasi(Array.isArray(list) ? list : []);
  }, []);

  async function hapusInstansi(g: { id: string; nama: string; rows: PenempatanMagang[]; terdaftar: number; belum: PendaftaranMagang[] }) {
    const ket = g.rows.length > 0
      ? `"${g.nama}" beserta ${g.rows.length} data penempatan siswa di dalamnya akan dihapus permanen.`
      : `"${g.nama}" akan dihapus permanen.`;
    const ok = await toast.confirm("Hapus instansi ini?", ket);
    if (!ok) return;
    setHapusId(g.id);
    try {
      const res = await fetch(`/api/magang/tempat/${g.id}?paksa=1`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Instansi dihapus", g.nama);
        loadPenempatan(); loadTempat(); loadTerverifikasi();
      } else {
        const d = await res.json().catch(() => null);
        toast.error(d?.message ?? "Gagal menghapus instansi", "");
      }
    } finally {
      setHapusId(null);
    }
  }

  async function unduhSurat(id: string) {
    setUnduhId(id);
    try {
      const res = await fetch(`/api/magang/tempat/${id}/surat-permohonan`, { cache: "no-store" });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        toast.error(d?.message ?? "Gagal membuat surat permohonan", "");
        return;
      }
      const blob = await res.blob();
      const nama = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "Surat_Permohonan_PKL.docx";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nama;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setUnduhId(null);
    }
  }

  const loadPenempatan = useCallback(async () => {
    const res = await fetch("/api/magang/penempatan", { cache: "no-store" });
    const list = await res.json().catch(() => []);
    setPenempatanList(Array.isArray(list) ? list : []);
  }, []);

  const loadGuru = useCallback(async () => {
    const res = await fetch("/api/kelas/guru-list", { cache: "no-store" });
    const list = await res.json().catch(() => []);
    setGuruList(Array.isArray(list) ? list : []);
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([loadTempat(), loadPenempatan(), loadGuru(), loadTerverifikasi()]).finally(() => setLoading(false));
  }, [loadTempat, loadPenempatan, loadGuru, loadTerverifikasi]);
  const segarkan = useCallback(() => { loadTempat(); loadPenempatan(); loadTerverifikasi(); }, [loadTempat, loadPenempatan, loadTerverifikasi]);
  useAutoRefresh(segarkan);

  async function ubahStatus(p: PenempatanMagang, status: StatusPenempatan) {
    setBusyId(p.id);
    try {
      const res = await fetch(`/api/magang/penempatan/${p.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) { toast.success("Status penempatan diperbarui", ""); loadPenempatan(); loadTempat(); }
      else {
        const d = await res.json().catch(() => null);
        toast.error(d?.message ?? "Gagal mengubah status", "");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function verifikasiInstansi(tempatId: string, namaInstansi: string, siap: PenempatanMagang[], guruId: string) {
    const ok = await toast.confirm("Verifikasi instansi ini?", `${siap.length} siswa di ${namaInstansi} akan diverifikasi sekaligus.`, "Ya, verifikasi");
    if (!ok) return false;
    try {
      const res = await fetch(`/api/magang/penempatan/tempat/${tempatId}/verifikasi`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ penempatanIds: siap.map((r) => r.id), ...(guruId ? { guruPembimbingId: guruId } : {}) }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(d?.message ?? "Gagal memverifikasi instansi", "");
        return false;
      }
      toast.success("Instansi diverifikasi", d?.dilewati ? `${d.diverifikasi} siswa diverifikasi, ${d.dilewati} dilewati.` : `${d?.diverifikasi ?? siap.length} siswa di ${namaInstansi}.`);
      await Promise.all([loadPenempatan(), loadTempat()]);
      return true;
    } catch {
      toast.error("Tidak dapat terhubung ke server", "");
      return false;
    }
  }

  async function batalVerifikasi(p: PenempatanMagang) {
    const nama = namaSiswa(p.siswa.nama ?? p.siswa.user?.nama ?? "—");
    const ok = await toast.confirm("Batalkan verifikasi?", `Penempatan ${nama} kembali menunggu verifikasi dan guru pembimbingnya dilepas.`, "Ya, batalkan");
    if (!ok) return false;
    setBusyId(p.id);
    try {
      const res = await fetch(`/api/magang/penempatan/${p.id}/batal-verifikasi`, { method: "POST" });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        toast.error(d?.message ?? "Gagal membatalkan verifikasi", "");
        return false;
      }
      toast.success("Verifikasi dibatalkan", nama);
      loadPenempatan(); loadTempat();
      return true;
    } catch {
      toast.error("Tidak dapat terhubung ke server", "");
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function hapus(p: PenempatanMagang) {
    const nama = namaSiswa(p.siswa.nama ?? p.siswa.user?.nama ?? "—");
    const ok = await toast.confirm(
      "Hapus penempatan ini?",
      `Penempatan ${nama} di "${p.tempatMagang.namaTempat}" akan dihapus.`,
    );
    if (!ok) return;
    setBusyId(p.id);
    try {
      const res = await fetch(`/api/magang/penempatan/${p.id}`, { method: "DELETE" });
      if (res.ok) { toast.success("Penempatan dihapus", ""); loadPenempatan(); loadTempat(); }
      else {
        const d = await res.json().catch(() => null);
        toast.error(d?.message ?? "Gagal menghapus penempatan", "");
      }
    } finally {
      setBusyId(null);
    }
  }

  const displayList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const nm = (p: PenempatanMagang) => (p.siswa.nama ?? p.siswa.user?.nama ?? "").toLowerCase();
    const cmp = (a: string, b: string) => a.localeCompare(b, "id");
    return penempatanList
      .filter((p) => (statusFilter ? p.status === statusFilter : true))
      .filter((p) => !kelasFilter || p.siswa.kelas.nama === kelasFilter)
      .filter((p) => !guruFilter || (guruFilter === "-" ? !p.guruPembimbing : p.guruPembimbing?.user.id === guruFilter))
      .filter((p) => {
        if (!q) return true;
        const nama = (p.siswa.nama ?? p.siswa.user?.nama ?? "").toLowerCase();
        return nama.includes(q) || p.siswa.nis.includes(q) || p.tempatMagang.namaTempat.toLowerCase().includes(q) || (p.guruPembimbing?.user.nama ?? "").toLowerCase().includes(q) || p.siswa.kelas.nama.toLowerCase().includes(q);
      })
      .sort((a, b) =>
        cmp(a.tempatMagang.namaTempat, b.tempatMagang.namaTempat)
        || cmp(a.guruPembimbing?.user.nama ?? "\uffff", b.guruPembimbing?.user.nama ?? "\uffff")
        || cmp(nm(a), nm(b)));
  }, [penempatanList, search, statusFilter, kelasFilter, guruFilter]);

  const grup = useMemo(() => {
    const map = new Map<string, { id: string; nama: string; alamat: string; rows: PenempatanMagang[]; terdaftar: number; belum: PendaftaranMagang[] }>();
    displayList.forEach((p) => {
      const g = map.get(p.tempatMagang.id) ?? { id: p.tempatMagang.id, nama: p.tempatMagang.namaTempat, alamat: formatAlamat(p.tempatMagang), rows: [], terdaftar: 0, belum: [] };
      g.rows.push(p);
      map.set(p.tempatMagang.id, g);
    });
    const q = search.trim().toLowerCase();
    const sudahIsi = new Set(penempatanList.filter((p) => p.status === "MENUNGGU" || p.status === "AKTIF").map((p) => p.siswa.id));
    terverifikasi.forEach((d) => {
      const t = d.tempatMagang;
      if (!t || (d.siswa && sudahIsi.has(d.siswa.id))) return;
      if (guruFilter || (kelasFilter && d.siswa?.kelas?.nama !== kelasFilter)) return;
      if (!map.has(t.id)) {
        if (statusFilter) return;
        if (q && !t.namaTempat.toLowerCase().includes(q)) return;
      }
      const g = map.get(t.id) ?? { id: t.id, nama: t.namaTempat, alamat: formatAlamat(t), rows: [], terdaftar: 0, belum: [] };
      g.terdaftar += 1;
      g.belum.push(d);
      map.set(t.id, g);
    });
    const urut: Record<string, number> = { MENUNGGU: 0, AKTIF: 1, SELESAI: 2, BATAL: 3 };
    return [...map.values()]
      .map((g) => ({ ...g, rows: [...g.rows].sort((a, b) => urut[a.status] - urut[b.status]) }))
      .sort((a, b) => Number(b.rows.some((r) => r.status === "MENUNGGU")) - Number(a.rows.some((r) => r.status === "MENUNGGU"))
        || a.nama.localeCompare(b.nama, "id", { sensitivity: "base" }));
  }, [displayList, terverifikasi, search, statusFilter, penempatanList, kelasFilter, guruFilter]);

  const grupForm = formTempat ? grup.find((g) => g.id === formTempat) ?? null : null;
  const grupBuka = bukaTempat ? grup.find((g) => g.id === bukaTempat) ?? null : null;
  const pg = usePagedList(grup, `${statusFilter}|${search}|${kelasFilter}|${guruFilter}`);
  const tempatPenuh = useMemo(() => new Set(tempatList.filter((t) => t.penuh).map((t) => t.id)), [tempatList]);

  const kelasOpsi = Array.from(new Set(penempatanList.map((p) => p.siswa.kelas.nama))).sort((a, b) => a.localeCompare(b, "id"));
  const pembimbingOpsi = Array.from(new Map(penempatanList.filter((p) => p.guruPembimbing).map((p) => [p.guruPembimbing!.user.id, p.guruPembimbing!.user.nama])).entries())
    .sort((a, b) => a[1].localeCompare(b[1], "id"));
  const jumlahStatus = (st: StatusPenempatan) => penempatanList.filter((p) => p.status === st).length;
  const sudahIsiForm = new Set(penempatanList.filter((p) => p.status === "MENUNGGU" || p.status === "AKTIF").map((p) => p.siswa.id));
  const daftarBelumIsi = terverifikasi.filter((d) => d.siswa && !sudahIsiForm.has(d.siswa.id));
  const belumIsiForm = daftarBelumIsi.length;
  const berjalan = jumlahStatus("AKTIF") + jumlahStatus("SELESAI");
  const sasaran = berjalan + jumlahStatus("MENUNGGU") + belumIsiForm;
  const persenBerjalan = sasaran > 0 ? Math.round((berjalan / sasaran) * 100) : 0;
  const perluProses = grup.filter((g) => g.rows.some((r) => r.status === "MENUNGGU"));

  const tabelTempat = (
        <div className="overflow-x-auto">
          <div className="min-w-[760px]">
            <div className="grid items-center gap-3 px-4 py-3" style={{ gridTemplateColumns: GRID_COLS, backgroundColor: "#0F172A" }}>
              <span className="text-center text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom tengah>No</JudulKolom></span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom>Nama Tempat</JudulKolom></span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom>Alamat</JudulKolom></span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom>Status</JudulKolom></span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom>Aksi</JudulKolom></span>
            </div>
            {loading ? (
              <div className="space-y-2 p-4">
                {[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-700" />)}
              </div>
            ) : grup.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm font-semibold text-slate-500 dark:text-slate-400">Tidak ada penempatan yang ditemukan</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700/40">
                {pg.pageItems.map((g, idx) => (
                  <div key={g.id} className="grid items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/50"
                    style={{ gridTemplateColumns: GRID_COLS }}>
                    <span className="text-center text-xs font-bold text-slate-400">{pg.start + idx}</span>
                    <p className="truncate text-sm font-bold text-slate-800 dark:text-white" title={g.nama}>{g.nama}</p>
                    <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300" title={g.alamat}>{g.alamat}</p>
                    <div className="flex flex-wrap gap-1">
                      {tempatPenuh.has(g.id) && <KuotaTerpenuhiChip />}
                      {g.terdaftar > 0 && (
                        <span className="rounded-lg px-2 py-0.5 text-[10px] font-bold" style={{ background: "#FFF4E0", color: "#D97706" }}>
                          {g.terdaftar} menunggu form
                        </span>
                      )}
                      {CHIP_STATUS.map((w) => {
                        const n = g.rows.filter((r) => r.status === w.value).length;
                        if (!n) return null;
                        return (
                          <span key={w.value} className="rounded-lg px-2 py-0.5 text-[10px] font-bold" style={{ background: w.bg, color: w.clr }}>
                            {n} {w.label}
                          </span>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap items-center justify-start gap-1.5">
                      <button type="button" onClick={() => unduhSurat(g.id)} disabled={unduhId === g.id}
                        title="Unduh surat permohonan (Word)" aria-label="Unduh surat permohonan"
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#22A06B] text-white disabled:opacity-50">
                        {unduhId === g.id ? <Loader2 size={13} className="animate-spin" /> : <FileDown size={13} />}
                      </button>
                      <button type="button" onClick={() => setBukaTempat(g.id)} disabled={g.rows.length === 0}
                        className="flex h-8 items-center gap-1.5 rounded-lg bg-[#D7263D] px-3 text-xs font-bold text-white disabled:opacity-40">
                        <Users size={13} /> Siswa ({g.rows.length})
                      </button>
                      <button type="button" onClick={() => setFormTempat(g.id)} title="Lihat form" aria-label="Lihat form"
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0369A1] dark:text-[#7DD3FC]">
                        <FileText size={13} />
                      </button>
                      <button type="button" onClick={() => hapusInstansi(g)} disabled={hapusId === g.id}
                        title="Hapus instansi" aria-label="Hapus instansi"
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEE2E2] text-[#DC2626] disabled:opacity-50">
                        {hapusId === g.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
  );

  return (
    <>
    <PanelDesktopShell
      judul="Penempatan PKL"
      aksi={<>
        <button type="button" onClick={() => setShowKelolaTempat(true)}
          className="flex h-10 items-center gap-1.5 rounded-xl bg-[#FFF4E0] px-4 text-xs font-bold text-[#B45309]">
          <Building2 size={14} /> Kelola Tempat
        </button>
        <UnduhRekapPklButton className="px-4" />
      </>}
      filter={<>
        <PilihanSelect label="Status" value={statusFilter} onChange={setStatusFilter}
          options={STATUS_FILTER.map((w) => ({ value: w.value, label: `${w.label} (${w.value ? jumlahStatus(w.value) : penempatanList.length})` }))} />
        <PilihanSelect label="Kelas" value={kelasFilter} onChange={setKelasFilter}
          options={[{ value: "", label: "Semua kelas" }, ...kelasOpsi.map((k) => ({ value: k, label: k }))]} />
        <PilihanSelect label="Guru Pembimbing" value={guruFilter} onChange={setGuruFilter}
          options={[{ value: "", label: "Semua pembimbing" }, { value: "-", label: "Belum ada pembimbing" }, ...pembimbingOpsi.map(([id, nama]) => ({ value: id, label: nama }))]} />
        <button type="button" onClick={() => setBukaBelumIsi(true)}
          className="flex min-w-0 items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2 text-left transition-colors hover:bg-slate-100 dark:bg-slate-900/60 dark:hover:bg-slate-900">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[10px] font-semibold text-slate-500 dark:text-slate-400">Belum Isi Form</p>
            <p className="truncate text-sm font-bold tabular-nums text-slate-900 dark:text-white">{loading ? "…" : `${belumIsiForm} siswa`}</p>
          </div>
          <FileClock size={16} className="shrink-0 text-[#0EA5E9]" />
        </button>
      </>}
      kolomFilter={4}
      sampingAlami
      judulData="Daftar Penempatan"
      jumlah={grup.length}
      cari={search}
      onCari={setSearch}
      placeholderCari="Cari tempat, siswa, NIS…"
      tabel={<>
        {tabelTempat}
        {!loading && <TablePager pg={pg} className="mt-auto px-5 py-3" />}
      </>}
      samping={<>
        <KartuSamping judul="Statistik Penempatan" ikon={<BarChart3 size={18} />}>
          <StatistikRingkas
            persen={persenBerjalan}
            labelPersen="siswa sudah berjalan PKL"
            status={{ teks: jumlahStatus("MENUNGGU") === 0 ? "Tidak ada antrean" : `${jumlahStatus("MENUNGGU")} perlu verifikasi`, ok: jumlahStatus("MENUNGGU") === 0 }}
            segmen={[
              { label: "Aktif", nilai: jumlahStatus("AKTIF"), warna: "#22A06B" },
              { label: "Selesai", nilai: jumlahStatus("SELESAI"), warna: "#D97706" },
              { label: "Menunggu verifikasi", nilai: jumlahStatus("MENUNGGU"), warna: "#F0566A" },
              { label: "Belum isi form", nilai: belumIsiForm, warna: "#0EA5E9" },
            ]}
            kaki={[
              { label: "Instansi", nilai: `${grup.length}` },
              { label: "Tanpa pembimbing", nilai: `${penempatanList.filter((p) => p.status === "AKTIF" && !p.guruPembimbing).length}` },
            ]}
          />
        </KartuSamping>
        <KartuSamping judul={`Perlu Diproses (${perluProses.length})`} ikon={<Clock size={18} />} warnaIkon="#FFF4E0">
          <div className="mt-3 space-y-1">
            {perluProses.length === 0 ? (
              <p className="py-6 text-center text-xs font-semibold text-slate-400">Tidak ada instansi yang menunggu</p>
            ) : perluProses.map((g) => (
              <button key={g.id} type="button" onClick={() => setBukaTempat(g.id)}
                className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/50">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF4E0] text-[#B45309] dark:bg-slate-700 dark:text-[#FDBA74]"><Building2 size={15} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-slate-800 dark:text-slate-100">{g.nama}</span>
                  <span className="block truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{g.rows.filter((r) => r.status === "MENUNGGU").length} siswa menunggu verifikasi</span>
                </span>
                <ChevronRight size={14} className="shrink-0 text-slate-400" />
              </button>
            ))}
          </div>
        </KartuSamping>
      </>}
    />
    <div className="lg:hidden">

      <div className="relative -mx-4 -mt-4 lg:hidden" style={{ background: "#D7263D" }}>
        <div data-pkl-header className="app-header-row relative flex items-center px-4 pb-3 pt-4">
          <button type="button" onClick={() => router.push("/admin/dashboard")}
            className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
            <ChevronLeft size={18} />
          </button>
          <h1 className="absolute inset-x-0 text-center text-base font-bold text-white">Penempatan PKL</h1>
        </div>
        <div className="h-7 rounded-t-[28px] bg-surface dark:bg-[#0F172A]" />
      </div>

      <div className="mt-0 grid grid-cols-1 items-start gap-5">
      <StatusFilterCard
        items={STATUS_FILTER.map((w) => ({ ...w, count: w.value ? penempatanList.filter((p) => p.status === w.value).length : penempatanList.length }))}
        value={statusFilter} onChange={setStatusFilter}
        aksi={<>
          <button type="button" onClick={() => setShowKelolaTempat(true)}
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#FFF4E0] text-xs font-bold text-[#B45309]">
            <Building2 size={14} /> Kelola Tempat
          </button>
          <UnduhRekapPklButton />
        </>} />

      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: "#FFF4E0", color: "#B45309" }}><Building2 size={18} /></span>
          <p className="min-w-0 flex-1 text-base font-extrabold text-slate-900 dark:text-white">
            Daftar Penempatan <span className="font-medium text-slate-400 dark:text-slate-500">({grup.length})</span>
          </p>
          <div className="relative w-full sm:w-64">
            <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari tempat, siswa, NIS…"
              className="h-10 w-full rounded-xl border-0 bg-slate-50 pl-9 pr-3 text-sm font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D7263D] dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400" />
          </div>
        </div>

        <div className="space-y-2 md:hidden">
          {loading ? (
            [0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-700" />)
          ) : grup.length === 0 ? (
            <p className="py-10 text-center text-sm font-semibold text-slate-500 dark:text-slate-400">Tidak ada penempatan yang ditemukan</p>
          ) : pg.pageItems.map((g) => (
            <div key={g.id} className="rounded-3xl bg-white p-3.5 shadow-[0_4px_16px_-6px_rgba(15,23,42,0.14)] dark:bg-[#1E293B]">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-800 dark:text-white">{g.nama}</p>
                  {g.alamat !== "-" && <p className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">{g.alamat}</p>}
                </div>
                <button type="button" onClick={() => hapusInstansi(g)} disabled={hapusId === g.id} aria-label="Hapus instansi"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FEE2E2] text-[#DC2626] disabled:opacity-50">
                  {hapusId === g.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1">
                {tempatPenuh.has(g.id) && <KuotaTerpenuhiChip />}
                {g.terdaftar > 0 && (
                  <span className="rounded-lg px-2 py-0.5 text-[10px] font-bold" style={{ background: "#FFF4E0", color: "#D97706" }}>{g.terdaftar} menunggu form</span>
                )}
                {CHIP_STATUS.map((w) => {
                  const n = g.rows.filter((r) => r.status === w.value).length;
                  if (!n) return null;
                  return <span key={w.value} className="rounded-lg px-2 py-0.5 text-[10px] font-bold" style={{ background: w.bg, color: w.clr }}>{n} {w.label}</span>;
                })}
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => unduhSurat(g.id)} disabled={unduhId === g.id}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#22A06B] text-xs font-bold text-white disabled:opacity-50">
                  {unduhId === g.id ? <Loader2 size={13} className="animate-spin" /> : <FileDown size={13} />} Unduh surat
                </button>
                <button type="button" onClick={() => setBukaTempat(g.id)} disabled={g.rows.length === 0}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#D7263D] text-xs font-bold text-white disabled:opacity-40">
                  <Users size={13} /> Siswa ({g.rows.length})
                </button>
                <button type="button" onClick={() => setFormTempat(g.id)}
                  className="col-span-2 flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#E0F2FE] text-xs font-bold text-[#0369A1] dark:text-[#7DD3FC]">
                  <FileText size={13} /> Lihat form
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="hidden overflow-hidden rounded-2xl border border-slate-100 dark:border-slate-700 md:block">
        {tabelTempat}
        </div>
        {!loading && <TablePager pg={pg} className="mt-3" />}
      </div>
      </div>
    </div>

      <AnimatePresence>
        {bukaBelumIsi && <BelumIsiFormModal rows={daftarBelumIsi} onClose={() => setBukaBelumIsi(false)} />}
      </AnimatePresence>
      <AnimatePresence>
        {grupForm && (
          <FormSiswaModal judul={grupForm.nama} terkirim={grupForm.rows} belum={grupForm.belum}
            onLihat={(p) => setPengajuanRows([p])} onClose={() => setFormTempat(null)} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {grupBuka && (
          <PenempatanTempatModal judul={grupBuka.nama} rows={grupBuka.rows} busyId={busyId}
            menunggu={penempatanList.filter((p) => p.tempatMagang.id === grupBuka.id && p.status === "MENUNGGU")}
            guruList={guruList}
            onVerifikasiInstansi={(siap, guruId) => verifikasiInstansi(grupBuka.id, grupBuka.nama, siap, guruId)}
            onPeriksa={(p) => setPengajuanRows([p])} onGuruTersimpan={() => { loadPenempatan(); loadTempat(); }}
            onUbahStatus={ubahStatus} onBatalVerifikasi={batalVerifikasi} onEdit={setEditTarget} onHapus={hapus}
            onClose={() => setBukaTempat(null)} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showKelolaTempat && (
          <KelolaTempatModal
            tempatList={tempatList}
            onClose={() => setShowKelolaTempat(false)}
            onSaved={loadTempat}
          />
        )}
        {pengajuanRows && (
          <PengajuanPklModal
            rows={pengajuanRows}
            onClose={() => setPengajuanRows(null)}
            onBatalVerifikasi={batalVerifikasi}
            onSaved={() => { loadPenempatan(); loadTempat(); }}
          />
        )}
        {editTarget && (
          <EditPenempatanModal
            penempatan={editTarget}
            tempatList={tempatList}
            guruList={guruList}
            onClose={() => setEditTarget(null)}
            onSaved={() => { loadPenempatan(); loadTempat(); }}
          />
        )}
      </AnimatePresence>
    </>
  );
}
