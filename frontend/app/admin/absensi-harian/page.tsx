"use client";

import { DateInputID } from "@/components/shared/DateInputID";
import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Settings2, Eye, X, Users, FileText, Download, Bell, Check, RefreshCw } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { DokumenModal } from "@/components/absensi-harian/DokumenModal";
import { ExportButtons } from "@/components/absensi-harian/ExportButtons";
import { useExportRange } from "@/components/absensi-harian/useExportRange";
import { AbsensiHarianTable } from "@/components/absensi-harian/AbsensiHarianTable";
import { AbsensiDesktopShell } from "@/components/absensi-harian/AbsensiDesktopShell";
import { UnduhLaporanButton } from "@/components/absensi-harian/UnduhLaporanButton";
import { BelumAbsenPanel } from "@/components/absensi-harian/BelumAbsenPanel";
import { LaporanSeringTidakHadir } from "@/components/absensi-harian/LaporanSeringTidakHadir";
import { JadwalAbsenCard } from "@/components/absensi-harian/JadwalAbsenCard";
import { KelolaKelasModal, type Guru } from "@/components/absensi-harian/KelolaKelasModal";
import { StatusBadge } from "@/components/absensi-harian/StatusBadge";
import { Avatar } from "@/components/shared/Avatar";
import { AbsensiMobile } from "@/components/absensi-harian/AbsensiMobile";
import { paginate } from "@/components/shared/PageSizeToggle";
import { STATUS_CFG, PULANG_CFG, MONTH_NAMES, RANGE_MODE_CARDS, todayJakarta, avatarColor } from "@/components/absensi-harian/shared";
import { OptionCard3D } from "@/components/shared/Icon3D";
import type { Kelas, RekapKelas, SiswaAbsensi, StatusAbsensi, FilterAbsensi } from "@/components/absensi-harian/types";
import { useIsAppMode } from "@/lib/pwaInstall";
import { AppStatusSheet } from "@/components/app/AppUI";
import { namaSiswa } from "@/lib/nama";

function KirimPengingatCard({ tanggal, siswaList, bold }: { tanggal: string; siswaList: SiswaAbsensi[]; bold?: boolean }) {
  const app = useIsAppMode();
  const toast = useToast();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const belum = siswaList.filter((s) => !s.status || s.status === "ALPA");

  async function kirim() {
    if (belum.length === 0 || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/absensi-harian/kirim-pengingat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tanggal }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) { toast.error("Gagal mengirim pengingat", data?.message ?? ""); return; }

      const text = belum.map((s, i) => `${i + 1}. ${s.nama}${s.nis ? ` (${s.nis})` : ""}`).join("\n");
      try { await navigator.clipboard.writeText(text); } catch {}

      setSent(true);
      toast.success("Pengingat terkirim!", `Notifikasi masuk ke ${data.count} siswa di seluruh kelas · daftar nama juga disalin untuk WA`);
      setTimeout(() => setSent(false), 2000);
    } catch {
      toast.error("Server tidak dapat dijangkau", "");
    } finally {
      setSending(false);
    }
  }

  if (bold) {
    return (
      <button type="button" onClick={kirim} disabled={belum.length === 0 || sending}
        className="flex h-full w-full flex-col justify-between rounded-3xl p-4 text-left transition-transform active:scale-[0.98] disabled:opacity-60"
        style={{ background: app ? "#FDECEE" : "#2962FF" }}>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-white ${app ? "text-primary" : "text-[#5D900F] dark:text-[#F5A3AE]"}`}>
          {sent ? <Check size={16} /> : <Bell size={16} />}
        </span>
        <div className="mt-2 min-w-0">
          <p className={`truncate text-sm font-extrabold ${app ? "text-slate-900" : "text-black"}`}>{sent ? "Terkirim!" : "Kirim Pengingat"}</p>
          <p className={`truncate text-[10.5px] font-semibold ${app ? "text-slate-500" : "text-black/70"}`}>
            {belum.length > 0 ? `${belum.length} siswa belum absen` : "Semua sudah absen"}
          </p>
        </div>
      </button>
    );
  }

  return (
    <button type="button" onClick={kirim} disabled={belum.length === 0 || sending}
      className="flex w-full items-center gap-2.5 rounded-2xl bg-slate-100 px-4 py-3 text-left transition-all hover:bg-slate-200 disabled:cursor-default disabled:opacity-50 dark:bg-slate-700 dark:hover:bg-slate-600">
      <span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDECEE]">
        {sent ? <Check size={15} /> : <Bell size={15} />}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{sent ? "Terkirim!" : "Kirim Pengingat"}</p>
      </div>
    </button>
  );
}

function MobileSiswaCard({
  s, isPulangView, kelasId, tanggal, onStatusUpdated, onOpenDokumen,
}: {
  s: SiswaAbsensi; isPulangView: boolean;
  kelasId?: string; tanggal?: string; onStatusUpdated?: () => void;
  onOpenDokumen: (s: SiswaAbsensi, source: "hadir" | "pulang") => void;
}) {
  const toast = useToast();
  const app = useIsAppMode();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const canEdit = !!kelasId && !!tanggal && !isPulangView;
  const showPulang = isPulangView || (!s.status && !!s.waktuPulang);
  const ac = avatarColor(s.nama);
  const waktu = showPulang ? s.waktuPulang : s.waktuAbsen;
  const lokasiRaw = showPulang ? s.lokasiPulang : s.lokasi;
  const fotoRaw = showPulang ? s.fotoPulang : s.foto;
  const ttdRaw = showPulang ? s.ttdPulang : s.ttd;
  const hasDok = !!(ttdRaw || lokasiRaw || fotoRaw);
  const openDokumen = () => onOpenDokumen(s, showPulang ? "pulang" : "hadir");

  async function saveStatus(status: StatusAbsensi) {
    if (!kelasId || !tanggal) return;
    setSaving(true);
    try {
      const res = await fetch("/api/absensi-harian", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kelasId, tanggal, absensi: [{ siswaId: s.siswaId, status }] }),
      });
      if (res.ok) {
        toast.success("Status kehadiran diperbarui", "");
        onStatusUpdated?.();
      } else {
        const d = await res.json().catch(() => null);
        toast.error(d?.message ?? "Gagal memperbarui status", "");
      }
    } catch {
      toast.error("Server tidak dapat dijangkau", "");
    } finally {
      setSaving(false);
      setEditing(false);
    }
  }

  return (
    <div className="flex items-center gap-3 px-3 py-3">
      <Avatar src={s.fotoProfil} nama={s.nama} sizePx={38} fallbackBg={ac} textClassName="text-[10px] font-extrabold" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{namaSiswa(s.nama)}</p>
        <div className="mt-0.5 flex items-center gap-1.5">
          <span className="text-[10.5px] font-medium tabular-nums text-slate-400 dark:text-slate-500">{s.nis ?? "—"}</span>
          {waktu && <span className="text-[10.5px] font-semibold tabular-nums text-slate-400 dark:text-slate-500">· {waktu}</span>}
        </div>
        {editing && app && (
          <AppStatusSheet
            nama={s.nama}
            current={s.status}
            saving={saving}
            onClose={() => setEditing(false)}
            onPick={(k) => saveStatus(k as StatusAbsensi)}
            options={[
              { key: "HADIR", label: "Hadir", desc: "Siswa hadir", icon: STATUS_CFG.HADIR.icon, tone: "sky" },
              { key: "IZIN", label: "Izin", desc: "Izin tidak masuk", icon: STATUS_CFG.IZIN.icon, tone: "emerald" },
              { key: "SAKIT", label: "Sakit", desc: "Sakit tidak masuk", icon: STATUS_CFG.SAKIT.icon, tone: "amber" },
              { key: "ALPA", label: "Alpa", desc: "Tanpa keterangan", icon: STATUS_CFG.ALPA.icon, tone: "red" },
            ]}
          />
        )}
        {editing && !app && (
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {(["HADIR", "IZIN", "SAKIT", "ALPA"] as StatusAbsensi[]).map((st) => {
              const cfg = STATUS_CFG[st];
              const active = s.status === st;
              return (
                <button key={st} type="button" disabled={saving} onClick={() => saveStatus(st)}
                  className="rounded-lg border px-2 py-1 text-[10px] font-bold transition-all disabled:cursor-wait disabled:opacity-50"
                  style={{
                    backgroundColor: active ? cfg.bg : "transparent",
                    color: active ? cfg.clr : "#94a3b8",
                    borderColor: active ? cfg.clr + "60" : "#e2e8f040",
                  }}>
                  {cfg.label}
                </button>
              );
            })}
            <button type="button" onClick={() => setEditing(false)}
              className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-400">
              <Check size={12} />
            </button>
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        {isPulangView ? (
          <span className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold"
            style={{ backgroundColor: PULANG_CFG.bg, color: PULANG_CFG.clr }}>
            <PULANG_CFG.icon size={9} /> Pulang
          </span>
        ) : (
          <button type="button" onClick={() => canEdit && setEditing((v) => !v)} disabled={!canEdit}>
            {showPulang ? (
              <span className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold"
                style={{ backgroundColor: PULANG_CFG.bg, color: PULANG_CFG.clr }}>
                <PULANG_CFG.icon size={9} /> Pulang
              </span>
            ) : <StatusBadge status={s.status} />}
          </button>
        )}
        {hasDok && (
          <button onClick={openDokumen}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-white" style={{ background: "#D7263D" }}>
            <Eye size={10} /> Lihat
          </button>
        )}
      </div>
    </div>
  );
}

export default function AdminAbsensiHarianPage() {
  const router = useRouter();
  const toast = useToast();
  const [kelasList, setKelasList] = useState<Kelas[]>([]);
  const [guruList, setGuruList] = useState<Guru[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [tanggal, setTanggal] = useState(() => todayJakarta());
  const exportRange = useExportRange(tanggal);
  const [rekapAll, setRekapAll] = useState<RekapKelas[]>([]);
  const [loading, setLoading] = useState(false);
  const [dokumenSiswa, setDokumenSiswa] = useState<SiswaAbsensi | null>(null);
  const [dokumenSource, setDokumenSource] = useState<"hadir" | "pulang">("hadir");
  const [showKelola, setShowKelola] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterAbsensi | null>(null);
  const [cari, setCari] = useState("");
  const [tablePage, setTablePage] = useState(0);
  const [tablePageSize, setTablePageSize] = useState<number>(10);
  const [laporanOpen, setLaporanOpen] = useState(false);
  const [kelasPickerOpen, setKelasPickerOpen] = useState(false);

  const loadKelasList = useCallback(async () => {
    const res = await fetch("/api/kelas");
    const list = await res.json().catch(() => []);
    setKelasList(Array.isArray(list) ? list : []);
  }, []);

  const loadGuruList = useCallback(async () => {
    const res = await fetch("/api/kelas/guru-list");
    const list = await res.json().catch(() => []);
    setGuruList(Array.isArray(list) ? list : []);
  }, []);

  useEffect(() => { loadKelasList(); loadGuruList(); }, [loadKelasList, loadGuruList]);

  const loadRekap = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/absensi-harian?tanggal=${tanggal}`);
      const data = await res.json().catch(() => []);
      const list: RekapKelas[] = Array.isArray(data) ? data : [];
      setRekapAll(list);
      if (!selectedId && list.length > 0) setSelectedId(list[0].kelasId);
    } catch {
      toast.error("Gagal memuat data absensi", "");
    } finally {
      setLoading(false);
    }
  }, [tanggal]);

  useEffect(() => { loadRekap(); }, [loadRekap]);

  useEffect(() => { setTablePage(0); }, [selectedId, tanggal, activeFilter, tablePageSize, cari]);

  const selected = rekapAll.find((r) => r.kelasId === selectedId) ?? null;
  const siswaList = selected?.siswa ?? [];
  const rekap = selected?.rekap ?? { HADIR: 0, IZIN: 0, SAKIT: 0, ALPA: 0 };
  const pulangCount = selected?.pulangCount ?? 0;
  const total = siswaList.length;

  function kelasStat(k: Kelas) {
    const idx = kelasList.findIndex((x) => x.id === k.id);
    const r = rekapAll.find((x) => x.kelasId === k.id);
    const hd = r?.rekap.HADIR ?? 0;
    const iz = r?.rekap.IZIN ?? 0;
    const sk = r?.rekap.SAKIT ?? 0;
    const al = r?.rekap.ALPA ?? 0;
    const tt = r?.siswa.length ?? k._count?.siswa ?? 0;
    return { idx: idx < 0 ? 0 : idx, hd, iz, sk, al, tt, pct: tt > 0 ? Math.round((hd / tt) * 100) : 0 };
  }

  const statusSiswa = !activeFilter
    ? siswaList
    : activeFilter === "PULANG"
      ? siswaList.filter((s) => !!s.waktuPulang)
      : siswaList.filter((s) => s.status === activeFilter);
  const kataCari = cari.toLowerCase();
  const filteredSiswa = kataCari
    ? statusSiswa.filter((s) => s.nama.toLowerCase().includes(kataCari) || (s.nis ?? "").toLowerCase().includes(kataCari))
    : statusSiswa;
  const { pageItems: pagedSiswa, pageCount: tablePageCount, start: tableStart, end: tableEnd } = paginate(filteredSiswa, tablePage, tablePageSize);


  const hadirPct = total > 0 ? Math.round((rekap.HADIR / total) * 100) : 0;
  const sudahAbsen = siswaList.filter((s) => s.status !== null).length;
  const filterOptions: { key: FilterAbsensi | null; label: string; icon: React.ElementType; count: number; color: string }[] = [
    { key: null, label: "Semua", icon: Users, count: total, color: "#334155" },
    { key: "HADIR", label: "Hadir", icon: STATUS_CFG.HADIR.icon, count: rekap.HADIR, color: STATUS_CFG.HADIR.clr },
    { key: "IZIN", label: "Izin", icon: STATUS_CFG.IZIN.icon, count: rekap.IZIN, color: STATUS_CFG.IZIN.clr },
    { key: "SAKIT", label: "Sakit", icon: STATUS_CFG.SAKIT.icon, count: rekap.SAKIT, color: STATUS_CFG.SAKIT.clr },
    { key: "ALPA", label: "Alpa", icon: STATUS_CFG.ALPA.icon, count: rekap.ALPA, color: STATUS_CFG.ALPA.clr },
    { key: "PULANG", label: "Pulang", icon: PULANG_CFG.icon, count: pulangCount, color: PULANG_CFG.clr },
  ];

  return (
    <>
      <div id="status-kehadiran-hari-ini">
        <AbsensiDesktopShell
          judul="Absensi Harian"
          aksi={<>
              <button type="button" onClick={() => setShowKelola(true)}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600">
                <Settings2 size={14} /> Kelola Kelas
              </button>
              <JadwalAbsenCard tombol />
              <UnduhLaporanButton tanggal={tanggal} kelasId={selectedId} kelasNama={selected?.kelas.nama ?? "Kelas"} siswaList={siswaList} />
              <button type="button" onClick={loadRekap} disabled={loading}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-[#D97706] px-4 text-xs font-bold text-white disabled:opacity-60">
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
              </button>
            </>}
          kelasOptions={kelasList.map((k) => ({ id: k.id, nama: k.nama }))}
          selectedId={selectedId}
          onKelas={setSelectedId}
          tanggal={tanggal}
          onTanggal={setTanggal}
          filterOptions={filterOptions}
          activeFilter={activeFilter}
          onFilter={setActiveFilter}
          onCari={setCari}
          filterTambahan={<BelumAbsenPanel siswaList={siswaList} kotak />}
          tabel={
            <AbsensiHarianTable
            loading={loading}
            hasSiswa={siswaList.length > 0}
            filteredSiswa={filteredSiswa}
            pagedSiswa={pagedSiswa}
            tableStart={tableStart}
            tableEnd={tableEnd}
            activeFilter={activeFilter}
            tablePage={tablePage}
            setTablePage={setTablePage}
            tablePageCount={tablePageCount}
            tablePageSize={tablePageSize}
            setTablePageSize={setTablePageSize}
            onOpenDokumen={(s, source) => { setDokumenSiswa(s); setDokumenSource(source); }}
            kelasId={selectedId}
            tanggal={tanggal}
            onStatusUpdated={loadRekap}
          />
          }
          statistik={{ total, hadir: rekap.HADIR, izin: rekap.IZIN, sakit: rekap.SAKIT, alpa: rekap.ALPA, pulang: pulangCount, sudahAbsen }}
          samping={<>
              <LaporanSeringTidakHadir kelasId={selectedId} kelasNama={selected?.kelas.nama} />
            </>}
        />
      </div>

      <AbsensiMobile
        judul="Absensi Harian"
        onKembali={() => router.push("/admin/dashboard")}
        pemilih={selected ? selected.kelas.nama : "Pilih kelas"} onPemilih={() => setKelasPickerOpen(true)}
        tanggal={tanggal}
        onTanggal={setTanggal}
        loading={loading}
        onRefresh={loadRekap}
        hadirPct={hadirPct}
        sudahAbsen={sudahAbsen}
        total={total}
        filterOptions={filterOptions}
        activeFilter={activeFilter}
        onFilter={setActiveFilter}
        cari={cari}
        onCari={setCari}
        siswa={filteredSiswa}
        kunci={(s) => s.siswaId}
        renderSiswa={(s) => <MobileSiswaCard s={s} isPulangView={activeFilter === "PULANG"} kelasId={selectedId} tanggal={tanggal} onStatusUpdated={loadRekap} onOpenDokumen={(sw, source) => { setDokumenSiswa(sw); setDokumenSource(source); }} />}
        kosong={siswaList.length === 0 ? "Belum ada siswa di kelas ini" : "Tidak ada siswa yang cocok"}
        aksi={[{ ikon: Download, label: "Unduh", onClick: () => setLaporanOpen(true) }, { ikon: Settings2, label: "Kelola Kelas", onClick: () => setShowKelola(true) }]}
        belumAbsen={<div className="space-y-2.5"><BelumAbsenPanel siswaList={siswaList} compact /><KirimPengingatCard tanggal={tanggal} siswaList={rekapAll.flatMap((r) => r.siswa)} /></div>}
        tambahan={<><LaporanSeringTidakHadir kelasId={selectedId} kelasNama={selected?.kelas.nama} cta /><JadwalAbsenCard /></>}
      />
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {kelasPickerOpen && (
            <div className="fixed inset-0 z-60 flex items-end justify-center">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={() => setKelasPickerOpen(false)} />
              <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 28, stiffness: 300 }}
                className="relative z-10 flex w-full flex-col overflow-hidden rounded-t-3xl bg-white dark:bg-[#1E293B]"
                style={{ maxHeight: "80vh" }}>
                <div className="flex items-center justify-between px-5 pt-5">
                  <h3 className="text-base font-extrabold text-slate-800 dark:text-white">Pilih Kelas</h3>
                  <button type="button" onClick={() => setKelasPickerOpen(false)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                    <X size={15} />
                  </button>
                </div>
                <div className="mt-2 overflow-y-auto px-3 pb-5">
                  {kelasList.map((k) => {
                    const s = kelasStat(k);
                    const isSelected = k.id === selectedId;
                    return (
                      <button key={k.id} type="button"
                        onClick={() => { setSelectedId(k.id); setKelasPickerOpen(false); }}
                        className="flex w-full items-center justify-between rounded-2xl px-3 py-3 text-left transition-colors"
                        style={isSelected ? { background: "#FDECEE" } : undefined}>
                        <div className="min-w-0">
                          <p className={`truncate text-sm font-bold ${isSelected ? "" : "text-slate-800 dark:text-slate-100"}`}
                            style={isSelected ? { color: "#D7263D" } : undefined}>{k.nama}</p>
                          <p className="truncate text-[11px] text-slate-400">{s.hd}/{s.tt} hadir · Izin {s.iz} · Sakit {s.sk} · Alpa {s.al}</p>
                        </div>
                        <span className={`shrink-0 rounded-lg px-2 py-1 text-xs font-bold ${
                            isSelected ? "bg-primary-light text-primary dark:bg-slate-700 dark:text-[#F5A3AE]" : "bg-white text-slate-500 dark:bg-slate-800 dark:text-slate-300"
                          }`}>
                          {s.pct}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {laporanOpen && (
            <div className="fixed inset-0 z-50 flex items-end justify-center">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={() => setLaporanOpen(false)} />
              <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 28, stiffness: 300 }}
                className="relative z-10 flex w-full flex-col overflow-hidden rounded-t-3xl bg-white dark:bg-[#1E293B]"
                style={{ maxHeight: "88vh" }}>
                <div className="flex items-center justify-between px-5 pt-5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-primary" style={{ background: "#FDECEE" }}>
                      <FileText size={16} />
                    </span>
                    <div>
                      <h3 className="text-base font-extrabold text-slate-800 dark:text-white">Unduh Laporan</h3>
                    </div>
                  </div>
                  <button type="button" onClick={() => setLaporanOpen(false)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                    <X size={15} />
                  </button>
                </div>

                <div className="overflow-y-auto px-5 pb-6 pt-4">
                  <div className="grid grid-cols-3 gap-2">
                    {RANGE_MODE_CARDS.map((opt) => (
                      <OptionCard3D key={opt.key} stack icon={opt.icon} tone={opt.tone} label={opt.label} caption={opt.caption}
                        active={exportRange.rangeMode === opt.key} onClick={() => exportRange.setRangeMode(opt.key)} />
                    ))}
                  </div>

                  {exportRange.rangeMode === "mingguan" && (
                    <DateInputID value={exportRange.weekAnchor} onChange={(v) => exportRange.setWeekAnchor(v)} className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200" />
                  )}

                  {exportRange.rangeMode === "bulanan" && (
                    <div className="mt-3 flex items-center gap-1.5">
                      <select value={exportRange.bulan} onChange={(e) => exportRange.setBulan(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200">
                        {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                      </select>
                      <select value={exportRange.tahun} onChange={(e) => exportRange.setTahun(Number(e.target.value))}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200">
                        {[new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1].map((y) => <option key={y} value={y}>{y}</option>)}
                      </select>
                    </div>
                  )}

                  <div className="mt-4">
                    <ExportButtons kelasId={selectedId} kelasNama={selected?.kelas.nama ?? "Kelas"} range={exportRange.range} siswaList={siswaList} />
                  </div>
                  <p className="mt-3 flex items-center gap-1.5 text-[10px] text-slate-400 dark:text-slate-500">
                    <Download size={11} className="shrink-0 text-primary" />
                    Pilih rentang waktu, lalu ketuk salah satu tombol ekspor
                  </p>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      <AnimatePresence>
        {dokumenSiswa && (
          <DokumenModal siswa={dokumenSiswa} tanggal={tanggal} kelas={selected?.kelas.nama ?? ""} source={dokumenSource} onClose={() => setDokumenSiswa(null)} />
        )}
        {showKelola && (
          <KelolaKelasModal kelasList={kelasList} guruList={guruList} onClose={() => setShowKelola(false)} onSaved={() => { loadKelasList(); loadRekap(); }} />
        )}
      </AnimatePresence>
    </>
  );
}
