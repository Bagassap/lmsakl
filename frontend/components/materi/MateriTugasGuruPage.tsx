"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { BookOpen, ChevronLeft, ChevronRight, LayoutGrid, Search, Send } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { MateriListPage } from "./MateriListPage";
import { TugasFormModal } from "@/components/tugas/TugasFormModal";
import { TugasListCard } from "@/components/tugas/TugasListCard";
import type { TugasItem, TugasSubmisiItem } from "@/components/tugas/types";
import { AppUnderlineTabs } from "./AppMateriTugasUI";
import { useIsAppMode } from "@/lib/pwaInstall";
import { TugasSubmisiPage } from "@/components/tugas/TugasSubmisiPage";

type Category = "materi" | "tugas";

export function MateriTugasGuruPage() {
  const toast = useToast();
  const router = useRouter();
  const appMode = useIsAppMode();
  const [submisiTugasId, setSubmisiTugasId] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const [tugasList, setTugasList] = useState<TugasItem[]>([]);
  const [submisiList, setSubmisiList] = useState<TugasSubmisiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<Category>(() => (searchParams.get("tab") === "tugas" ? "tugas" : "materi"));
  const [searchMateri, setSearchMateri] = useState("");
  const [searchTugas, setSearchTugas] = useState("");

  const [currentUserId, setCurrentUserId] = useState("");
  const [currentUserRole, setCurrentUserRole] = useState("");
  const [mapelOptions, setMapelOptions] = useState<string[]>([]);
  const [mapelLoaded, setMapelLoaded] = useState(false);

  const [tugasFormOpen, setTugasFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<TugasItem | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [t, s] = await Promise.all([
        fetch("/api/tugas").then((r) => r.json()),
        fetch("/api/tugas/submisi").then((r) => r.json()),
      ]);
      setTugasList(Array.isArray(t) ? t : []);
      setSubmisiList(Array.isArray(s) ? s : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => { if (category === "tugas") loadAll(); }, [category]);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => {
      setCurrentUserId(d?.id ?? "");
      setCurrentUserRole(d?.role ?? "");
    }).catch(() => {});
    fetch("/api/mapel/saya").then((r) => r.json()).then((d) => {
      setMapelOptions(Array.isArray(d) ? d : []);
    }).catch(() => {}).finally(() => setMapelLoaded(true));
  }, []);

  const canCreate = mapelLoaded && mapelOptions.length > 0;

  async function deleteTugas(id: string) {
    if (!await toast.confirm("Hapus tugas ini?", "Semua submisi siswa untuk tugas ini juga akan terhapus.")) return;
    const res = await fetch(`/api/tugas/${id}`, { method: "DELETE" });
    if (res.ok) { toast.success("Tugas dihapus", ""); loadAll(); }
    else toast.error("Gagal menghapus tugas");
  }

  async function simpanNilai(submisiId: string, nilai: number) {
    const res = await fetch(`/api/tugas/submisi/${submisiId}/nilai`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nilai }),
    });
    if (res.ok) {
      toast.success("Nilai disimpan!", `Nilai ${nilai} tersimpan, tugas otomatis ditandai selesai.`);
      loadAll();
    } else {
      toast.error("Gagal menyimpan nilai");
    }
  }


  const perluReview = submisiList.filter((s) => s.status === "TERKIRIM").length;

  return (
    <div className="space-y-6">

      <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-[240px_1fr]">
        <div>
          <div className="hidden rounded-3xl bg-white p-4 shadow-sm dark:bg-slate-800 lg:block">
            <div className="flex items-center gap-2 px-1 pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D7263D]/10 text-[#D7263D] dark:bg-[#D7263D]/30 dark:text-[#F5A3AE]"><LayoutGrid size={14} /></span>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Kategori</p>
            </div>
            <div className="space-y-2">
              {([["materi", "Materi", BookOpen, "#D7263D", 0], ["tugas", "Tugas", Send, "#D97706", perluReview]] as const).map(([key, label, Ikon, warna, badge]) => {
                const aktif = category === key;
                return (
                  <button key={key} type="button" onClick={() => setCategory(key)}
                    className={`group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl p-2.5 text-left transition-all ${aktif ? "shadow-sm" : "hover:bg-slate-50 dark:hover:bg-slate-900/40"}`}
                    style={aktif ? { background: `${warna}14` } : undefined}>
                    {aktif && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full" style={{ background: warna }} />}
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors"
                      style={aktif ? { background: warna, color: "#fff" } : { background: `${warna}1A`, color: warna }}>
                      <Ikon size={17} />
                    </span>
                    <span className={`min-w-0 flex-1 truncate text-sm ${aktif ? "font-extrabold text-slate-900 dark:text-white" : "font-semibold text-slate-600 dark:text-slate-300"}`}>{label}</span>
                    {badge > 0 && <span className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: warna }}>{badge}</span>}
                    <ChevronRight size={15} className={`shrink-0 transition-transform ${aktif ? "translate-x-0" : "-translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100"}`} style={{ color: warna }} />
                  </button>
                );
              })}
            </div>
          </div>

          {appMode ? (
            <div className="space-y-5 lg:hidden">
              <div>
                <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">Belajar &amp; Praktik</p>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Materi &amp; Tugas</h1>
              </div>
              <div className="relative">
                <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  value={category === "materi" ? searchMateri : searchTugas}
                  onChange={(e) => (category === "materi" ? setSearchMateri(e.target.value) : setSearchTugas(e.target.value))}
                  placeholder={category === "materi" ? "Cari materi..." : "Cari tugas..."}
                  className="w-full rounded-xl bg-slate-100 py-3.5 pl-11 pr-4 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-[#D7263D]/30 dark:bg-slate-800 dark:text-slate-200" />
              </div>
              <AppUnderlineTabs
                tabs={[["materi", "Materi"], ["tugas", "Tugas", perluReview]] as const}
                value={category} onChange={setCategory} layoutId="app-materi-guru-tab" />
            </div>
          ) : (
          <div className="relative -mx-4 -mt-4 lg:hidden" style={{ background: "#D7263D" }}>
            <div className="relative flex items-center px-4 pb-3 pt-4">
              <button type="button" onClick={() => router.push("/guru/dashboard")}
                className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
                <ChevronLeft size={18} />
              </button>
              <h1 className="absolute inset-x-0 text-center text-base font-bold text-white">Materi & Tugas</h1>
            </div>
            <div className="rounded-t-[28px] bg-[#FFFFFF] px-4 py-3 dark:bg-[#1E293B]">
            <div className="space-y-3 rounded-3xl bg-white p-3 shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:bg-[#1E293B]">
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 dark:text-slate-500" />
                {category === "materi" ? (
                  <input value={searchMateri} onChange={(e) => setSearchMateri(e.target.value)}
                    placeholder="Cari judul materi, mapel..."
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-700 outline-none focus:border-[#D7263D] focus:ring-2 focus:ring-[#D7263D]/15 dark:border-slate-600 dark:bg-slate-900/40 dark:text-slate-200" />
                ) : (
                  <input value={searchTugas} onChange={(e) => setSearchTugas(e.target.value)}
                    placeholder="Cari nama tugas atau mapel..."
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-700 outline-none focus:border-[#D7263D] focus:ring-2 focus:ring-[#D7263D]/15 dark:border-slate-600 dark:bg-slate-900/40 dark:text-slate-200" />
                )}
              </div>

              <div className="isolate flex gap-1.5 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-700">
                <button type="button" onClick={() => setCategory("materi")}
                  className="relative flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-bold transition-colors"
                  style={{ color: category === "materi" ? "#fff" : "#94a3b8" }}>
                  {category === "materi" && (
                    <motion.span layoutId="materiTugasGuruTabPill" className="absolute inset-0 rounded-xl"
                      style={{ background: "#D7263D" }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5"><BookOpen size={15} /> Materi</span>
                </button>
                <button type="button" onClick={() => setCategory("tugas")}
                  className="relative flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-bold transition-colors"
                  style={{ color: category === "tugas" ? "#0F172A" : "#94a3b8" }}>
                  {category === "tugas" && (
                    <motion.span layoutId="materiTugasGuruTabPill" className="absolute inset-0 rounded-xl"
                      style={{ background: "#D97706" }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5"><Send size={15} /> Tugas</span>
                  {perluReview > 0 && (
                    <span className="absolute -right-1 -top-1 z-10 flex h-4 min-w-4 items-center justify-center rounded-xl bg-[#D7263D] px-1 text-[9px] font-bold text-white">
                      {perluReview}
                    </span>
                  )}
                </button>
              </div>
            </div>
            </div>
          </div>
          )}
        </div>

        {category === "materi" ? (
          <MateriListPage
            embedded
            mobileNative
            currentUserId={currentUserId}
            currentUserRole={currentUserRole}
            mapelOptions={mapelOptions}
            canCreate={canCreate}
            search={searchMateri}
            onSearchChange={setSearchMateri}
          />
        ) : (
          <TugasListCard
            tugasList={tugasList}
            submisiList={submisiList}
            loading={loading}
            mobileNative
            currentUserId={currentUserId}
            currentUserRole={currentUserRole}
            canCreate={canCreate}
            onAddTugas={() => { setEditTarget(null); setTugasFormOpen(true); }}
            onEditTugas={(t) => { setEditTarget(t); setTugasFormOpen(true); }}
            onDeleteTugas={deleteTugas}
            onLihatSubmisi={(t) => (appMode ? router.push(`/guru/tugas/${t.id}`) : setSubmisiTugasId(t.id))}
            search={searchTugas}
            onSearchChange={setSearchTugas}
          />
        )}
      </div>

      <TugasFormModal
        open={tugasFormOpen}
        tugas={editTarget}
        mapelOptions={mapelOptions}
        onClose={() => { setTugasFormOpen(false); setEditTarget(null); }}
        onSaved={() => loadAll()}
      />
      {submisiTugasId && <TugasSubmisiPage tugasId={submisiTugasId} role="GURU" onClose={() => setSubmisiTugasId(null)} />}
    </div>
  );
}
