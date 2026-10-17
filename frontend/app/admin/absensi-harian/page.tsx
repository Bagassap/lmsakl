"use client";

import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ClipboardCheck, CalendarDays, BookOpen,
  ArrowRight, ChevronLeft, ChevronRight, ChevronDown, Eye, X, Bell, Check,
  Users, TrendingUp, LogOut, FileText, Download, Send, Loader2,
} from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { DokumenModal } from "@/components/absensi-harian/DokumenModal";
import { ExportButtons } from "@/components/absensi-harian/ExportButtons";
import { useExportRange } from "@/components/absensi-harian/useExportRange";
import { AbsensiHarianTable } from "@/components/absensi-harian/AbsensiHarianTable";
import { BelumAbsenPanel } from "@/components/absensi-harian/BelumAbsenPanel";
import { LaporanSeringTidakHadir } from "@/components/absensi-harian/LaporanSeringTidakHadir";
import { JadwalAbsenCard } from "@/components/absensi-harian/JadwalAbsenCard";
import { StatusBadge } from "@/components/absensi-harian/StatusBadge";
import { Avatar } from "@/components/shared/Avatar";
import { MobileDatePicker } from "@/components/shared/MobileDatePicker";
import { PageSizeToggle, paginate } from "@/components/shared/PageSizeToggle";
import { STATUS_CFG, PULANG_CFG, WALLET_GRADIENTS, MONTH_NAMES, RANGE_MODE_CARDS, todayJakarta, formatTgl, avatarColor } from "@/components/absensi-harian/shared";
import type { Kelas, RekapKelas, SiswaAbsensi, StatusAbsensi, FilterAbsensi } from "@/components/absensi-harian/types";
import { iconFg } from "@/lib/iconPalette";

function KirimPengingatCard({ kelasId, tanggal, siswaList }: { kelasId: string; tanggal: string; siswaList: SiswaAbsensi[] }) {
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
        body: JSON.stringify({ kelasId, tanggal }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) { toast.error("Gagal mengirim pengingat", data?.message ?? ""); return; }

      const text = belum.map((s, i) => `${i + 1}. ${s.nama}${s.nis ? ` (${s.nis})` : ""}`).join("\n");
      try { await navigator.clipboard.writeText(text); } catch {}

      setSent(true);
      toast.success("Pengingat terkirim!", `Notifikasi masuk ke ${data.count} siswa · daftar nama juga disalin untuk WA`);
      setTimeout(() => setSent(false), 2000);
    } catch {
      toast.error("Server tidak dapat dijangkau", "");
    } finally {
      setSending(false);
    }
  }

  return (
    <button type="button" onClick={kirim} disabled={!kelasId || belum.length === 0 || sending}
      className="flex h-full w-full flex-col justify-between rounded-3xl p-4 text-left transition-transform active:scale-[0.98] disabled:opacity-60"
      style={{ background: "#04198C" }}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#0540F2]">
        {sent ? <Check size={16} /> : <Bell size={16} />}
      </span>
      <div className="mt-2 min-w-0">
        <p className="truncate text-sm font-extrabold text-white">{sent ? "Terkirim!" : "Kirim Pengingat"}</p>
        <p className="truncate text-[10.5px] font-semibold text-white">
          {belum.length > 0 ? `${belum.length} siswa belum absen` : "Semua sudah absen"}
        </p>
      </div>
    </button>
  );
}

function KehadiranSlimCard({ hadirPct, kelasNama, onClick }: { hadirPct: number; kelasNama?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="flex w-full flex-col rounded-3xl bg-white p-4 text-left shadow-[0_2px_8px_rgba(0,0,0,0.06)] transition-transform active:scale-[0.98] dark:bg-[#1c2434]">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            Kehadiran Hari Ini{kelasNama ? ` · ${kelasNama}` : ""}
          </p>
          <p className="mt-0.5 text-2xl font-black text-slate-800 dark:text-white">{hadirPct}%</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-white">
            <TrendingUp size={18} />
          </span>
          <ArrowRight size={16} className="text-slate-300" />
        </div>
      </div>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${hadirPct}%` }} />
      </div>
    </button>
  );
}

function StatusRingRow({ label, icon: Icon, value, total, color, onClick }: {
  label: string; icon: React.ElementType; value: number; total: number; color: string; onClick: () => void;
}) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  const r = 15;
  const circumference = 2 * Math.PI * r;
  const dash = (pct / 100) * circumference;
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 py-2 text-left">
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
        <svg viewBox="0 0 36 36" className="h-10 w-10 -rotate-90">
          <circle cx="18" cy="18" r={r} stroke="#F0F4FF" strokeWidth="4" fill="none" />
          <circle cx="18" cy="18" r={r} stroke={color} strokeWidth="4" fill="none"
            strokeDasharray={`${dash} ${circumference - dash}`} strokeLinecap="round" />
        </svg>
        <Icon size={13} className="absolute" style={{ color }} />
      </div>
      <span className="flex-1 text-[13px] font-semibold text-slate-700 dark:text-slate-200">{label}</span>
      <span className="text-sm font-bold text-slate-800 dark:text-white">
        {value}<span className="font-medium text-slate-400 dark:text-slate-500">/{total}</span>
      </span>
    </button>
  );
}

function FlatStatTile({ icon: Icon, value, label, bg, fg }: {
  icon: React.ElementType; value: string | number; label: string; bg: string; fg: string;
}) {
  return (
    <div className="flex h-full flex-col justify-between rounded-3xl p-4" style={{ background: bg }}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white" style={{ color: bg }}>
        <Icon size={16} />
      </span>
      <div className="mt-2 min-w-0">
        <p className="truncate text-sm font-extrabold" style={{ color: fg }}>{value}</p>
        <p className="truncate text-[10.5px] font-semibold" style={{ color: fg }}>{label}</p>
      </div>
    </div>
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
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const canEdit = !!kelasId && !!tanggal && !isPulangView;
  // Siswa yang hanya absen pulang tetap ditampilkan sebagai "Pulang" di tampilan Semua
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
        <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{s.nama}</p>
        <div className="mt-0.5 flex items-center gap-1.5">
          <span className="text-[10.5px] font-medium tabular-nums text-slate-400 dark:text-slate-500">{s.nis ?? "—"}</span>
          {waktu && <span className="text-[10.5px] font-semibold tabular-nums text-slate-400 dark:text-slate-500">· {waktu}</span>}
        </div>
        {editing && (
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {(["HADIR", "IZIN", "SAKIT", "ALPA"] as StatusAbsensi[]).map((st) => {
              const cfg = STATUS_CFG[st];
              const active = s.status === st;
              return (
                <button key={st} type="button" disabled={saving} onClick={() => saveStatus(st)}
                  className="rounded-lg border px-2 py-1 text-[10px] font-bold transition-all disabled:cursor-wait disabled:opacity-50"
                  style={{
                    backgroundColor: active ? cfg.bg : "transparent",
                    color: active ? cfg.text : "#94a3b8",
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
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-white" style={{ background: "#0D1240" }}>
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
  const [selectedId, setSelectedId] = useState<string>("");
  const [tanggal, setTanggal] = useState(() => todayJakarta());
  const exportRange = useExportRange(tanggal);
  const [rekapAll, setRekapAll] = useState<RekapKelas[]>([]);
  const [loading, setLoading] = useState(false);
  const [dokumenSiswa, setDokumenSiswa] = useState<SiswaAbsensi | null>(null);
  const [dokumenSource, setDokumenSource] = useState<"hadir" | "pulang">("hadir");
  const [kelasPage, setKelasPage] = useState(0);
  const [activeFilter, setActiveFilter] = useState<FilterAbsensi | null>(null);
  const [tablePage, setTablePage] = useState(0);
  const [tablePageSize, setTablePageSize] = useState<number>(10);
  const [sendingReminder, setSendingReminder] = useState(false);
  const [laporanOpen, setLaporanOpen] = useState(false);
  const [statusPageOpen, setStatusPageOpen] = useState(false);
  const [kelasPickerOpen, setKelasPickerOpen] = useState(false);
  const KELAS_PER_PAGE = 4;

  const loadKelasList = useCallback(async () => {
    const res = await fetch("/api/kelas");
    const list = await res.json().catch(() => []);
    setKelasList(Array.isArray(list) ? list : []);
  }, []);

  useEffect(() => { loadKelasList(); }, [loadKelasList]);

  useEffect(() => {
    const maxPage = Math.max(0, Math.ceil(kelasList.length / KELAS_PER_PAGE) - 1);
    setKelasPage((p) => Math.min(p, maxPage));
  }, [kelasList.length]);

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

  useEffect(() => { setTablePage(0); }, [selectedId, tanggal, activeFilter, tablePageSize]);

  const selected = rekapAll.find((r) => r.kelasId === selectedId) ?? null;
  const siswaList = selected?.siswa ?? [];
  const rekap = selected?.rekap ?? { HADIR: 0, IZIN: 0, SAKIT: 0, ALPA: 0 };
  const pulangCount = selected?.pulangCount ?? 0;
  const total = siswaList.length;
  const belumAbsenCount = siswaList.filter((s) => s.status === null).length;
  const sudahAbsen = siswaList.filter((s) => s.status !== null).length;

  async function kirimPengingat() {
    if (!selectedId || belumAbsenCount === 0) return;
    setSendingReminder(true);
    try {
      const res = await fetch("/api/absensi-harian/kirim-pengingat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kelasId: selectedId, tanggal }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message ?? "Gagal mengirim pengingat");
      toast.success("Pengingat terkirim", `${data?.count ?? 0} siswa menerima notifikasi pengingat absensi`);
    } catch (e) {
      toast.error("Gagal mengirim pengingat", e instanceof Error ? e.message : "Coba lagi");
    } finally {
      setSendingReminder(false);
    }
  }

  function kelasStat(k: Kelas) {
    const idx = kelasList.findIndex((x) => x.id === k.id);
    const r = rekapAll.find((x) => x.kelasId === k.id);
    const hd = r?.rekap.HADIR ?? 0;
    const iz = r?.rekap.IZIN ?? 0;
    const sk = r?.rekap.SAKIT ?? 0;
    const al = r?.rekap.ALPA ?? 0;
    const tt = r?.siswa.length ?? k._count?.siswa ?? 0;
    const pl = r?.pulangCount ?? 0;
    return { idx: idx < 0 ? 0 : idx, hd, iz, sk, al, tt, pl, pct: tt > 0 ? Math.round((hd / tt) * 100) : 0 };
  }
  const kelasPageSlice = kelasList.slice(kelasPage * KELAS_PER_PAGE, kelasPage * KELAS_PER_PAGE + KELAS_PER_PAGE);
  const kelasPageCount = Math.ceil(kelasList.length / KELAS_PER_PAGE);

  const filteredSiswa = !activeFilter
    ? siswaList
    : activeFilter === "PULANG"
      ? siswaList.filter((s) => !!s.waktuPulang)
      : siswaList.filter((s) => s.status === activeFilter);
  const { pageItems: pagedSiswa, pageCount: tablePageCount, start: tableStart, end: tableEnd } = paginate(filteredSiswa, tablePage, tablePageSize);

  function toggleFilter(key: FilterAbsensi) {
    setActiveFilter((prev) => (prev === key ? null : key));
  }

  const hadirPct = total > 0 ? Math.round((rekap.HADIR / total) * 100) : 0;
  const filterOptions: { key: FilterAbsensi | null; label: string; icon: React.ElementType; count: number; color: string }[] = [
    { key: null, label: "Semua", icon: Users, count: total, color: "#F2CB05" },
    { key: "HADIR", label: "Hadir", icon: STATUS_CFG.HADIR.icon, count: rekap.HADIR, color: STATUS_CFG.HADIR.clr },
    { key: "IZIN", label: "Izin", icon: STATUS_CFG.IZIN.icon, count: rekap.IZIN, color: STATUS_CFG.IZIN.clr },
    { key: "SAKIT", label: "Sakit", icon: STATUS_CFG.SAKIT.icon, count: rekap.SAKIT, color: STATUS_CFG.SAKIT.clr },
    { key: "ALPA", label: "Alpa", icon: STATUS_CFG.ALPA.icon, count: rekap.ALPA, color: STATUS_CFG.ALPA.clr },
    { key: "PULANG", label: "Pulang", icon: PULANG_CFG.icon, count: pulangCount, color: PULANG_CFG.clr },
  ];

  return (
    <>
      <div className="hidden space-y-5 p-1 lg:block">
        <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
          <div className="relative flex items-center gap-3 sm:gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl sm:h-14 sm:w-14" style={{ background: "linear-gradient(155deg, rgba(255,255,255,0.4), rgba(255,255,255,0) 55%), #0540F2", boxShadow: "0 5px 10px -3px #0540F280, inset 0 2px 2px rgba(255,255,255,0.5), inset 0 -3px 4px rgba(0,0,0,0.18)" }}>
              <ClipboardCheck size={22} className="text-white sm:hidden" />
              <ClipboardCheck size={26} className="hidden text-white sm:block" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">Presensi Wajib Harian</span>
              <h1 className="text-xl font-extrabold leading-tight text-slate-800 dark:text-white sm:text-2xl">Absensi Harian</h1>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="flex flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800 lg:col-span-2">
            <div className="p-6">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">Kelas</p>
                <div className="flex items-center gap-2">
                  {kelasPageCount > 1 && (
                    <span className="text-xs font-semibold text-slate-400">{kelasPage + 1} / {kelasPageCount}</span>
                  )}
                  <button type="button" onClick={() => setKelasPage((p) => Math.max(0, p - 1))} disabled={kelasPage === 0}
                    className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700">
                    <ChevronLeft size={13} />
                  </button>
                  <button type="button" onClick={() => setKelasPage((p) => (p + 1 < kelasPageCount ? p + 1 : p))} disabled={kelasPage + 1 >= kelasPageCount}
                    className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700">
                    <ChevronRight size={13} />
                  </button>
                </div>
              </div>

              {kelasList.length === 0 ? (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {kelasPageSlice.map((k) => {
                    const s = kelasStat(k);
                    const isSelected = k.id === selectedId;
                    const idx = s.idx % WALLET_GRADIENTS.length;
                    const rawColor = WALLET_GRADIENTS[idx];
                    const color = rawColor === "#F2CB05" ? "#A16207" : rawColor;
                    return (
                      <button type="button" key={k.id} onClick={() => setSelectedId(k.id)}
                        className={`relative flex h-32 flex-col justify-between overflow-hidden rounded-2xl border p-5 text-left transition-all ${isSelected ? "" : "border-slate-100 bg-slate-50 dark:border-slate-700 dark:bg-slate-700/40"}`}
                        style={isSelected ? { borderColor: color, backgroundColor: `${color}14` } : undefined}>
                        <div className="relative flex h-9 w-9 items-center justify-center rounded-2xl text-white"
                          style={{
                            background: `linear-gradient(155deg, rgba(255,255,255,0.4), rgba(255,255,255,0) 55%), ${color}`,
                            boxShadow: `0 5px 10px -3px ${color}80, inset 0 2px 2px rgba(255,255,255,0.5), inset 0 -3px 4px rgba(0,0,0,0.18)`,
                          }}>
                          <BookOpen size={16} />
                        </div>
                        <div className="relative">
                          <p className="truncate text-xl font-black leading-tight text-slate-800 dark:text-white">{k.nama}</p>
                          <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{s.hd}/{s.tt} hadir · {s.pl} pulang</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedId && (
                <button type="button" onClick={kirimPengingat} disabled={sendingReminder || belumAbsenCount === 0}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-[#0B0940] transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ background: "#F2CB05" }}>
                  {sendingReminder ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                  {belumAbsenCount === 0
                    ? "Semua siswa sudah absen"
                    : `Kirim Pengingat Absensi (${belumAbsenCount} siswa)`}
                </button>
              )}
            </div>

            <div className="border-t border-slate-100 p-5 dark:border-slate-700">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-800 dark:text-white">
                    Status Kehadiran Hari Ini <span className="font-medium text-slate-400">({total})</span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">{formatTgl(tanggal)}</p>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-600 dark:bg-slate-700/50 sm:w-full sm:max-w-xs">
                  <CalendarDays size={14} className="shrink-0 text-slate-400" />
                  <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-sm font-semibold text-slate-700 focus:outline-none dark:text-slate-200" />
                </div>
              </div>

              <div className="mt-6 mb-2 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-6 pb-2 dark:border-slate-700">
                <span className="mr-1 text-xs font-semibold text-slate-400">Status:</span>
                {filterOptions.map((opt) => {
                  const active = activeFilter === opt.key;
                  return (
                    <button key={String(opt.key)} type="button"
                      onClick={() => (opt.key === null ? setActiveFilter(null) : toggleFilter(opt.key))}
                      className="rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors"
                      style={active ? { backgroundColor: opt.color, color: iconFg(opt.color) } : {}}>
                      <span className={`flex items-center gap-2 ${active ? "" : "text-slate-500 hover:text-slate-700 dark:text-slate-300 dark:hover:text-white"}`}>
                        <opt.icon size={16} />
                        {opt.label}
                        <span className={`rounded-md px-2 py-0.5 text-xs ${active ? "bg-white/20" : "bg-slate-100 dark:bg-slate-700"}`}>
                          {opt.count}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-[11px] dark:border-slate-700">
                <span className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                  <Users size={12} className="text-[#0540F2]" />
                  Total {total} siswa
                </span>
                <span className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                  <TrendingUp size={12} className="text-[#0540F2]" />
                  Kehadiran {hadirPct}%
                </span>
                <span className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                  <LogOut size={12} className="text-[#0540F2]" />
                  Sudah pulang {pulangCount} siswa
                </span>
              </div>
            </div>

            <div className="overflow-hidden border-t border-slate-100 dark:border-slate-700">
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
              />
            </div>
          </div>

          <div className="flex h-full flex-col gap-4">
            <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
              <div className="mb-3 flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#0B0940]" style={{ background: "#F2CB05" }}>
                  <FileText size={18} />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-white">Unduh Laporan</p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500">Ekspor rekap absensi ke PDF/Excel</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {RANGE_MODE_CARDS.map((opt) => {
                  const active = exportRange.rangeMode === opt.key;
                  return (
                    <button key={opt.key} type="button" onClick={() => exportRange.setRangeMode(opt.key)}
                      className={`flex flex-col items-center gap-1 rounded-xl px-2 py-3 text-center shadow-sm transition-all ${opt.onLime ? "text-black" : "text-white"}`}
                      style={{ background: opt.gradient, opacity: active ? 1 : 0.55, outline: active ? "2px solid white" : "2px solid transparent", outlineOffset: active ? "2px" : "0" }}>
                      <opt.icon size={16} />
                      <span className="text-[11px] font-bold">{opt.label}</span>
                      <span className={`text-[9px] leading-tight ${opt.onLime ? "text-black/70" : "text-white/75"}`}>{opt.caption}</span>
                    </button>
                  );
                })}
              </div>

              {exportRange.rangeMode === "mingguan" && (
                <input type="date" value={exportRange.weekAnchor} onChange={(e) => exportRange.setWeekAnchor(e.target.value)}
                  title={`Minggu: ${formatTgl(exportRange.weekRange.start)} – ${formatTgl(exportRange.weekRange.end)}`}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#056CF2] dark:border-slate-600 dark:bg-slate-700/50 dark:text-slate-200" />
              )}

              {exportRange.rangeMode === "bulanan" && (
                <div className="mt-2 flex items-center gap-1.5">
                  <select value={exportRange.bulan} onChange={(e) => exportRange.setBulan(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#056CF2] dark:border-slate-600 dark:bg-slate-700/50 dark:text-slate-200">
                    {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </select>
                  <select value={exportRange.tahun} onChange={(e) => exportRange.setTahun(Number(e.target.value))}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#056CF2] dark:border-slate-600 dark:bg-slate-700/50 dark:text-slate-200">
                    {[new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1].map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
              )}

              <div className="mt-3">
                <ExportButtons kelasId={selectedId} kelasNama={selected?.kelas.nama ?? "Kelas"} range={exportRange.range} siswaList={siswaList} />
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-[10px] text-slate-400 dark:text-slate-500">
                <Download size={11} className="shrink-0 text-[#0540F2]" />
                Pilih rentang waktu, lalu klik salah satu tombol ekspor
              </p>
            </div>

            <LaporanSeringTidakHadir kelasId={selectedId} kelasNama={selected?.kelas.nama} siswaList={siswaList} />

            <JadwalAbsenCard />
          </div>
        </div>
      </div>

      <div className="relative -m-4 lg:hidden" style={{ background: "#0540F2" }}>
        <div className="relative flex items-center px-4 pb-3 pt-4">
          <button type="button" onClick={() => router.push("/admin/dashboard")}
            className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white active:bg-white/25">
            <ChevronLeft size={18} />
          </button>
          <h1 className="absolute inset-x-0 text-center text-base font-bold text-white">Absensi Harian</h1>
        </div>

        <div className="space-y-4 rounded-t-[28px] bg-surface p-4 dark:bg-[#1c2434]">

          <div className="flex items-center gap-2 rounded-3xl bg-white p-2.5 shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:bg-[#1c2434]">
            <button type="button" onClick={() => setKelasPickerOpen(true)}
              className="flex h-11 min-w-0 flex-1 items-center justify-between rounded-xl bg-slate-50 px-3 text-left dark:bg-slate-700/40">
              <span className="truncate text-sm font-bold text-slate-700 dark:text-slate-200">
                {selected ? `${selected.kelas.nama} · ${hadirPct}% hadir` : "Pilih kelas"}
              </span>
              <ChevronDown size={14} className="ml-2 shrink-0 text-slate-400" />
            </button>
            <MobileDatePicker value={tanggal} onChange={setTanggal} flat />
          </div>

          <KehadiranSlimCard hadirPct={hadirPct} kelasNama={selected?.kelas.nama} onClick={() => setStatusPageOpen(true)} />

          <div className="grid grid-cols-2 gap-2.5">
            <FlatStatTile icon={ClipboardCheck} value={`${sudahAbsen}/${total}`} label="Progres Absen"
              bg="#04198C" fg="#FFFFFF" />
            <KirimPengingatCard kelasId={selectedId} tanggal={tanggal} siswaList={siswaList} />
          </div>

          <div className="rounded-3xl bg-white p-4 shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:bg-[#1c2434]">
            <p className="text-[12.5px] font-bold text-slate-800 dark:text-white">Rincian Status</p>
            <div className="mt-1 divide-y divide-slate-100 dark:divide-slate-700/40">
              <StatusRingRow label="Hadir" icon={STATUS_CFG.HADIR.icon} value={rekap.HADIR} total={total}
                color={STATUS_CFG.HADIR.clr} onClick={() => setActiveFilter("HADIR")} />
              <StatusRingRow label="Izin" icon={STATUS_CFG.IZIN.icon} value={rekap.IZIN} total={total}
                color={STATUS_CFG.IZIN.clr} onClick={() => setActiveFilter("IZIN")} />
              <StatusRingRow label="Sakit" icon={STATUS_CFG.SAKIT.icon} value={rekap.SAKIT} total={total}
                color={STATUS_CFG.SAKIT.clr} onClick={() => setActiveFilter("SAKIT")} />
              <StatusRingRow label="Alpa" icon={STATUS_CFG.ALPA.icon} value={rekap.ALPA} total={total}
                color={STATUS_CFG.ALPA.clr} onClick={() => setActiveFilter("ALPA")} />
            </div>
            <div className="mt-2 border-t border-slate-100 pt-3 dark:border-slate-700/40">
              <BelumAbsenPanel siswaList={siswaList} compact />
            </div>
          </div>

          <LaporanSeringTidakHadir kelasId={selectedId} kelasNama={selected?.kelas.nama} cta />

          <JadwalAbsenCard />
        </div>
      </div>

      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {kelasPickerOpen && (
            <div className="fixed inset-0 z-[60] flex items-end justify-center">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={() => setKelasPickerOpen(false)} />
              <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 28, stiffness: 300 }}
                className="relative z-10 flex w-full flex-col overflow-hidden rounded-t-3xl bg-white dark:bg-[#1c2434]"
                style={{ maxHeight: "80vh" }}>
                <div className="flex items-center justify-between px-5 pt-5">
                  <h3 className="text-base font-extrabold text-slate-800 dark:text-white">Pilih Kelas</h3>
                  <button type="button" onClick={() => setKelasPickerOpen(false)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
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
                        className={`flex w-full items-center justify-between rounded-2xl px-3 py-3 text-left transition-colors ${isSelected ? "bg-primary/10" : ""}`}>
                        <div className="min-w-0">
                          <p className={`truncate text-sm font-bold ${isSelected ? "text-primary" : "text-slate-800 dark:text-slate-100"}`}>{k.nama}</p>
                          <p className="truncate text-[11px] text-slate-400">{s.hd}/{s.tt} hadir · Izin {s.iz} · Sakit {s.sk} · Alpa {s.al} · Pulang {s.pl}</p>
                        </div>
                        <span className={`shrink-0 rounded-lg px-2 py-1 text-xs font-bold ${isSelected ? "bg-primary/15 text-primary" : "bg-slate-100 text-slate-500"}`}>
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
          {statusPageOpen && (
            <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="fixed inset-0 z-50 flex flex-col bg-surface dark:bg-[#1c2434]">
              <div className="shrink-0 bg-primary pb-3 pt-4">
                <div className="relative flex items-center justify-between px-4">
                  <button type="button" onClick={() => setStatusPageOpen(false)}
                    className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white active:bg-white/25">
                    <ChevronLeft size={18} />
                  </button>
                  <h1 className="absolute inset-x-0 text-center text-base font-bold text-white">
                    Status Kehadiran <span className="font-medium text-white/70">({total})</span>
                  </h1>
                  <button type="button" onClick={() => setLaporanOpen(true)}
                    className="relative z-10 flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-primary active:scale-95">
                    <Download size={12} />
                    <span className="text-[11px] font-bold">Unduh</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {filterOptions.map((opt) => {
                    const active = activeFilter === opt.key;
                    return (
                      <button key={String(opt.key)} type="button"
                        onClick={() => (opt.key === null ? setActiveFilter(null) : toggleFilter(opt.key))}
                        className="flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors"
                        style={active ? { backgroundColor: opt.color, color: iconFg(opt.color) } : { backgroundColor: "#fff" }}>
                        <opt.icon size={13} className={active ? "" : "text-slate-400"} />
                        <span className={active ? "" : "text-slate-500 dark:text-slate-300"}>{opt.label}</span>
                        <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold dark:bg-slate-700"
                          style={active ? { color: opt.color } : undefined}>
                          {opt.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 overflow-hidden rounded-3xl bg-white dark:bg-[#1c2434]">
                  {loading ? (
                    <div className="space-y-3 p-4">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="flex items-center gap-3">
                          <div className="h-9 w-9 animate-pulse rounded-full bg-slate-100 dark:bg-slate-700" />
                          <div className="h-4 flex-1 animate-pulse rounded bg-slate-100 dark:bg-slate-700" />
                        </div>
                      ))}
                    </div>
                  ) : filteredSiswa.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 py-12 text-center">
                      <Users size={22} className="text-slate-300 dark:text-slate-600" />
                      <p className="text-xs font-medium text-slate-400 dark:text-slate-500">
                        {siswaList.length === 0 ? "Belum ada siswa di kelas ini" : "Tidak ada siswa dengan status ini"}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 px-4 dark:divide-slate-700/40">
                      {pagedSiswa.map((s) => (
                        <MobileSiswaCard key={s.siswaId} s={s} isPulangView={activeFilter === "PULANG"}
                          kelasId={selectedId} tanggal={tanggal} onStatusUpdated={loadRekap} onOpenDokumen={(sw, source) => { setDokumenSiswa(sw); setDokumenSource(source); }} />
                      ))}
                    </div>
                  )}
                </div>

                {filteredSiswa.length > 0 && (
                  <div className="mt-3 space-y-2 rounded-2xl bg-white px-4 py-3 dark:bg-[#1c2434]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-400 dark:text-slate-500">{tableStart}–{tableEnd} dari {filteredSiswa.length}</span>
                      <PageSizeToggle value={tablePageSize} onChange={setTablePageSize} />
                    </div>
                    {tablePageCount > 1 && (
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setTablePage((p) => Math.max(0, p - 1))} disabled={tablePage === 0}
                          className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-500">
                          <ChevronLeft size={14} />
                        </button>
                        <span className="px-1.5 text-xs font-bold text-slate-500 dark:text-slate-300">{tablePage + 1}/{tablePageCount}</span>
                        <button onClick={() => setTablePage((p) => Math.min(tablePageCount - 1, p + 1))} disabled={tablePage >= tablePageCount - 1}
                          className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-500">
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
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
                className="relative z-10 flex w-full flex-col overflow-hidden rounded-t-3xl bg-white dark:bg-[#1c2434]"
                style={{ maxHeight: "88vh" }}>
                <div className="flex items-center justify-between px-5 pt-5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
                      <FileText size={16} />
                    </span>
                    <div>
                      <h3 className="text-base font-extrabold text-slate-800 dark:text-white">Unduh Laporan</h3>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500">Ekspor rekap absensi ke PDF/Excel</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => setLaporanOpen(false)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                    <X size={15} />
                  </button>
                </div>

                <div className="overflow-y-auto px-5 pb-6 pt-4">
                  <div className="grid grid-cols-3 gap-2">
                    {RANGE_MODE_CARDS.map((opt) => {
                      const active = exportRange.rangeMode === opt.key;
                      return (
                        <button key={opt.key} type="button" onClick={() => exportRange.setRangeMode(opt.key)}
                          className={`flex flex-col items-center gap-1 rounded-xl px-2 py-3 text-center transition-all ${active ? `shadow-sm ${opt.onLime ? "text-black" : "text-white"}` : "bg-slate-100 text-[#94A3B8] dark:bg-slate-700/50"}`}
                          style={active ? { background: opt.gradient } : undefined}>
                          <opt.icon size={16} />
                          <span className="text-[11px] font-bold">{opt.label}</span>
                          <span className={`text-[9px] leading-tight ${active ? (opt.onLime ? "text-black/70" : "text-white/75") : "text-[#94A3B8]"}`}>{opt.caption}</span>
                        </button>
                      );
                    })}
                  </div>

                  {exportRange.rangeMode === "mingguan" && (
                    <input type="date" value={exportRange.weekAnchor} onChange={(e) => exportRange.setWeekAnchor(e.target.value)}
                      title={`Minggu: ${formatTgl(exportRange.weekRange.start)} – ${formatTgl(exportRange.weekRange.end)}`}
                      className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#056CF2] dark:border-slate-600 dark:bg-slate-700/50 dark:text-slate-200" />
                  )}

                  {exportRange.rangeMode === "bulanan" && (
                    <div className="mt-3 flex items-center gap-1.5">
                      <select value={exportRange.bulan} onChange={(e) => exportRange.setBulan(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#056CF2] dark:border-slate-600 dark:bg-slate-700/50 dark:text-slate-200">
                        {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                      </select>
                      <select value={exportRange.tahun} onChange={(e) => exportRange.setTahun(Number(e.target.value))}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#056CF2] dark:border-slate-600 dark:bg-slate-700/50 dark:text-slate-200">
                        {[new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1].map((y) => <option key={y} value={y}>{y}</option>)}
                      </select>
                    </div>
                  )}

                  <div className="mt-4">
                    <ExportButtons kelasId={selectedId} kelasNama={selected?.kelas.nama ?? "Kelas"} range={exportRange.range} siswaList={siswaList} />
                  </div>
                  <p className="mt-3 flex items-center gap-1.5 text-[10px] text-slate-400 dark:text-slate-500">
                    <Download size={11} className="shrink-0 text-[#0540F2]" />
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
      </AnimatePresence>
    </>
  );
}
