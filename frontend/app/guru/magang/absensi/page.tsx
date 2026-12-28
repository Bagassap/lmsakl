"use client";

import { DateInputID } from "@/components/shared/DateInputID";
import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Briefcase, ChevronLeft, Eye, X, Users, FileText, Download, Check, RefreshCw, CalendarClock, NotebookPen } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { DokumenModal } from "@/components/absensi-harian/DokumenModal";
import { BelumAbsenPanel } from "@/components/absensi-harian/BelumAbsenPanel";
import { LaporanSeringTidakHadir } from "@/components/absensi-harian/LaporanSeringTidakHadir";
import { AbsensiMagangTable } from "@/components/absensi-magang/AbsensiMagangTable";
import { RingkasanInstansi, SEMUA_INSTANSI as SEMUA, gabungSemuaInstansi } from "@/components/absensi-magang/RingkasanInstansi";
import { AbsensiDesktopShell } from "@/components/absensi-harian/AbsensiDesktopShell";
import { UnduhLaporanButton } from "@/components/absensi-harian/UnduhLaporanButton";
import { TombolRekapKehadiran } from "@/components/absensi-harian/RekapKehadiran";
import { JadwalShiftModal } from "@/components/absensi-magang/JadwalShiftModal";
import { DokumentasiProjectModal } from "@/components/absensi-magang/DokumentasiProject";
import { ExportButtons } from "@/components/absensi-magang/ExportButtons";
import { useExportRange } from "@/components/absensi-harian/useExportRange";
import { StatusBadge } from "@/components/absensi-harian/StatusBadge";
import { Avatar } from "@/components/shared/Avatar";
import { AbsensiMobile } from "@/components/absensi-harian/AbsensiMobile";
import { paginate } from "@/components/shared/PageSizeToggle";
import { STATUS_CFG, PULANG_CFG, MONTH_NAMES, RANGE_MODE_CARDS, todayJakarta, avatarColor } from "@/components/absensi-harian/shared";
import { OptionCard3D } from "@/components/shared/Icon3D";
import type { SiswaAbsensi, StatusAbsensi, FilterAbsensi, RekapTempat } from "@/components/absensi-magang/types";
import { AppEmpty } from "@/components/app/AppUI";
import { useIsAppMode } from "@/lib/pwaInstall";
import { AppStatusSheet } from "@/components/app/AppUI";
import { namaSiswa } from "@/lib/nama";

function MobileSiswaCard({
  s, isPulangView, tempatMagangId, tanggal, onStatusUpdated, onOpenDokumen,
}: {
  s: SiswaAbsensi; isPulangView: boolean;
  tempatMagangId?: string; tanggal?: string; onStatusUpdated?: () => void;
  onOpenDokumen: (s: SiswaAbsensi, source: "hadir" | "pulang") => void;
}) {
  const toast = useToast();
  const app = useIsAppMode();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const canEdit = !!tempatMagangId && !!tanggal && !isPulangView;
  const ac = avatarColor(s.nama);
  const liburPulang = isPulangView && s.status === "LIBUR";
  const waktu = liburPulang ? "Libur" : isPulangView ? s.waktuPulang : s.waktuAbsen;
  const lokasiRaw = isPulangView ? s.lokasiPulang : s.lokasi;
  const fotoRaw = isPulangView ? s.fotoPulang : s.foto;
  const ttdRaw = isPulangView ? s.ttdPulang : s.ttd;
  const hasDok = !!(ttdRaw || lokasiRaw || fotoRaw);
  const openDokumen = () => onOpenDokumen(s, isPulangView ? "pulang" : "hadir");

  async function saveStatus(status: StatusAbsensi) {
    if (!tempatMagangId || !tanggal) return;
    setSaving(true);
    try {
      const res = await fetch("/api/magang/absensi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tempatMagangId, tanggal, absensi: [{ siswaId: s.siswaId, status }] }),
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
        {liburPulang ? (
          <StatusBadge status="LIBUR" />
        ) : isPulangView ? (
          <span className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold"
            style={{ backgroundColor: PULANG_CFG.bg, color: PULANG_CFG.clr }}>
            <PULANG_CFG.icon size={9} /> Pulang
          </span>
        ) : (
          <button type="button" onClick={() => canEdit && setEditing((v) => !v)} disabled={!canEdit}>
            <StatusBadge status={s.status} />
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

export default function GuruMagangAbsensiPage() {
  const router = useRouter();
  const appMode = useIsAppMode();
  const toast = useToast();
  const [selectedId, setSelectedId] = useState<string>("");
  const [tanggal, setTanggal] = useState(() => todayJakarta());
  const exportRange = useExportRange(tanggal, true);
  const [rekapAll, setRekapAll] = useState<RekapTempat[]>([]);
  const [jadwalOpen, setJadwalOpen] = useState(false);
  const [dokOpen, setDokOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dokumenSiswa, setDokumenSiswa] = useState<SiswaAbsensi | null>(null);
  const [dokumenSource, setDokumenSource] = useState<"hadir" | "pulang">("hadir");
  const [activeFilter, setActiveFilter] = useState<FilterAbsensi | null>(null);
  const [cari, setCari] = useState("");
  const [tablePage, setTablePage] = useState(0);
  const [tablePageSize, setTablePageSize] = useState<number>(10);
  const [laporanOpen, setLaporanOpen] = useState(false);

  const loadRekap = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/magang/absensi?tanggal=${tanggal}`);
      const list = await res.json().catch(() => []);
      const rekap: RekapTempat[] = Array.isArray(list) ? list : [];
      setRekapAll(rekap);
      if (!selectedId && rekap.length > 0) setSelectedId(rekap.length > 1 ? SEMUA : rekap[0].tempatMagangId);
    } catch {
      toast.error("Gagal memuat data absensi PKL", "");
    } finally {
      setLoading(false);
    }
  }, [tanggal]);

  useEffect(() => { loadRekap(); }, [loadRekap]);

  useEffect(() => { setTablePage(0); }, [selectedId, tanggal, activeFilter, tablePageSize, cari]);

  const tempatList = rekapAll.map((r) => r.tempatMagang);
  const bisaSemua = rekapAll.length > 1;
  const semua = bisaSemua && selectedId === SEMUA;
  const selectedTempat = semua ? undefined : tempatList.find((t) => t.id === selectedId);
  const selected = semua ? null : rekapAll.find((r) => r.tempatMagangId === selectedId) ?? null;
  const gabung = gabungSemuaInstansi(rekapAll);
  const siswaList = semua ? gabung.siswa : selected?.siswa ?? [];
  const rekap = semua ? gabung.rekap : selected?.rekap ?? { HADIR: 0, IZIN: 0, SAKIT: 0, ALPA: 0, LIBUR: 0 };
  const pulangCount = semua ? gabung.pulangCount : selected?.pulangCount ?? 0;
  const tempatId = semua ? "" : selectedId;
  const opsiTempat = [...(bisaSemua ? [{ id: SEMUA, nama: "Semua Instansi" }] : []), ...tempatList.map((t) => ({ id: t.id, nama: t.namaTempat }))];
  const total = siswaList.length;
  const sudahAbsen = siswaList.filter((s) => s.status !== null).length;

  const statusSiswa = !activeFilter
    ? siswaList
    : activeFilter === "PULANG"
      ? siswaList.filter((s) => !!s.waktuPulang || s.status === "LIBUR").sort((a, b) => Number(a.status === "LIBUR") - Number(b.status === "LIBUR"))
      : siswaList.filter((s) => s.status === activeFilter);
  const kataCari = cari.toLowerCase();
  const filteredSiswa = kataCari
    ? statusSiswa.filter((s) => s.nama.toLowerCase().includes(kataCari) || (s.nis ?? "").toLowerCase().includes(kataCari) || (s.namaTempat ?? "").toLowerCase().includes(kataCari))
    : statusSiswa;
  const { pageItems: pagedSiswa, pageCount: tablePageCount, start: tableStart, end: tableEnd } = paginate(filteredSiswa, tablePage, tablePageSize);


  const filterOptions: { key: FilterAbsensi | null; label: string; icon: React.ElementType; count: number; color: string }[] = [
    { key: null, label: "Semua", icon: Users, count: total, color: "#334155" },
    { key: "HADIR", label: "Hadir", icon: STATUS_CFG.HADIR.icon, count: rekap.HADIR, color: STATUS_CFG.HADIR.clr },
    { key: "IZIN", label: "Izin", icon: STATUS_CFG.IZIN.icon, count: rekap.IZIN, color: STATUS_CFG.IZIN.clr },
    { key: "SAKIT", label: "Sakit", icon: STATUS_CFG.SAKIT.icon, count: rekap.SAKIT, color: STATUS_CFG.SAKIT.clr },
    { key: "ALPA", label: "Alpa", icon: STATUS_CFG.ALPA.icon, count: rekap.ALPA, color: STATUS_CFG.ALPA.clr },
    { key: "LIBUR", label: "Libur", icon: STATUS_CFG.LIBUR.icon, count: rekap.LIBUR ?? 0, color: STATUS_CFG.LIBUR.clr },
    { key: "PULANG", label: "Pulang", icon: PULANG_CFG.icon, count: pulangCount, color: PULANG_CFG.clr },
  ];

  if (!loading && tempatList.length === 0) {
    return (
      <>
        <div className="hidden space-y-5 p-1 lg:block">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-100 bg-white py-20 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-700">
              <Briefcase size={24} className="text-slate-300 dark:text-slate-500" />
            </div>
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-300">Anda belum menjadi guru pembimbing PKL siswa manapun</p>
            <p className="max-w-sm text-xs text-slate-400">Hubungi admin untuk ditetapkan sebagai pembimbing saat siswa ditempatkan PKL.</p>
          </div>
        </div>

        {appMode ? (
          <div className="space-y-5 lg:hidden">
            <div data-pkl-header>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">PKL</p>
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Absensi PKL</h1>
            </div>
            <AppEmpty icon={Briefcase} title="Anda belum menjadi guru pembimbing PKL siswa manapun" desc="Hubungi admin untuk ditetapkan sebagai pembimbing saat siswa ditempatkan PKL." />
          </div>
        ) : (
        <div className="relative -m-4 lg:hidden" style={{ background: "#D7263D" }}>
          <div data-pkl-header className="relative flex items-center px-4 pb-3 pt-4">
            <button type="button" onClick={() => router.push("/guru/dashboard")}
              className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
              <ChevronLeft size={18} />
            </button>
            <h1 className="absolute inset-x-0 text-center text-base font-bold text-white">Absensi PKL</h1>
          </div>
          <div className="rounded-t-[28px] bg-[#FFFFFF] p-4 dark:bg-[#1E293B]">
            <div className="flex flex-col items-center gap-3 rounded-3xl bg-white py-16 text-center shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:bg-[#1E293B]">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-700">
                <Briefcase size={24} className="text-slate-300 dark:text-slate-500" />
              </div>
              <p className="px-6 text-sm font-semibold text-slate-500 dark:text-slate-300">Anda belum menjadi guru pembimbing PKL siswa manapun</p>
              <p className="max-w-xs px-6 text-xs text-slate-400">Hubungi admin untuk ditetapkan sebagai pembimbing saat siswa ditempatkan PKL.</p>
            </div>
          </div>
        </div>
        )}
      </>
    );
  }

  return (
    <>
      <div id="status-kehadiran-hari-ini">
        <AbsensiDesktopShell
          judul="Absensi PKL"
          labelPilihan="Tempat PKL"
          aksi={<>
              <button type="button" onClick={() => setJadwalOpen(true)}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-[#2962FF]/10 px-4 text-xs font-bold text-[#1745B0] hover:bg-[#2962FF]/20 dark:bg-[#2962FF]/25 dark:text-[#BFDBFE]">
                <CalendarClock size={14} /> Jadwal Shift
              </button>
              <button type="button" onClick={() => setDokOpen(true)}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-[#2962FF]/10 px-4 text-xs font-bold text-[#1745B0] hover:bg-[#2962FF]/20 dark:bg-[#2962FF]/25 dark:text-[#BFDBFE]">
                <NotebookPen size={14} /> Dokumentasi
              </button>
              <TombolRekapKehadiran pkl />
              {!semua && <UnduhLaporanButton sumber="pkl" tanggal={tanggal} kelasId={selectedId} kelasNama={selectedTempat?.namaTempat ?? "Tempat"} siswaList={siswaList} />}
              <button type="button" onClick={loadRekap} disabled={loading}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-[#D97706] px-4 text-xs font-bold text-white disabled:opacity-60">
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
              </button>
            </>}
          kelasOptions={opsiTempat}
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
            <AbsensiMagangTable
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
              tempatMagangId={tempatId}
              tanggal={tanggal}
              onStatusUpdated={loadRekap}
            />
          }
          statistik={{ total, hadir: rekap.HADIR, izin: rekap.IZIN, sakit: rekap.SAKIT, alpa: rekap.ALPA, pulang: pulangCount, sudahAbsen }}
          samping={semua ? <RingkasanInstansi rekapAll={rekapAll} onPilih={setSelectedId} /> : <LaporanSeringTidakHadir kelasId={selectedId} kelasNama={selectedTempat?.namaTempat} sumber="pkl" ringkas />}
          ikutIsi
        />
      </div>

      <AbsensiMobile
        judul="Absensi PKL"
        onKembali={() => router.push("/guru/dashboard")}
        pemilih={semua ? "Semua Instansi" : selectedTempat?.namaTempat ?? "Tempat PKL"} pilihan={opsiTempat} aktifId={selectedId} onPilih={setSelectedId}
        tanggal={tanggal}
        onTanggal={setTanggal}
        loading={loading}
        onRefresh={loadRekap}
        filterOptions={filterOptions}
        activeFilter={activeFilter}
        onFilter={setActiveFilter}
        cari={cari}
        onCari={setCari}
        siswa={filteredSiswa}
        kunci={(s) => s.siswaId}
        renderSiswa={(s) => <MobileSiswaCard s={s} isPulangView={activeFilter === "PULANG"} tempatMagangId={s.tempatMagangId ?? tempatId} tanggal={tanggal} onStatusUpdated={loadRekap} onOpenDokumen={(sw, source) => { setDokumenSiswa(sw); setDokumenSource(source); }} />}
        kosong={siswaList.length === 0 ? "Belum ada siswa PKL di tempat ini" : "Tidak ada siswa yang cocok"}
        aksi={[{ ikon: CalendarClock, label: "Jadwal Shift", onClick: () => setJadwalOpen(true) }, { ikon: NotebookPen, label: "Dokumentasi", onClick: () => setDokOpen(true) }, ...(semua ? [] : [{ ikon: Download, label: "Unduh", onClick: () => setLaporanOpen(true) }])]}
        belumAbsen={<BelumAbsenPanel siswaList={siswaList} compact />}
        tambahan={<><TombolRekapKehadiran kartu pkl />{semua ? <RingkasanInstansi rekapAll={rekapAll} onPilih={setSelectedId} /> : <LaporanSeringTidakHadir kelasId={selectedId} kelasNama={selectedTempat?.namaTempat} sumber="pkl" cta />}</>}
      />

      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {laporanOpen && (
            <div data-plain className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={() => setLaporanOpen(false)} />
              <motion.div initial={{ opacity: 0, scale: 0.94, y: 24 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: 24 }}
                transition={{ type: "spring", damping: 28, stiffness: 300 }}
                className="relative z-10 flex w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900"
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
                    <DateInputID value={exportRange.weekAnchor} onChange={(v) => exportRange.setWeekAnchor(v)} className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#D7263D] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200" />
                  )}

                  {exportRange.rangeMode === "bulanan" && (
                    <div className="mt-3 flex items-center gap-1.5">
                      <select value={exportRange.bulan} onChange={(e) => exportRange.setBulan(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#D7263D] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200">
                        {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                      </select>
                      <select value={exportRange.tahun} onChange={(e) => exportRange.setTahun(Number(e.target.value))}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#D7263D] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200">
                        {[new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1].map((y) => <option key={y} value={y}>{y}</option>)}
                      </select>
                    </div>
                  )}

                  <div className="mt-4">
                    <ExportButtons tempatMagangId={selectedId} tempatNama={selectedTempat?.namaTempat ?? "Tempat"} range={exportRange.range} siswaList={siswaList} />
                  </div>
                  <p className="mt-3 flex items-center gap-1.5 text-[10px] text-slate-400 dark:text-slate-500">
                    <Download size={11} className="shrink-0 text-[#D7263D]" />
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
          <DokumenModal siswa={dokumenSiswa} tanggal={tanggal} kelas={selectedTempat?.namaTempat ?? ""} source={dokumenSource} onClose={() => setDokumenSiswa(null)} />
        )}
      </AnimatePresence>
      {jadwalOpen && <JadwalShiftModal tempatId={tempatId || undefined} onClose={() => { setJadwalOpen(false); loadRekap(); }} />}
      {dokOpen && <DokumentasiProjectModal tempatId={tempatId || undefined} onClose={() => setDokOpen(false)} />}
    </>
  );
}
