"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ClipboardList, Search, Plus, Pencil, Trash2, Send, CalendarClock, GraduationCap, ListChecks, PenLine, Sheet,
  SlidersHorizontal, CheckCircle, X, ChevronRight,
  Clock, CheckCircle2, Eye, Tag, Users, UserRound, Inbox, Settings2,
} from "lucide-react";
import { MobileDetailModal } from "@/components/shared/MobileDetailModal";
import { formatTgl, isTugasActive, tipeLabel } from "./types";
import type { TugasItem, TugasSubmisiItem } from "./types";
import { LayarDetailApp } from "@/components/materi/LayarDetailApp";
import { gayaTugas } from "@/components/materi/warnaJenis";
import { useIsAppMode } from "@/lib/pwaInstall";
import { iconColor, iconFg, iconSoft } from "@/lib/iconPalette";

const TIPE_BADGE: Record<string, { icon: typeof ListChecks; cls: string }> = {
  PILIHAN_GANDA: { icon: ListChecks, cls: "bg-[#A1F919] text-[#000000]" },
  ESSAY: { icon: PenLine, cls: "bg-[#FDECEE] text-[#D7263D] dark:bg-[#D7263D]/20 dark:text-[#FDECEE]" },
  SPREADSHEET: { icon: Sheet, cls: "bg-[#A1F919] text-[#000000]" },
};
import { TabelPaginasi } from "@/components/shared/TabelPaginasi";
import { paginate } from "@/components/shared/PageSizeToggle";
import { namaOrang } from "@/lib/nama";
import { inisial, warnaInisial } from "@/lib/inisial";
import { AppFeaturedRow, AppListItem, PilMapel, relDeadline, type AppItemMeta } from "@/components/materi/AppMateriTugasUI";

function chunkOf4<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += 4) out.push(items.slice(i, i + 4));
  return out;
}

const WARNA_TIPE: Record<string, { warna: string; icon: typeof ListChecks }> = {
  PILIHAN_GANDA: { warna: "#2962FF", icon: ListChecks },
  ESSAY: { warna: "#D97706", icon: PenLine },
  SPREADSHEET: { warna: "#22A06B", icon: Sheet },
};

export function TugasListCard({
  tugasList, submisiList, loading, onAddTugas, onEditTugas, onDeleteTugas, onLihatSubmisi,
  currentUserId, currentUserRole, canCreate = true,
  mobileNative = false, search: controlledSearch, onSearchChange: controlledOnSearchChange,
}: {
  tugasList: TugasItem[];
  submisiList: TugasSubmisiItem[];
  loading: boolean;
  onAddTugas: () => void;
  onEditTugas: (t: TugasItem) => void;
  onDeleteTugas: (id: string) => void;
  onLihatSubmisi: (t: TugasItem) => void;
  currentUserId?: string;
  currentUserRole?: string;
  canCreate?: boolean;
  mobileNative?: boolean;
  search?: string;
  onSearchChange?: (v: string) => void;
}) {
  const appMode = useIsAppMode();
  const [tab, setTab] = useState<"active" | "completed">("active");
  const [internalSearch, setInternalSearch] = useState("");
  const search = controlledSearch ?? internalSearch;
  const setSearch = controlledOnSearchChange ?? setInternalSearch;
  const [mapelFilter, setMapelFilter] = useState<string | null>(null);
  const [halaman, setHalaman] = useState(0);
  const [ukuranHalaman, setUkuranHalaman] = useState(10);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [detailItem, setDetailItem] = useState<TugasItem | null>(null);
  const canEdit = (t: TugasItem) => !currentUserRole || currentUserRole === "ADMIN" || t.createdBy.id === currentUserId;

  const uniqueMapel = useMemo(() => Array.from(new Set(tugasList.map((t) => t.mapel))).sort(), [tugasList]);

  const active = tugasList.filter((t) => isTugasActive(t));
  const completed = tugasList.filter((t) => !isTugasActive(t));
  const shown = (tab === "active" ? active : completed)
    .filter((t) => !mapelFilter || t.mapel === mapelFilter)
    .filter((t) => t.judul.toLowerCase().includes(search.trim().toLowerCase()) || t.mapel.toLowerCase().includes(search.trim().toLowerCase()));
  const chunked = useMemo(() => chunkOf4(shown), [shown]);
  const semuaApp = useMemo(() => {
    const q = search.trim().toLowerCase();
    const cocok = (t: TugasItem) => (!mapelFilter || t.mapel === mapelFilter) && (!q || t.judul.toLowerCase().includes(q) || t.mapel.toLowerCase().includes(q));
    const aktif = tugasList.filter((t) => isTugasActive(t) && cocok(t)).sort((a, b) => +new Date(a.deadline) - +new Date(b.deadline));
    const lewat = tugasList.filter((t) => !isTugasActive(t) && cocok(t)).sort((a, b) => +new Date(b.deadline) - +new Date(a.deadline));
    return [...aktif, ...lewat];
  }, [tugasList, mapelFilter, search]);
  const jumlahHalaman = Number.isFinite(ukuranHalaman) ? Math.max(1, Math.ceil(shown.length / ukuranHalaman)) : 1;
  const halamanAman = Math.min(halaman, jumlahHalaman - 1);
  const halamanTabel = paginate(shown, halamanAman, ukuranHalaman);
  const metaApp = (t: TugasItem): AppItemMeta => {
    const n = submisiList.filter((s) => s.tugasId === t.id).length;
    return isTugasActive(t) ? { icon: Clock, text: relDeadline(t.deadline) } : { icon: CheckCircle2, text: `Selesai · ${n} terkumpul`, done: true };
  };

  return (
    <div className="min-w-0">
    <div className="hidden flex-col bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden lg:flex">
      <div className="px-5 pt-5 pb-0" style={{ background: "#F1F5F9" }}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-primary">
              <ClipboardList size={14} className="text-white" />
            </div>
            <p className="text-base font-bold text-slate-800 dark:text-slate-100">Daftar Tugas</p>
          </div>
          {canCreate && (
            <button onClick={onAddTugas}
              className="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl text-white shadow-sm bg-primary">
              <Plus size={13} /> Tambah Tugas
            </button>
          )}
        </div>
        <div className="relative mb-3">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 dark:text-slate-500" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama tugas atau mapel..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-700 outline-none focus:border-[#D97706] focus:ring-2 focus:ring-[#FFFFFF] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:focus:ring-[#000000]/30" />
        </div>
        <div className="flex gap-6 border-b border-slate-100 dark:border-slate-700">
          <button onClick={() => setTab("active")}
            className={`pb-3 text-sm font-semibold border-b-2 -mb-px transition-all ${tab === "active" ? "border-[#00AAFA] text-[#D7263D] dark:text-[#F07A8A]" : "text-slate-400 border-transparent hover:text-slate-600"}`}>
            Aktif
            {tab === "active" && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-lg text-white font-bold" style={{ backgroundColor: "#D7263D" }}>{active.length}</span>}
          </button>
          <button onClick={() => setTab("completed")}
            className={`pb-3 text-sm font-semibold border-b-2 -mb-px transition-all ${tab === "completed" ? "border-[#D97706] text-[#5D900F] dark:text-[#F5A3AE]" : "text-slate-400 border-transparent hover:text-slate-600"}`}>
            Selesai
            {tab === "completed" && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-lg text-white font-bold" style={{ backgroundColor: "#D97706" }}>{completed.length}</span>}
          </button>
        </div>
      </div>

      <div className="max-h-[560px] overflow-auto">
        {loading && <div className="px-5 py-10 text-center text-sm text-slate-400">Memuat data...</div>}
        {!loading && shown.length === 0 && (
          <div className="px-5 py-12 text-center">
            <ClipboardList size={32} className="mx-auto mb-3 text-slate-200" />
            <p className="text-sm text-slate-400">{search.trim() ? `Tidak ada tugas dengan nama "${search.trim()}"` : tab === "active" ? "Tidak ada tugas aktif" : "Tidak ada tugas selesai"}</p>
          </div>
        )}
        {!loading && shown.length > 0 && (
          <table className="w-full table-fixed text-left text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur dark:bg-slate-700/95">
              <tr>
                <th className="whitespace-nowrap pl-5 pr-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5"><ClipboardList size={13} className="shrink-0 text-[#F0566A]" />Tugas</span></th>
                <th className="hidden w-[132px] 2xl:table-cell whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5"><Tag size={13} className="shrink-0 text-[#F0566A]" />Jenis</span></th>
                <th className="hidden xl:table-cell whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5"><GraduationCap size={13} className="shrink-0 text-[#F0566A]" />Mata Pelajaran</span></th>
                <th className="w-[124px] whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5"><Users size={13} className="shrink-0 text-[#F0566A]" />Kelas</span></th>
                <th className="hidden 2xl:table-cell whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5"><UserRound size={13} className="shrink-0 text-[#F0566A]" />Pengajar</span></th>
                <th className="hidden w-[140px] xl:table-cell whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5"><CalendarClock size={13} className="shrink-0 text-[#F0566A]" />Deadline</span></th>
                <th className="hidden w-[112px] xl:table-cell whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5"><Inbox size={13} className="shrink-0 text-[#F0566A]" />Terkumpul</span></th>
                <th className="w-[156px] whitespace-nowrap px-5 text-right py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5 justify-end"><Settings2 size={13} className="shrink-0 text-[#F0566A]" />Aksi</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {halamanTabel.pageItems.map((t) => {
                const cnt = submisiList.filter((s) => s.tugasId === t.id).length;
                const jenis = WARNA_TIPE[t.tipe] ?? { warna: "#D7263D", icon: ClipboardList };
                const IkonJenis = jenis.icon;
                const pembuat = namaOrang(t.createdBy.nama);
                const aktif = isTugasActive(t);
                return (
                  <tr key={t.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/40">
                    <td className="overflow-hidden py-3 pl-5 pr-3">
                      <button data-keep-style type="button" onClick={() => onLihatSubmisi(t)} className="flex w-full min-w-0 items-center gap-3 text-left">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl" style={{ background: `${jenis.warna}1F`, color: jenis.warna }}>
                          <IkonJenis size={17} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-1 text-sm font-bold text-slate-900 hover:text-[#D7263D] dark:text-white dark:hover:text-[#F5A3AE]">{t.judul}</span>
                          <span className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            <Clock size={10} className="shrink-0" />
                            <span className="truncate">{aktif ? relDeadline(t.deadline) : "Sudah berakhir"}</span>
                          </span>
                        </span>
                      </button>
                    </td>
                    <td className="hidden 2xl:table-cell overflow-hidden whitespace-nowrap px-3 py-3">
                      <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-bold" style={{ background: `${jenis.warna}1A`, color: jenis.warna }}>
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: jenis.warna }} />{tipeLabel(t.tipe)}
                      </span>
                    </td>
                    <td className="hidden xl:table-cell overflow-hidden px-3 py-3">
                      <span className="block max-w-[160px] truncate text-[13px] font-medium text-slate-600 dark:text-slate-300" title={t.mapel}>{t.mapel}</span>
                    </td>
                    <td className="overflow-hidden whitespace-nowrap px-3 py-3">
                      <span title={t.kelasList.map((k) => k.nama).join(", ") || "Semua kelas"}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B82F6]/50 bg-[#3B82F6]/10 py-1 pl-1 pr-2.5 text-[11px] font-bold text-[#2563EB] dark:text-[#93C5FD]">
                        {t.kelasList.length > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-[#3B82F6] px-1 text-[10px] font-extrabold text-white">{t.kelasList.length}</span>}
                        <span className={t.kelasList.length ? "" : "pl-1.5"}>{t.kelasList.length ? "Kelas" : "Semua kelas"}</span>
                      </span>
                    </td>
                    <td className="hidden 2xl:table-cell overflow-hidden px-3 py-3">
                      <span className="flex max-w-[170px] items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold text-white" style={{ background: warnaInisial(pembuat) }}>{inisial(pembuat)}</span>
                        <span className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200" title={pembuat}>{pembuat}</span>
                      </span>
                    </td>
                    <td className="hidden xl:table-cell overflow-hidden whitespace-nowrap px-3 py-3">
                      <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${aktif ? "border-[#22A06B]/50 bg-[#22A06B]/10 text-[#15803D] dark:text-[#86EFAC]" : "border-slate-300 bg-slate-100 text-slate-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300"}`}>
                        <CalendarClock size={11} /> {formatTgl(t.deadline)}
                      </span>
                    </td>
                    <td className="hidden xl:table-cell overflow-hidden whitespace-nowrap px-3 py-3">
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#2962FF]/50 bg-[#2962FF]/10 py-1 pl-1 pr-2.5 text-[11px] font-bold text-[#1745B0] dark:text-[#93C5FD]">
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-[#2962FF] px-1 text-[10px] font-extrabold text-white">{cnt}</span>
                        Siswa
                      </span>
                    </td>
                    <td className="overflow-hidden whitespace-nowrap px-5 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button data-keep-style onClick={() => onLihatSubmisi(t)} title="Lihat pengumpulan" aria-label="Lihat pengumpulan"
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D7263D]/10 text-[#D7263D] transition-colors hover:bg-[#D7263D] hover:text-white dark:bg-[#D7263D]/30 dark:text-[#F5A3AE]">
                          <Eye size={14} />
                        </button>
                        {canEdit(t) && (
                          <>
                            <button data-keep-style onClick={() => onEditTugas(t)} title="Edit" aria-label="Edit"
                              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D97706]/10 text-[#D97706] transition-colors hover:bg-[#D97706] hover:text-white dark:bg-[#D97706]/20 dark:text-[#FDBA74]">
                              <Pencil size={14} />
                            </button>
                            <button data-keep-style onClick={() => onDeleteTugas(t.id)} title="Hapus" aria-label="Hapus"
                              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EF4444]/10 text-[#DC2626] transition-colors hover:bg-[#EF4444] hover:text-white dark:bg-[#EF4444]/20 dark:text-[#FCA5A5]">
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <TabelPaginasi total={shown.length} start={halamanTabel.start} end={halamanTabel.end} page={halamanAman} pageCount={halamanTabel.pageCount}
        onPage={setHalaman} pageSize={ukuranHalaman} onPageSize={setUkuranHalaman} />
    </div>

    {mobileNative && appMode && (
      <div className="space-y-5 lg:hidden">
        {uniqueMapel.length > 1 && (
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[null, ...uniqueMapel].map((mp) => (
              <PilMapel key={mp ?? "all"} aktif={mapelFilter === mp} onClick={() => setMapelFilter(mp)}>{mp ?? "Semua"}</PilMapel>
            ))}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />)}</div>
        ) : (
          <>
            <AppFeaturedRow jenis="tugas" judul="Tugas Terdekat" items={semuaApp.slice(0, 5)} icon={ClipboardList} meta={metaApp} onOpen={setDetailItem}
              gaya={(t) => gayaTugas(t.tipe)} kelas={(t) => t.kelasList.length} />
            <section>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-extrabold text-slate-900 dark:text-white">Semua Tugas</h2>
                {canCreate && (
                  <button type="button" onClick={onAddTugas}
                    className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white active:scale-95"
                    style={{ background: "#D7263D" }}>
                    <Plus size={14} /> Tambah
                  </button>
                )}
              </div>
              {semuaApp.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                  {search.trim() || mapelFilter ? "Tidak ada hasil" : "Belum ada tugas"}
                </p>
              ) : (
                <ul className="space-y-3">
                  {semuaApp.map((t, i) => (
                    <li key={t.id}>
                      <AppListItem jenis="tugas" i={i} icon={ClipboardList} judul={t.judul} mapel={t.mapel} tanggal={formatTgl(t.deadline)}
                        gaya={gayaTugas(t.tipe)} kelas={t.kelasList.length} pengajar={namaOrang(t.createdBy.nama)}
                        meta={metaApp(t)} badge={submisiList.filter((s) => s.tugasId === t.id).length} onOpen={() => setDetailItem(t)} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    )}

    {mobileNative && !appMode && (
      <div className="relative isolate space-y-3 lg:hidden">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-1 dark:border-slate-700">
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => setTab("active")}
              className={`-mb-px flex items-center gap-1.5 border-b-2 pb-2.5 text-sm font-bold transition-colors ${tab === "active" ? "text-[#D7263D] dark:text-[#F07A8A]" : "text-[#94a3b8]"}`}
              style={{ borderColor: tab === "active" ? "#D7263D" : "transparent" }}>
              Aktif
              <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${tab === "active" ? "text-[#D7263D] dark:text-[#F07A8A]" : "text-[#94a3b8]"}`}
                style={{ background: tab === "active" ? "#D7263D18" : "#E2E8F0" }}>
                {active.length}
              </span>
            </button>
            <button type="button" onClick={() => setTab("completed")}
              className={`-mb-px flex items-center gap-1.5 border-b-2 pb-2.5 text-sm font-bold transition-colors ${tab === "completed" ? "text-[#5D900F] dark:text-[#F5A3AE]" : "text-[#94a3b8]"}`}
              style={{ borderColor: tab === "completed" ? "#D97706" : "transparent" }}>
              Selesai
              <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${tab === "completed" ? "text-[#5D900F] dark:text-[#F5A3AE]" : "text-[#94a3b8]"}`}
                style={{ background: tab === "completed" ? "#D9770618" : "#E2E8F0" }}>
                {completed.length}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {uniqueMapel.length > 1 && (
              <button type="button" onClick={() => setShowFilterSheet(true)}
                className={`relative -mb-px mb-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${mapelFilter ? "text-[#D7263D] dark:text-[#F07A8A]" : "text-[#94a3b8]"}`}
                style={{ background: mapelFilter ? "#D7263D18" : "#FFFFFF" }}>
                <SlidersHorizontal size={14} />
                {mapelFilter && <span className="absolute right-0 top-0 h-2 w-2 rounded-xl border-2 border-white" style={{ background: "#D7263D" }} />}
              </button>
            )}
            {canCreate && (
              <button type="button" onClick={onAddTugas}
                className="mb-1.5 flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white shadow-sm"
                style={{ background: "#D97706", color: "#FFFFFF" }}>
                <Plus size={13} /> Tambah
              </button>
            )}
          </div>
        </div>

        {loading && (
          <div className="rounded-3xl bg-white py-14 text-center shadow-[0_2px_8px_rgba(0,0,0,0.05)] dark:bg-[#1E293B]">
            <p className="text-sm text-slate-400">Memuat data...</p>
          </div>
        )}
        {!loading && shown.length === 0 && (
          <div className="flex flex-col items-center rounded-3xl bg-white px-6 py-14 text-center shadow-[0_2px_8px_rgba(0,0,0,0.05)] dark:bg-[#1E293B]">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl" style={{ backgroundColor: "#F1F5F9" }}>
              <ClipboardList size={24} className="text-[#5D900F] dark:text-[#F5A3AE]" />
            </div>
            <p className="mt-4 text-sm text-slate-400">{search.trim() ? `Tidak ada tugas dengan nama "${search.trim()}"` : tab === "active" ? "Tidak ada tugas aktif" : "Tidak ada tugas selesai"}</p>
          </div>
        )}
        {!loading && shown.length > 0 && (
          <div className="space-y-2.5">
            {chunked.map((group, gi) => (
              <motion.div key={gi}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: gi * 0.05 }}
                className="divide-y divide-slate-100 overflow-hidden rounded-[22px] bg-white shadow-[0_4px_14px_-4px_rgba(0,0,0,0.10)] dark:divide-slate-700/50 dark:bg-[#1E293B]">
                {group.map((t, ti) => {
                  const cnt = submisiList.filter((s) => s.tugasId === t.id).length;
                  return (
                    <button key={t.id} type="button" onClick={() => setDetailItem(t)}
                      className="flex w-full items-center gap-3 p-4 text-left">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={iconSoft(iconColor(gi * 4 + ti))}>
                        {(() => { const Icon = TIPE_BADGE[t.tipe]?.icon ?? ClipboardList; return <Icon size={18} />; })()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-slate-800 dark:text-white">{t.judul}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                            <GraduationCap size={9} /> {t.mapel}
                          </span>
                          <span className="flex items-center gap-1 text-[9.5px] font-medium text-slate-500 dark:text-slate-400">
                            <CalendarClock size={9} />{formatTgl(t.deadline)}
                          </span>
                        </div>
                      </div>
                      {cnt > 0 && (
                        <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-xl px-1.5 text-[10px] font-bold text-white" style={{ backgroundColor: "#D7263D" }}>
                          {cnt}
                        </span>
                      )}
                      <ChevronRight size={15} className="shrink-0 text-slate-300 dark:text-slate-600" />
                    </button>
                  );
                })}
              </motion.div>
            ))}
          </div>
        )}
      </div>
    )}

    <AnimatePresence>
      {detailItem && !appMode && (() => {
        const cnt = submisiList.filter((s) => s.tugasId === detailItem.id).length;
        return (
          <MobileDetailModal onClose={() => setDetailItem(null)} accent="#D7263D">
            <div className="relative px-6 pb-6 pt-10 text-center">
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
              <div className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-white/8" />
              <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-white/25 shadow-lg">
                {(() => { const Icon = TIPE_BADGE[detailItem.tipe]?.icon ?? ClipboardList; return <Icon size={24} className="text-white" />; })()}
              </div>
              <h2 className="relative mt-3 text-lg font-extrabold text-white">{detailItem.judul}</h2>
            </div>

            <div className="relative mx-auto max-w-md space-y-2 px-6 text-left">
              <div className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                <span className="text-xs font-semibold text-white/70">Deadline</span>
                <span className="text-xs font-bold text-white">{formatTgl(detailItem.deadline)}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                <span className="text-xs font-semibold text-white/70">Terkumpul</span>
                <span className="text-xs font-bold text-white">{cnt} siswa</span>
              </div>
              {detailItem.kelasList.length > 0 && (
                <div className="rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                  <span className="mb-1.5 block text-xs font-semibold text-white/70">Kelas Target</span>
                  <div className="flex flex-wrap gap-1">
                    {detailItem.kelasList.map((k) => (
                      <span key={k.id} className="rounded-lg bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white">{k.nama}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="relative flex flex-col gap-2 px-6 pb-6 pt-4">
              <button type="button" onClick={() => { setDetailItem(null); onLihatSubmisi(detailItem); }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3.5 text-sm font-extrabold text-[#D7263D] shadow-lg">
                <Send size={16} /> Lihat Submisi{cnt > 0 ? ` (${cnt})` : ""}
              </button>
              {canEdit(detailItem) && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => { onEditTugas(detailItem); setDetailItem(null); }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/15 py-3 text-sm font-bold text-white">
                    <Pencil size={14} /> Edit
                  </button>
                  <button type="button" onClick={() => { onDeleteTugas(detailItem.id); setDetailItem(null); }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/15 py-3 text-sm font-bold text-white">
                    <Trash2 size={14} /> Hapus
                  </button>
                </div>
              )}
            </div>
          </MobileDetailModal>
        );
      })()}
    </AnimatePresence>

    <AnimatePresence>
      {detailItem && appMode && (() => {
        const cnt = submisiList.filter((s) => s.tugasId === detailItem.id).length;
        const Icon = TIPE_BADGE[detailItem.tipe]?.icon ?? ClipboardList;
        return (
          <LayarDetailApp
            jenis="tugas" icon={Icon} judul={detailItem.judul} mapel={detailItem.mapel}
            status={isTugasActive(detailItem) ? { icon: Clock, text: relDeadline(detailItem.deadline) } : { icon: Clock, text: "Berakhir" }}
            onBack={() => setDetailItem(null)}
            info={[
              { icon: Tag, label: "Jenis Tugas", value: tipeLabel(detailItem.tipe) },
              { icon: CalendarClock, label: "Batas Waktu", value: formatTgl(detailItem.deadline) },
              { icon: Inbox, label: "Terkumpul", value: `${cnt} siswa` },
              { icon: UserRound, label: "Pengajar", value: namaOrang(detailItem.createdBy.nama) },
            ]}
            deskripsi={detailItem.deskripsi}
            kelas={detailItem.kelasList.map((k) => k.nama)}
            lampiran={detailItem.fileUrl ? { nama: detailItem.fileName ?? "Lampiran tugas", href: detailItem.fileUrl } : null}
            utama={{ label: `Lihat Pengumpulan${cnt > 0 ? ` (${cnt})` : ""}`, icon: Send, onClick: () => { const t = detailItem; setDetailItem(null); onLihatSubmisi(t); } }}
            lainnya={canEdit(detailItem) ? [
              { label: "Edit", icon: Pencil, onClick: () => { onEditTugas(detailItem); setDetailItem(null); } },
              { label: "Hapus", icon: Trash2, danger: true, onClick: () => { onDeleteTugas(detailItem.id); setDetailItem(null); } },
            ] : []}
          />
        );
      })()}
    </AnimatePresence>

    <AnimatePresence>
      {showFilterSheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center lg:hidden">
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowFilterSheet(false)}
          />
          <motion.div
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="relative z-10 w-full overflow-hidden rounded-t-3xl bg-white dark:bg-[#1E293B]"
            style={{ maxHeight: "80vh" }}
          >
            <div className="flex items-center justify-between px-5 pt-5">
              <h3 className="text-base font-extrabold text-slate-800 dark:text-white">Filter Mata Pelajaran</h3>
              <button type="button" onClick={() => setShowFilterSheet(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                <X size={15} />
              </button>
            </div>
            <div className="max-h-[60vh] space-y-1.5 overflow-y-auto px-5 py-5">
              <button type="button" onClick={() => { setMapelFilter(null); setShowFilterSheet(false); }}
                className={`flex w-full items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3 text-left text-sm font-bold transition-colors ${mapelFilter === null ? "text-[#D7263D] dark:text-[#F07A8A]" : "text-[#334155] dark:text-slate-300"}`}
                style={{ borderColor: mapelFilter === null ? "#D7263D" : "#FFFFFF", background: mapelFilter === null ? "#D7263D18" : "transparent" }}>
                Semua Mapel
                {mapelFilter === null && <CheckCircle size={16} className="text-[#D7263D] dark:text-[#F07A8A]" />}
              </button>
              {uniqueMapel.map((mp) => (
                <button key={mp} type="button" onClick={() => { setMapelFilter(mp); setShowFilterSheet(false); }}
                  className={`flex w-full items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3 text-left text-sm font-bold transition-colors ${mapelFilter === mp ? "text-[#D7263D] dark:text-[#F07A8A]" : "text-[#334155] dark:text-slate-300"}`}
                  style={{ borderColor: mapelFilter === mp ? "#D7263D" : "#FFFFFF", background: mapelFilter === mp ? "#D7263D18" : "transparent" }}>
                  {mp}
                  {mapelFilter === mp && <CheckCircle size={16} className="text-[#D7263D] dark:text-[#F07A8A]" />}
                </button>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
    </div>
  );
}
