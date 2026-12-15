"use client";

import { TabelPaginasi, usePaginasi } from "@/components/shared/TabelPaginasi";
import { JudulKolom } from "@/components/shared/JudulKolom";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen, Search, FileText, AlertCircle, GraduationCap, CalendarDays, ChevronRight, Paperclip,
} from "lucide-react";
import { MobileDetailModal } from "@/components/shared/MobileDetailModal";
import type { MateriItem } from "./MateriFormModal";
import { namaOrang } from "@/lib/nama";
import { useIsAppMode } from "@/lib/pwaInstall";
import { jenisMateri } from "./MateriListPage";
import { MateriViewerPage } from "./MateriViewerPage";
import { inisial, warnaInisial } from "@/lib/inisial";

function chunkOf4<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += 4) out.push(items.slice(i, i + 4));
  return out;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
}

const ROW_PALETTES = [
  { bar: "#D7263D", gradient: "#D7263D", tint: "#FDECEE" },
  { bar: "#D7263D", gradient: "#D7263D", tint: "#FDECEE" },
  { bar: "#D7263D", gradient: "#D7263D", tint: "#FDECEE" },
  { bar: "#D7263D", gradient: "#D7263D", tint: "#FDECEE" },
];
function rowPalette(i: number) { return ROW_PALETTES[i % ROW_PALETTES.length]; }

export function MateriSiswaPage({ embedded = false, search, onSearchChange }: { embedded?: boolean; search: string; onSearchChange: (v: string) => void }) {
  const router = useRouter();
  const appModeLihat = useIsAppMode();
  const [lihatId, setLihatId] = useState<string | null>(null);
  const bukaMateri = (id: string) => (appModeLihat ? router.push(`/siswa/materi/${id}`) : setLihatId(id));
  const [list, setList] = useState<MateriItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mapelFilter, setMapelFilter] = useState<string | null>(null);
  const [detailItem, setDetailItem] = useState<MateriItem | null>(null);

  useEffect(() => {
    (async () => {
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
    })();
  }, []);

  const uniqueMapel = useMemo(() => Array.from(new Set(list.map((m) => m.mapel))).sort(), [list]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((m) => {
      if (mapelFilter && m.mapel !== mapelFilter) return false;
      if (!q) return true;
      return m.judul.toLowerCase().includes(q) ||
        m.mapel.toLowerCase().includes(q) ||
        (m.deskripsi ?? "").toLowerCase().includes(q);
    });
  }, [list, search, mapelFilter]);

  const chunked = useMemo(() => chunkOf4(filtered), [filtered]);

  const paginasi = usePaginasi(filtered);
  return (
    <div className="min-w-0 space-y-5">
      <div className="hidden space-y-5 lg:block">
      <div className="flex flex-col bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
        <div className="px-5 pt-5 pb-0" style={{ background: "#F1F5F9" }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="icon-tile w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "#FDECEE" }}>
              <BookOpen size={14} className="text-white" />
            </div>
            <p className="text-base font-bold text-slate-800 dark:text-slate-100">Daftar Materi</p>
            <span className="ml-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#D7263D]">{filtered.length} materi</span>
          </div>
          <div className="relative mb-4">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 dark:text-slate-500" />
            <input value={search} onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari judul materi, mapel, atau deskripsi..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-700 outline-none focus:border-[#F07A8A] focus:ring-2 focus:ring-[#FDECEE] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:focus:ring-[#000000]/30" />
          </div>
        </div>

        <AnimatePresence>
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
              <p className="text-sm text-slate-400">{search.trim() ? `Tidak ada materi dengan kata kunci "${search.trim()}"` : "Belum ada materi dari gurumu"}</p>
            </div>
          )}
          {!loading && filtered.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-slate-700/40 sm:hidden">
              {filtered.map((m, idx) => {
                const rp = rowPalette(idx);
                return (
                  <div key={m.id} className="flex items-center gap-2.5 px-4 py-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm" style={{ background: rp.gradient }}>
                      <FileText size={14} style={{ color: rp.gradient === "#D97706" ? "#0F172A" : "#FFFFFF" }} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{m.judul}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                          <GraduationCap size={9} /> {m.mapel}
                        </span>
                        <span className="flex items-center gap-1 text-[9px] text-slate-400 dark:text-slate-500">
                          <CalendarDays size={9} />{formatDate(m.createdAt)}
                        </span>
                      </div>
                    </div>
                    {m.fileUrl ? (
                      <button onClick={() => bukaMateri(m.id)} title="Buka Modul"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white shadow-sm"
                        style={{ background: "#D7263D" }}>
                        <BookOpen size={14} />
                      </button>
                    ) : (
                      <span className="shrink-0 text-xs text-slate-300 dark:text-slate-600">—</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {!loading && filtered.length > 0 && (
            <>
            <table className="hidden w-full table-fixed text-left text-sm sm:table">
              <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur dark:bg-slate-700/95">
                <tr>
                  <th className="whitespace-nowrap py-3 pl-5 pr-3 text-[11px] font-bold text-slate-500 dark:text-slate-400"><JudulKolom>Materi</JudulKolom></th>
                  <th className="hidden w-[100px] whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 2xl:table-cell"><JudulKolom>Jenis</JudulKolom></th>
                  <th className="hidden whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 xl:table-cell"><JudulKolom>Mata Pelajaran</JudulKolom></th>
                  <th className="hidden whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 lg:table-cell"><JudulKolom>Pengajar</JudulKolom></th>
                  <th className="hidden w-[140px] whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 xl:table-cell"><JudulKolom>Tanggal</JudulKolom></th>
                  <th className="w-[150px] whitespace-nowrap px-5 py-3 text-right text-[11px] font-bold text-slate-500 dark:text-slate-400"><JudulKolom kanan>Aksi</JudulKolom></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {paginasi.items.map((m) => {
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
                      <td className="hidden overflow-hidden whitespace-nowrap px-3 py-3 2xl:table-cell">
                        <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-bold" style={{ background: `${jenis.warna}1A`, color: jenis.warna }}>
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: jenis.warna }} />{jenis.label}
                        </span>
                      </td>
                      <td className="hidden overflow-hidden px-3 py-3 xl:table-cell">
                        <span className="block truncate text-[13px] font-medium text-slate-600 dark:text-slate-300" title={m.mapel}>{m.mapel}</span>
                      </td>
                      <td className="hidden overflow-hidden px-3 py-3 lg:table-cell">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold text-white" style={{ background: warnaInisial(pembuat) }}>{inisial(pembuat)}</span>
                          <span className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200" title={pembuat}>{pembuat}</span>
                        </span>
                      </td>
                      <td className="hidden overflow-hidden whitespace-nowrap px-3 py-3 xl:table-cell">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#22A06B]/50 bg-[#22A06B]/10 px-2.5 py-1 text-[11px] font-bold text-[#15803D] dark:text-[#86EFAC]">
                          <CalendarDays size={11} /> {formatDate(m.createdAt)}
                        </span>
                      </td>
                      <td className="overflow-hidden whitespace-nowrap px-5 py-3">
                        <div className="flex items-center justify-end">
                          <button data-keep-style onClick={() => bukaMateri(m.id)}
                            className="flex h-8 items-center gap-1.5 rounded-full bg-[#D7263D]/10 px-3 text-[11px] font-bold text-[#D7263D] transition-colors hover:bg-[#D7263D] hover:text-white dark:bg-[#D7263D]/30 dark:text-[#F5A3AE]">
                            <BookOpen size={12} /> Buka Modul
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <TabelPaginasi className="hidden sm:flex" {...paginasi.props} />
            </>
          )}
        </div>
      </div>
      </div>

      <div className="relative isolate -mx-4 space-y-3 overflow-hidden bg-[#FFFFFF] px-4 py-3 dark:bg-[#1E293B] lg:hidden">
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
            <p className="mt-4 text-sm text-slate-400">{search.trim() ? `Tidak ada materi dengan kata kunci "${search.trim()}"` : "Belum ada materi dari gurumu"}</p>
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

      <AnimatePresence>
        {detailItem && (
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
                <span className="flex items-center gap-2 text-xs font-semibold text-white/70"><CalendarDays size={13} /> Tanggal Dibuat</span>
                <span className="text-xs font-bold text-white">{formatDate(detailItem.createdAt)}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                <span className="text-xs font-semibold text-white/70">Dibuat Oleh</span>
                <span className="text-xs font-bold text-white">{namaOrang(detailItem.createdBy.nama)}</span>
              </div>
              {detailItem.deskripsi && (
                <div className="rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                  <span className="mb-1 block text-xs font-semibold text-white/70">Deskripsi</span>
                  <p className="text-xs leading-relaxed text-white">{detailItem.deskripsi}</p>
                </div>
              )}
            </div>

            <div className="relative px-6 pb-6 pt-4">
              {detailItem.fileUrl ? (
                <button type="button" onClick={() => { setDetailItem(null); bukaMateri(detailItem.id); }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3.5 text-sm font-extrabold text-[#D7263D] shadow-lg">
                  <BookOpen size={16} /> Buka Modul
                </button>
              ) : (
                <p className="text-center text-xs font-semibold text-white/70">Belum ada file modul untuk materi ini</p>
              )}
            </div>
          </MobileDetailModal>
        )}
      </AnimatePresence>
      {lihatId && <MateriViewerPage materiId={lihatId} onClose={() => setLihatId(null)} />}
    </div>
  );
}
