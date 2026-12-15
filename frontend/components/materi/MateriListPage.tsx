"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen, Plus, Search, FileText, Download, Pencil, Trash2, Eye,
  AlertCircle, GraduationCap, CalendarDays, ChevronRight,
  Clock, Paperclip, Tag, Users, UserRound, Settings2,
} from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { MobileDetailModal } from "@/components/shared/MobileDetailModal";
import { MateriFormModal, type MateriItem } from "./MateriFormModal";
import { LayarDetailApp } from "./LayarDetailApp";
import { useIsAppMode } from "@/lib/pwaInstall";
import { TabelPaginasi } from "@/components/shared/TabelPaginasi";
import { paginate } from "@/components/shared/PageSizeToggle";
import { namaOrang } from "@/lib/nama";
import { MateriViewerPage } from "./MateriViewerPage";
import { AppFeaturedRow, AppListItem, PilMapel } from "./AppMateriTugasUI";
import { inisial, warnaInisial } from "@/lib/inisial";
import { jenisMateri } from "./warnaJenis";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
}

function chunkOf4<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += 4) out.push(items.slice(i, i + 4));
  return out;
}

export { jenisMateri };

export function MateriListPage({
  embedded = false, currentUserId, currentUserRole, mapelOptions, canCreate = true,
  mobileNative = false, search: controlledSearch, onSearchChange: controlledOnSearchChange,
}: {
  embedded?: boolean;
  currentUserId?: string;
  currentUserRole?: string;
  mapelOptions?: string[];
  canCreate?: boolean;
  mobileNative?: boolean;
  search?: string;
  onSearchChange?: (v: string) => void;
} = {}) {
  const toast = useToast();
  const appMode = useIsAppMode();
  const router = useRouter();
  const [lihatId, setLihatId] = useState<string | null>(null);
  const bukaMateri = (id: string) => (appMode ? router.push(`${rolePrefix}/materi/${id}`) : setLihatId(id));
  const pathname = usePathname();
  const rolePrefix = pathname?.startsWith("/admin") ? "/admin" : "/guru";
  const canEdit = (m: MateriItem) => !currentUserRole || currentUserRole === "ADMIN" || m.createdBy.id === currentUserId;
  const [list, setList] = useState<MateriItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [internalSearch, setInternalSearch] = useState("");
  const search = controlledSearch ?? internalSearch;
  const setSearch = controlledOnSearchChange ?? setInternalSearch;
  const [mapelFilter, setMapelFilter] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<MateriItem | null>(null);
  const [detailItem, setDetailItem] = useState<MateriItem | null>(null);

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/materi");
      const data = await res.json();
      setList(Array.isArray(data) ? data : []);
    } catch {
      setError("Gagal memuat materi. Pastikan server berjalan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchList(); }, [fetchList]);

  async function handleDelete(m: MateriItem) {
    if (!await toast.confirm("Hapus materi?", `"${m.judul}" akan dihapus permanen.`)) return;
    const res = await fetch(`/api/materi/${m.id}`, { method: "DELETE" });
    if (res.ok) {
      setList((prev) => prev.filter((x) => x.id !== m.id));
      toast.success("Materi dihapus", m.judul);
    } else {
      toast.error("Gagal menghapus materi");
    }
  }

  const uniqueMapel = useMemo(() => Array.from(new Set(list.map((m) => m.mapel))).sort(), [list]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((m) => {
      if (mapelFilter && m.mapel !== mapelFilter) return false;
      if (!q) return true;
      return m.judul.toLowerCase().includes(q) ||
        m.mapel.toLowerCase().includes(q) ||
        m.kelasList.some((k) => k.nama.toLowerCase().includes(q));
    });
  }, [list, search, mapelFilter]);

  const [halaman, setHalaman] = useState(0);
  const [ukuranHalaman, setUkuranHalaman] = useState(10);
  const jumlahHalaman = Number.isFinite(ukuranHalaman) ? Math.max(1, Math.ceil(filtered.length / ukuranHalaman)) : 1;
  const halamanAman = Math.min(halaman, jumlahHalaman - 1);
  const halamanTabel = paginate(filtered, halamanAman, ukuranHalaman);
  const chunked = useMemo(() => chunkOf4(filtered), [filtered]);
  const terbaru = useMemo(() => [...filtered].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)), [filtered]);

  return (
    <div className="min-w-0 space-y-5">
      <div className="hidden space-y-5 lg:block">
      <div className="flex flex-col bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
        <div className="px-5 pt-5 pb-0" style={{ background: "#F1F5F9" }}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="icon-tile w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "#FDECEE" }}>
                <BookOpen size={14} className="text-white" />
              </div>
              <p className="text-base font-bold text-slate-800 dark:text-slate-100">Daftar Materi</p>
              <span className="ml-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#D7263D]">{filtered.length} materi</span>
            </div>
            {canCreate && (
              <button onClick={() => { setEditItem(null); setModalOpen(true); }}
                className="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl text-white shadow-sm"
                style={{ background: "#D7263D" }}>
                <Plus size={13} /> Tambah Materi
              </button>
            )}
          </div>
          <div className="relative mb-4">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 dark:text-slate-500" />
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul materi, mapel, atau kelas..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-700 outline-none focus:border-[#F07A8A] focus:ring-2 focus:ring-[#FDECEE] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:focus:ring-[#000000]/30" />
          </div>
        </div>

        <AnimatePresence>
          {!canCreate && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="mx-5 mb-4 flex items-center gap-2 rounded-xl border border-[#FFFFFF] bg-[#FFFFFF] px-4 py-3 text-sm text-[#000000] dark:border-[#000000]/40 dark:bg-slate-700 dark:text-[#F5A3AE]">
              <AlertCircle size={14} className="shrink-0" />
              Anda belum terdaftar sebagai pengampu mata pelajaran apa pun, jadi belum bisa menambahkan materi. Hubungi admin bila ini keliru.
            </motion.div>
          )}
          {error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="mx-5 mb-4 flex items-center gap-2 rounded-xl border border-[#F6FEE8] bg-[#F6FEE8] px-4 py-3 text-sm text-[#5D900F] dark:border-[#48700B]/40 dark:bg-slate-700 dark:text-[#F5A3AE]">
              <AlertCircle size={14} className="shrink-0" />{error}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="max-h-[560px] overflow-auto">
          {loading && <div className="px-5 py-10 text-center text-sm text-slate-400">Memuat data...</div>}
          {!loading && filtered.length === 0 && (
            <div className="px-5 py-14 text-center">
              <BookOpen size={32} className="mx-auto mb-3 text-slate-200" />
              <p className="text-sm text-slate-400 mb-4">{search.trim() ? `Tidak ada materi dengan kata kunci "${search.trim()}"` : "Belum ada materi"}</p>
              {!search.trim() && canCreate && (
                <motion.button
                  onClick={() => { setEditItem(null); setModalOpen(true); }}
                  whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                  className="mx-auto flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold text-white"
                  style={{ background: "#D7263D" }}>
                  <Plus size={14} /> Tambah Materi Pertama
                </motion.button>
              )}
            </div>
          )}
          {!loading && filtered.length > 0 && (
            <table className="w-full table-fixed text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur dark:bg-slate-700/95">
                <tr>
                  <th className="whitespace-nowrap pl-5 pr-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5"><FileText size={13} className="shrink-0 text-[#F0566A]" />Materi</span></th>
                  <th className="hidden w-[100px] 2xl:table-cell whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5"><Tag size={13} className="shrink-0 text-[#F0566A]" />Jenis</span></th>
                  <th className="hidden xl:table-cell whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5"><GraduationCap size={13} className="shrink-0 text-[#F0566A]" />Mata Pelajaran</span></th>
                  <th className="w-[124px] whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5"><Users size={13} className="shrink-0 text-[#F0566A]" />Kelas</span></th>
                  <th className="hidden 2xl:table-cell whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5"><UserRound size={13} className="shrink-0 text-[#F0566A]" />Pengajar</span></th>
                  <th className="hidden w-[140px] xl:table-cell whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5"><CalendarDays size={13} className="shrink-0 text-[#F0566A]" />Tanggal</span></th>
                  <th className="w-[192px] whitespace-nowrap px-5 text-right py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span className="flex items-center gap-1.5 justify-end"><Settings2 size={13} className="shrink-0 text-[#F0566A]" />Aksi</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {halamanTabel.pageItems.map((m) => {
                  const jenis = jenisMateri(m.fileName ?? m.fileUrl);
                  const pembuat = namaOrang(m.createdBy.nama);
                  return (
                    <tr key={m.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/40">
                      <td className="overflow-hidden py-3 pl-5 pr-3">
                        <button data-keep-style type="button" onClick={() => bukaMateri(m.id)} className="flex w-full min-w-0 items-center gap-3 text-left">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl" style={{ background: `${jenis.warna}1F`, color: jenis.warna }}>
                            <FileText size={17} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-1 text-sm font-bold text-slate-900 hover:text-[#D7263D] dark:text-white dark:hover:text-[#F5A3AE]">{m.judul}</span>
                            <span className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              <Paperclip size={10} className="shrink-0" />
                              <span className="truncate">{m.fileName ?? (m.fileUrl ? "Berkas terlampir" : "Tanpa berkas")}</span>
                            </span>
                          </span>
                        </button>
                      </td>
                      <td className="hidden 2xl:table-cell overflow-hidden whitespace-nowrap px-3 py-3">
                        <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-bold" style={{ background: `${jenis.warna}1A`, color: jenis.warna }}>
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: jenis.warna }} />{jenis.label}
                        </span>
                      </td>
                      <td className="hidden xl:table-cell overflow-hidden px-3 py-3">
                        <span className="block max-w-[170px] truncate text-[13px] font-medium text-slate-600 dark:text-slate-300" title={m.mapel}>{m.mapel}</span>
                      </td>
                      <td className="overflow-hidden whitespace-nowrap px-3 py-3">
                        <span title={m.kelasList.map((k) => k.nama).join(", ") || "Semua kelas"}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B82F6]/50 bg-[#3B82F6]/10 py-1 pl-1 pr-2.5 text-[11px] font-bold text-[#2563EB] dark:text-[#93C5FD]">
                          {m.kelasList.length > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-[#3B82F6] px-1 text-[10px] font-extrabold text-white">{m.kelasList.length}</span>}
                          <span className={m.kelasList.length ? "" : "pl-1.5"}>{m.kelasList.length ? "Kelas" : "Semua kelas"}</span>
                        </span>
                      </td>
                      <td className="hidden 2xl:table-cell overflow-hidden px-3 py-3">
                        <span className="flex max-w-[180px] items-center gap-2">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold text-white" style={{ background: warnaInisial(pembuat) }}>{inisial(pembuat)}</span>
                          <span className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200" title={pembuat}>{pembuat}</span>
                        </span>
                      </td>
                      <td className="hidden xl:table-cell overflow-hidden whitespace-nowrap px-3 py-3">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#22A06B]/50 bg-[#22A06B]/10 px-2.5 py-1 text-[11px] font-bold text-[#15803D] dark:text-[#86EFAC]">
                          <CalendarDays size={11} /> {formatDate(m.createdAt)}
                        </span>
                      </td>
                      <td className="overflow-hidden whitespace-nowrap px-5 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button data-keep-style onClick={() => bukaMateri(m.id)} title="Lihat materi" aria-label="Lihat materi"
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D7263D]/10 text-[#D7263D] transition-colors hover:bg-[#D7263D] hover:text-white dark:bg-[#D7263D]/30 dark:text-[#F5A3AE]">
                            <Eye size={14} />
                          </button>
                          {m.fileUrl && (
                            <a data-keep-style href={m.fileUrl} target="_blank" rel="noopener noreferrer" title="Unduh file" aria-label="Unduh file"
                              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0EA5E9]/10 text-[#0284C7] transition-colors hover:bg-[#0EA5E9] hover:text-white dark:bg-[#0EA5E9]/20 dark:text-[#7DD3FC]">
                              <Download size={14} />
                            </a>
                          )}
                          {canEdit(m) && (
                            <>
                              <button data-keep-style onClick={() => { setEditItem(m); setModalOpen(true); }} title="Edit" aria-label="Edit"
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D97706]/10 text-[#D97706] transition-colors hover:bg-[#D97706] hover:text-white dark:bg-[#D97706]/20 dark:text-[#FDBA74]">
                                <Pencil size={14} />
                              </button>
                              <button data-keep-style onClick={() => handleDelete(m)} title="Hapus" aria-label="Hapus"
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
        <TabelPaginasi total={filtered.length} start={halamanTabel.start} end={halamanTabel.end} page={halamanAman} pageCount={halamanTabel.pageCount}
          onPage={setHalaman} pageSize={ukuranHalaman} onPageSize={setUkuranHalaman} />
      </div>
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

          {!canCreate && (
            <p className="rounded-2xl px-4 py-3 text-sm font-semibold" style={{ background: "#FDECEE", color: "#D7263D" }}>
              Anda belum terdaftar sebagai pengampu mata pelajaran apa pun, jadi belum bisa menambahkan materi.
            </p>
          )}
          {error && <p className="rounded-2xl px-4 py-3 text-sm font-semibold" style={{ background: "#FDECEE", color: "#D7263D" }}>{error}</p>}

          {loading ? (
            <div className="space-y-4">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />)}</div>
          ) : (
            <>
              <AppFeaturedRow judul="Materi Terbaru" items={terbaru.slice(0, 5)} icon={BookOpen}
                meta={(m) => ({ icon: Clock, text: formatDate(m.createdAt) })} onOpen={setDetailItem}
                gaya={(m) => jenisMateri(m.fileName ?? m.fileUrl)} kelas={(m) => m.kelasList.length} />
              <section>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-[15px] font-extrabold text-slate-900 dark:text-white">Semua Materi</h2>
                  {canCreate && (
                    <button type="button" onClick={() => { setEditItem(null); setModalOpen(true); }}
                      className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white active:scale-95"
                      style={{ background: "#D7263D" }}>
                      <Plus size={14} /> Tambah
                    </button>
                  )}
                </div>
                {terbaru.length === 0 ? (
                  <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    {search.trim() || mapelFilter ? "Tidak ada hasil" : "Belum ada materi"}
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {terbaru.map((m, i) => (
                      <li key={m.id}>
                        <AppListItem i={i} icon={BookOpen} judul={m.judul} mapel={m.mapel} tanggal={formatDate(m.createdAt)}
                          gaya={jenisMateri(m.fileName ?? m.fileUrl)} kelas={m.kelasList.length} pengajar={namaOrang(m.createdBy.nama)}
                          meta={{ icon: Clock, text: formatDate(m.createdAt) }} onOpen={() => setDetailItem(m)} />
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
        <div className="relative isolate -mx-4 space-y-3 px-4 lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-400 dark:text-slate-500">{filtered.length} materi</span>
            {canCreate && (
              <button type="button" onClick={() => { setEditItem(null); setModalOpen(true); }}
                className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white shadow-sm"
                style={{ background: "#D7263D" }}>
                <Plus size={13} /> Tambah
              </button>
            )}
          </div>

          {uniqueMapel.length > 1 && (
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button type="button" onClick={() => setMapelFilter(null)}
                className="shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold shadow-[0_2px_6px_rgba(0,0,0,0.05)] transition-colors"
                style={mapelFilter === null ? { background: "#D7263D", color: "#fff" } : { background: "#fff", color: "#64748b" }}>
                Semua
              </button>
              {uniqueMapel.map((mp) => (
                <button key={mp} type="button" onClick={() => setMapelFilter(mp)}
                  className="shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold shadow-[0_2px_6px_rgba(0,0,0,0.05)] transition-colors"
                  style={mapelFilter === mp ? { background: "#D7263D", color: "#fff" } : { background: "#fff", color: "#64748b" }}>
                  {mp}
                </button>
              ))}
            </div>
          )}

          <AnimatePresence>
            {!canCreate && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="flex items-center gap-2 rounded-2xl border border-[#FFFFFF] bg-[#FFFFFF] px-4 py-3 text-sm text-[#000000] dark:border-[#000000]/40 dark:bg-slate-700 dark:text-[#F5A3AE]">
                <AlertCircle size={14} className="shrink-0" />
                Anda belum terdaftar sebagai pengampu mata pelajaran apa pun, jadi belum bisa menambahkan materi.
              </motion.div>
            )}
            {error && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="flex items-center gap-2 rounded-2xl border border-[#F6FEE8] bg-[#F6FEE8] px-4 py-3 text-sm text-[#5D900F] dark:border-[#48700B]/40 dark:bg-slate-700 dark:text-[#F5A3AE]">
                <AlertCircle size={14} className="shrink-0" />{error}
              </motion.div>
            )}
          </AnimatePresence>

          {loading && (
            <div className="rounded-3xl bg-white py-14 text-center shadow-[0_2px_8px_rgba(0,0,0,0.05)] dark:bg-[#1E293B]">
              <p className="text-sm text-slate-400">Memuat data...</p>
            </div>
          )}
          {!loading && filtered.length === 0 && (
            <div className="flex flex-col items-center rounded-3xl bg-white px-6 py-14 text-center shadow-[0_2px_8px_rgba(0,0,0,0.05)] dark:bg-[#1E293B]">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl" style={{ backgroundColor: "#F1F5F9" }}>
                <BookOpen size={24} style={{ color: "#D7263D" }} />
              </div>
              <p className="mt-4 text-sm text-slate-400">{search.trim() ? `Tidak ada materi dengan kata kunci "${search.trim()}"` : "Belum ada materi"}</p>
              {!search.trim() && canCreate && (
                <motion.button onClick={() => { setEditItem(null); setModalOpen(true); }}
                  whileTap={{ scale: 0.97 }}
                  className="mt-4 flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold text-white"
                  style={{ background: "#D7263D" }}>
                  <Plus size={14} /> Tambah Materi Pertama
                </motion.button>
              )}
            </div>
          )}
          {!loading && filtered.length > 0 && (
            <div className="space-y-2.5">
              {chunked.map((group, gi) => (
                <motion.div key={gi}
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: gi * 0.05 }}
                  className="divide-y divide-slate-100 overflow-hidden rounded-[22px] bg-white shadow-[0_4px_14px_-4px_rgba(0,0,0,0.10)] dark:divide-slate-700/50 dark:bg-[#1E293B]">
                  {group.map((m) => (
                    <button key={m.id} type="button" onClick={() => setDetailItem(m)}
                      className="flex w-full items-center gap-3 p-4 text-left">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ backgroundColor: "#F1F5F9" }}>
                        <FileText size={18} style={{ color: "#D7263D" }} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-slate-800 dark:text-white">{m.judul}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                            <GraduationCap size={9} /> {m.mapel}
                          </span>
                          <span className="flex items-center gap-1 text-[9.5px] font-medium text-slate-500 dark:text-slate-400">
                            <CalendarDays size={9} />{formatDate(m.createdAt)}
                          </span>
                        </div>
                      </div>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: "#F1F5F9", color: "#D7263D" }}>
                        <ChevronRight size={15} />
                      </span>
                    </button>
                  ))}
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}

      <AnimatePresence>
        {detailItem && !appMode && (
          <MobileDetailModal onClose={() => setDetailItem(null)} accent="#D7263D">
            <div className="relative px-6 pb-6 pt-10 text-center">
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
              <div className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-white/8" />
              <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-white/25 shadow-lg">
                <FileText size={24} className="text-white" />
              </div>
              <h2 className="relative mt-3 text-lg font-extrabold text-white">{detailItem.judul}</h2>
            </div>

            <div className="relative mx-auto max-w-md space-y-2 px-6 text-left">
              <div className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                <span className="text-xs font-semibold text-white/70">Tanggal Dibuat</span>
                <span className="text-xs font-bold text-white">{formatDate(detailItem.createdAt)}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                <span className="text-xs font-semibold text-white/70">Dibuat Oleh</span>
                <span className="text-xs font-bold text-white">{namaOrang(detailItem.createdBy.nama)}</span>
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
              <button type="button" onClick={() => { setDetailItem(null); bukaMateri(detailItem.id); }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3.5 text-sm font-extrabold text-[#D7263D] shadow-lg">
                <Eye size={16} /> Lihat Materi
              </button>
              {detailItem.fileUrl && (
                <a href={detailItem.fileUrl} target="_blank" rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/15 py-3 text-sm font-bold text-white">
                  <Download size={15} /> Unduh File
                </a>
              )}
              {canEdit(detailItem) && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setEditItem(detailItem); setModalOpen(true); setDetailItem(null); }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/15 py-3 text-sm font-bold text-white">
                    <Pencil size={14} /> Edit
                  </button>
                  <button type="button" onClick={() => { handleDelete(detailItem); setDetailItem(null); }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/15 py-3 text-sm font-bold text-white">
                    <Trash2 size={14} /> Hapus
                  </button>
                </div>
              )}
            </div>
          </MobileDetailModal>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {detailItem && appMode && (
          <LayarDetailApp
            jenis="materi" icon={BookOpen} judul={detailItem.judul} mapel={detailItem.mapel}
            onBack={() => setDetailItem(null)}
            info={[
              { icon: Tag, label: "Mata Pelajaran", value: detailItem.mapel },
              { icon: CalendarDays, label: "Dibuat", value: formatDate(detailItem.createdAt) },
              { icon: UserRound, label: "Pengajar", value: namaOrang(detailItem.createdBy.nama) },
              { icon: Users, label: "Kelas", value: detailItem.kelasList.length ? `${detailItem.kelasList.length} kelas` : "-" },
            ]}
            deskripsi={detailItem.deskripsi}
            kelas={detailItem.kelasList.map((k) => k.nama)}
            lampiran={detailItem.fileUrl ? { nama: detailItem.fileName ?? "Berkas materi", href: detailItem.fileUrl } : null}
            utama={{ label: "Lihat Materi", icon: Eye, onClick: () => { const id = detailItem.id; setDetailItem(null); bukaMateri(id); } }}
            lainnya={canEdit(detailItem) ? [
              { label: "Edit", icon: Pencil, onClick: () => { setEditItem(detailItem); setModalOpen(true); setDetailItem(null); } },
              { label: "Hapus", icon: Trash2, danger: true, onClick: () => { handleDelete(detailItem); setDetailItem(null); } },
            ] : []}
          />
        )}
      </AnimatePresence>

      <MateriFormModal
        open={modalOpen}
        materi={editItem}
        mapelOptions={mapelOptions}
        onClose={() => setModalOpen(false)}
        onSaved={(saved) => {
          setList((prev) => {
            const exists = prev.some((x) => x.id === saved.id);
            return exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...prev];
          });
        }}
      />
      {lihatId && <MateriViewerPage materiId={lihatId} onClose={() => setLihatId(null)} />}
    </div>
  );
}
