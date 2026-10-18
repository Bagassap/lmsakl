"use client";

import { useState, useEffect, useCallback, useRef, Fragment } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import dynamic from "next/dynamic";
import {
  CalendarDays, FileText, BookOpen, Loader2,
  ChevronLeft, ChevronRight, X, Search,
  CloudUpload, Upload, Link2,
} from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { todayJakarta } from "@/components/absensi-harian/shared";
import { AppTabs, APP_ACCENT, APP_SOFT } from "@/components/app/AppUI";
import { icon3dStyle, toneAt } from "@/components/shared/Icon3D";
import { useIsAppMode } from "@/lib/pwaInstall";

const SoalPdfViewer = dynamic(() => import("./SoalPdfViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex items-center justify-center py-20">
      <Loader2 size={28} className="animate-spin text-[#5D900F] dark:text-[#A1F919]" />
    </div>
  ),
});

interface Soal { id: string; judul: string; deskripsi?: string; fileUrl: string; fileName: string; }
interface Tahapan { id: string; hariKe: number; judul: string; tanggal: string; jamMulai: string; jamSelesai: string; lokasi: string; penguji?: string; keterangan?: string; soal: Soal[]; }
interface Submisi { id: string; fileUrl: string; fileName: string; status: "TERKIRIM"|"DITERIMA"|"REVISI"; submittedAt: string; soal: { id: string; judul: string }; siswa: { id: string; nama: string; user: { id: string; nama: string } }; }

function formatTgl(s: string) { return new Date(s).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }); }

const ROW_PALETTES = [
  { bg: "#FDECEE", text: "#D7263D", bar: "#D7263D", gradient: "#D7263D" },
  { bg: "#F6FEE8", text: "#000000", bar: "#000000", gradient: "#A1F919" },
];
function rowPalette(i: number) { return ROW_PALETTES[i % ROW_PALETTES.length]; }

function isValidDriveUrl(url: string) {
  return url.startsWith("https://drive.google.com/") || url.startsWith("https://docs.google.com/");
}

function TambahSoalModal({ open, onClose, onUpload, tahapanList }: {
  open: boolean; onClose: () => void; onUpload: (fd: FormData) => Promise<void>; tahapanList: Tahapan[];
}) {
  const [tahapanId, setTahapanId]   = useState("");
  const [judul, setJudul]           = useState("");
  const [keterangan, setKeterangan] = useState("");
  const [mode, setMode]             = useState<"file" | "link">("file");
  const [file, setFile]             = useState<File | null>(null);
  const [driveUrl, setDriveUrl]     = useState("");
  const [saving, setSaving]         = useState(false);
  const fileRef                     = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) { setTahapanId(tahapanList[0]?.id ?? ""); setJudul(""); setKeterangan(""); setMode("file"); setFile(null); setDriveUrl(""); }
  }, [open, tahapanList]);

  const linkValid = driveUrl.trim() !== "" && isValidDriveUrl(driveUrl.trim());
  const canSubmit = mode === "file" ? !!file : linkValid;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !tahapanId) return;
    setSaving(true);
    const fd = new FormData();
    fd.append("tahapanId", tahapanId);
    fd.append("judul", judul);
    fd.append("deskripsi", keterangan);
    if (mode === "file" && file) fd.append("file", file);
    else fd.append("driveUrl", driveUrl.trim());
    await onUpload(fd);
    setSaving(false);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          onClick={onClose}>
          <motion.div initial={{scale:0.95,opacity:0,y:16}} animate={{scale:1,opacity:1,y:0}} exit={{scale:0.95,opacity:0,y:16}}
            className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
            onClick={(e)=>e.stopPropagation()}>

            <div className="relative px-6 py-5 overflow-hidden" style={{background: "#A1F919"}}>
              <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-black/5 pointer-events-none"/>
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-black">Tambah Soal</h2>
                <button onClick={onClose} className="w-7 h-7 rounded-lg bg-black/10 flex items-center justify-center text-black hover:bg-black/20">
                  <X size={14}/>
                </button>
              </div>
            </div>

            <form onSubmit={submit} className="p-6 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-500 mb-1 block">Tahapan UKK</label>
                <select required value={tahapanId} onChange={(e)=>setTahapanId(e.target.value)}
                  className="w-full text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-slate-700 dark:text-slate-200 outline-none">
                  <option value="">Pilih tahapan...</option>
                  {tahapanList.map((t)=><option key={t.id} value={t.id}>{t.judul}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 mb-1 block">Judul</label>
                <input required value={judul} onChange={(e)=>setJudul(e.target.value)}
                  placeholder="Masukkan judul..."
                  className="w-full text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-slate-700 dark:text-slate-200 outline-none focus:border-primary"/>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 mb-1 block">Keterangan</label>
                <textarea value={keterangan} onChange={(e)=>setKeterangan(e.target.value)} rows={3}
                  placeholder="Keterangan tambahan (opsional)..."
                  className="w-full text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-slate-700 dark:text-slate-200 outline-none resize-none focus:border-primary"/>
              </div>

              <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-700/50">
                <button type="button" onClick={()=>setMode("file")}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-colors ${mode==="file" ? "bg-white text-slate-800 shadow-sm dark:bg-slate-800 dark:text-white" : "text-slate-500 dark:text-slate-400"}`}>
                  <Upload size={12}/> Upload File
                </button>
                <button type="button" onClick={()=>setMode("link")}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-colors ${mode==="link" ? "bg-white text-slate-800 shadow-sm dark:bg-slate-800 dark:text-white" : "text-slate-500 dark:text-slate-400"}`}>
                  <Link2 size={12}/> Link Google Drive
                </button>
              </div>

              {mode === "file" ? (
                <div onClick={()=>fileRef.current?.click()}
                  className="border-2 border-dashed border-slate-200 dark:border-slate-600 rounded-xl p-5 text-center cursor-pointer hover:border-primary transition-colors">
                  <input ref={fileRef} type="file" accept=".pdf" className="hidden"
                    onChange={(e)=>setFile(e.target.files?.[0]??null)}/>
                  {file ? (
                    <div className="flex items-center justify-center gap-2">
                      <FileText size={16} className="text-[#D7263D]"/>
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{file.name}</span>
                    </div>
                  ) : (
                    <>
                      <CloudUpload size={26} className="mx-auto text-slate-300 mb-1.5"/>
                      <p className="text-sm text-slate-500">Klik untuk upload <span className="font-semibold">PDF</span></p>
                    </>
                  )}
                </div>
              ) : (
                <div>
                  <label className="text-xs font-semibold text-slate-500 mb-1 block">Link Google Drive</label>
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-600 dark:bg-slate-700">
                    <Link2 size={15} className="shrink-0 text-slate-400"/>
                    <input value={driveUrl} onChange={(e)=>setDriveUrl(e.target.value)}
                      placeholder="https://drive.google.com/..."
                      className="w-full bg-transparent text-sm text-slate-700 outline-none dark:text-slate-200"/>
                  </div>
                  {driveUrl.trim() !== "" && !linkValid && (
                    <p className="mt-1 text-[11px] font-semibold text-[#D7263D]">Link harus dari Google Drive (drive.google.com atau docs.google.com)</p>
                  )}
                </div>
              )}

              <div className="flex gap-3 pt-1">
                <button type="button" onClick={onClose}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 text-sm font-semibold text-slate-600 dark:text-slate-300">
                  Batal
                </button>
                <button type="submit" disabled={saving || !canSubmit || !tahapanId}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-black disabled:opacity-60"
                  style={{background: "#A1F919"}}>
                  {saving ? "Mengupload..." : "Upload"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const SUBMISI_STATUS_CFG: Record<string, { label: string; color: string; bg: string }> = {
  DITERIMA: { label: "Diterima", color: "#D7263D", bg: "#FDECEE" },
  REVISI: { label: "Revisi", color: "#D7263D", bg: "#FFFFFF" },
  TERKIRIM: { label: "Menunggu", color: "#D7263D", bg: "#FDECEE" },
};

function SubmisiList({ items }: { items: Submisi[] }) {
  if (items.length === 0) {
    return <div className="px-4 py-6 text-center text-xs text-slate-400">Belum ada siswa yang mengumpulkan</div>;
  }
  return (
    <div className="divide-y divide-slate-100 dark:divide-slate-700/30">
      {items.map((s) => {
        const cfg = SUBMISI_STATUS_CFG[s.status];
        return (
          <div key={s.id} className="flex items-center gap-3 px-4 py-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
              style={{ background: "#D7263D" }}>
              {(s.siswa?.user?.nama || s.siswa?.nama)?.[0]?.toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                {s.siswa?.user?.nama || s.siswa?.nama}
              </p>
              <p className="text-[10px] text-slate-400">{s.fileName}</p>
            </div>
            <span className="shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-bold"
              style={{ color: cfg.color, backgroundColor: cfg.bg }}>{cfg.label}</span>
            <a href={s.fileUrl.startsWith("http") ? s.fileUrl : `http://localhost:3001${s.fileUrl}`}
              target="_blank" rel="noopener noreferrer"
              className="flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold bg-[#FDECEE] dark:bg-[#D7263D]/30 text-[#D7263D] dark:text-[#F5A3AE]">
              <svg viewBox="0 0 24 24" className="h-3 w-3 shrink-0 fill-current"><path d="M6.18 15L3.12 9.72 9.24 0h5.51L8.63 9.72 6.18 15zm5.82 0H7.76l2.45-4.28h7.13L14.89 15h-2.89zM12 7.5l2.89-5h2.89L21 7.5h-5.78L12 7.5zM20.88 15l-2.45-4.28h2.01L24 15h-3.12z"/></svg>
              GDrive
            </a>
          </div>
        );
      })}
    </div>
  );
}

export default function GuruJadwalSoalPage() {
  const router = useRouter();
  const appMode = useIsAppMode();
  const [tahapanList, setTahapanList] = useState<Tahapan[]>([]);
  const [submisiList, setSubmisiList] = useState<Submisi[]>([]);
  const [loading, setLoading]         = useState(true);
  const [tab, setTab]                 = useState<"active"|"completed"|"all">("all");
  const [taskSearch, setTaskSearch]   = useState("");
  const [expanded, setExpanded]       = useState<Set<string>>(new Set());
  const [openJadwalModal, setOpenJadwalModal] = useState(false);
  const [openSoalModal,   setOpenSoalModal]   = useState(false);
  const [soalJadwalIdx,   setSoalJadwalIdx]   = useState(0);
  const [soalSoalIdx,     setSoalSoalIdx]     = useState(0);
  const [openTambahSoal,  setOpenTambahSoal]  = useState(false);
  const toast = useToast();

  async function uploadSoal(fd: FormData) {
    try {
      const res = await fetch("/api/ujian-ukk/soal", { method: "POST", body: fd });
      if (res.ok) {
        toast.success("Soal ditambahkan", "");
        setOpenTambahSoal(false);
        loadAll();
      } else {
        const d = await res.json().catch(() => null);
        toast.error(d?.message ?? "Gagal menambahkan soal", "");
      }
    } catch {
      toast.error("Server tidak dapat dijangkau", "");
    }
  }

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [t, s] = await Promise.all([
      fetch("/api/ujian-ukk/tahapan").then(r => r.json()).catch(() => []),
      fetch("/api/ujian-ukk/submisi").then(r => r.json()).catch(() => []),
    ]);
    const list: Tahapan[] = Array.isArray(t) ? t : [];
    setTahapanList(list);
    setSubmisiList(Array.isArray(s) ? s : []);
    setLoading(false);
    const nowCheck = new Date();
    const todayCheck = todayJakarta();
    const hasActive = list.some(tk => {
      const tglStr = tk.tanggal?.slice(0, 10) ?? "";
      if (tglStr > todayCheck) return true;
      if (tglStr < todayCheck) return false;
      const [h, m] = (tk.jamSelesai ?? "23:59").split(":").map(Number);
      const selesai = new Date(); selesai.setHours(h, m, 0, 0);
      return nowCheck < selesai;
    });
    if (!hasActive && list.length > 0) setTab("completed");
  }, []);
  useEffect(() => { loadAll(); }, [loadAll]);

  function toggleExpand(id: string) { setExpanded(p=>{ const n=new Set(p); n.has(id)?n.delete(id):n.add(id); return n; }); }

  const now      = new Date();
  const todayStr = todayJakarta();
  const active   = tahapanList.filter(t => {
    const tglStr = t.tanggal?.slice(0,10) ?? "";
    if (tglStr > todayStr) return true;
    if (tglStr < todayStr) return false;
    const [h,m] = (t.jamSelesai ?? "23:59").split(":").map(Number);
    const selesai = new Date(); selesai.setHours(h,m,0,0);
    return now < selesai;
  });
  const completed = tahapanList.filter(t => !active.includes(t));
  const shown     = (tab === "all" ? tahapanList : tab === "active" ? active : completed)
    .filter((t) => t.judul.toLowerCase().includes(taskSearch.trim().toLowerCase()));
  const totalSoal = tahapanList.flatMap(t=>t.soal).filter(s=>!s.deskripsi?.startsWith("__jadwal__:")).length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 p-6">
      <div className="flex flex-col xl:flex-row gap-6">

        <div className="flex-1 min-w-0 space-y-6">

        <div className="hidden overflow-hidden rounded-2xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800 lg:block">
          <div className="relative flex items-center gap-3 sm:gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.4),inset_0_-2px_3px_rgba(0,0,0,0.25),0_2px_4px_rgba(215,38,61,0.35)] sm:h-14 sm:w-14"
              style={{ background: "linear-gradient(145deg, #F0566A 0%, #D7263D 55%, #A61B2E 100%)" }}>
              <FileText size={22} className="text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)] sm:hidden"/>
              <FileText size={26} className="hidden text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)] sm:block"/>
            </div>
            <div>
              <span className="text-[10px] font-bold tracking-widest text-slate-400 dark:text-slate-500 uppercase">Ujian Kompetensi Keahlian</span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 dark:text-white leading-tight">Jadwal &amp; Soal UKK</h1>
            </div>
          </div>
        </div>

          <AnimatePresence>
            {openJadwalModal && (()=>{
              const allSoal = tahapanList.flatMap(t=>t.soal).filter(s=>s.deskripsi?.startsWith("__jadwal__:"));
              const curSoal = allSoal[soalJadwalIdx] ?? null;
              return (
                <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
                  className={`fixed inset-0 z-50 flex justify-center bg-black/60 backdrop-blur-sm ${appMode ? "items-end" : "items-center p-4"}`}
                  onClick={e=>{if(e.target===e.currentTarget)setOpenJadwalModal(false)}}>
                  <motion.div initial={{scale:0.93,opacity:0,y:24}} animate={{scale:1,opacity:1,y:0}} exit={{scale:0.93,opacity:0,y:24}}
                    transition={{type:"spring",damping:26,stiffness:340}}
                    className={`w-full max-w-3xl bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden ${appMode ? "rounded-t-[28px]" : "rounded-2xl"}`}
                    style={{maxHeight:"92vh"}}>
                    <div className="relative flex items-start gap-4 px-6 py-5 overflow-hidden shrink-0"
                      style={{background: appMode ? "#FDECEE" : "#D7263D"}}>
                      <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/10 pointer-events-none"/>
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${appMode ? "bg-white text-[#D7263D]" : "bg-white/20 text-white"}`}>
                        <CalendarDays size={22}/>
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className={`rounded-lg px-2.5 py-0.5 text-[10px] font-bold ${appMode ? "bg-white text-[#D7263D]" : "bg-white/20 text-white/95"}`}>Jadwal UKK</span>
                        <h2 className={`mt-1 text-lg font-extrabold leading-snug line-clamp-2 ${appMode ? "text-slate-900" : "text-white"}`}>
                          {curSoal ? curSoal.judul : "Jadwal UKK"}
                        </h2>
                        <p className={`mt-0.5 text-[11px] ${appMode ? "text-slate-500" : "text-white/70"}`}>{curSoal?.fileName ?? (allSoal.length===0 ? "Belum ada file jadwal" : `${allSoal.length} info UKK`)}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {allSoal.length > 1 && (<>
                          <button onClick={()=>setSoalJadwalIdx(i=>Math.max(0,i-1))} disabled={soalJadwalIdx===0}
                            className={`w-8 h-8 rounded-xl flex items-center justify-center disabled:opacity-40 ${appMode ? "bg-white text-slate-600" : "bg-white/15 text-white/80 hover:bg-white/30"}`}>
                            <ChevronLeft size={16}/>
                          </button>
                          <button onClick={()=>setSoalJadwalIdx(i=>Math.min(allSoal.length-1,i+1))} disabled={soalJadwalIdx===allSoal.length-1}
                            className={`w-8 h-8 rounded-xl flex items-center justify-center disabled:opacity-40 ${appMode ? "bg-white text-slate-600" : "bg-white/15 text-white/80 hover:bg-white/30"}`}>
                            <ChevronRight size={16}/>
                          </button>
                        </>)}
                        <button onClick={()=>setOpenJadwalModal(false)}
                          className={`w-8 h-8 rounded-xl flex items-center justify-center ${appMode ? "bg-white text-slate-600" : "bg-white/15 text-white/80 hover:bg-white/30"}`}>
                          <X size={16}/>
                        </button>
                      </div>
                    </div>
                    {curSoal ? (
                      <SoalPdfViewer soal={curSoal} onClose={()=>setOpenJadwalModal(false)}/>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
                        <FileText size={30} className="text-[#5D900F] dark:text-[#A1F919]"/>
                        <p className="font-bold text-slate-700 dark:text-slate-200">Belum ada file jadwal</p>
                      </div>
                    )}
                  </motion.div>
                </motion.div>
              );
            })()}
          </AnimatePresence>

          <AnimatePresence>
            {openSoalModal && (()=>{
              const allSoal = tahapanList.flatMap(t=>t.soal).filter(s=>!s.deskripsi?.startsWith("__jadwal__:"));
              const curSoal = allSoal[soalSoalIdx] ?? null;
              return (
                <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
                  className={`fixed inset-0 z-50 flex justify-center bg-black/60 backdrop-blur-sm ${appMode ? "items-end" : "items-center p-4"}`}
                  onClick={e=>{if(e.target===e.currentTarget)setOpenSoalModal(false)}}>
                  <motion.div initial={{scale:0.93,opacity:0,y:24}} animate={{scale:1,opacity:1,y:0}} exit={{scale:0.93,opacity:0,y:24}}
                    transition={{type:"spring",damping:26,stiffness:340}}
                    className={`w-full max-w-3xl bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden ${appMode ? "rounded-t-[28px]" : "rounded-2xl"}`}
                    style={{maxHeight:"92vh"}}>
                    <div className="relative flex items-start gap-4 px-6 py-5 overflow-hidden shrink-0"
                      style={{background: appMode ? "#FDECEE" : "#D7263D"}}>
                      <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/10 pointer-events-none"/>
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${appMode ? "bg-white text-[#D7263D]" : "bg-white/20 text-white"}`}>
                        <FileText size={22}/>
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className={`rounded-lg px-2.5 py-0.5 text-[10px] font-bold ${appMode ? "bg-white text-[#D7263D]" : "bg-white/20 text-white/95"}`}>Soal UKK</span>
                        <h2 className={`mt-1 text-lg font-extrabold leading-snug line-clamp-2 ${appMode ? "text-slate-900" : "text-white"}`}>
                          {curSoal ? curSoal.judul : "Soal UKK"}
                        </h2>
                        <p className={`mt-0.5 text-[11px] ${appMode ? "text-slate-500" : "text-white/70"}`}>{curSoal?.fileName ?? `${totalSoal} soal tersedia`}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {allSoal.length > 1 && (<>
                          <button onClick={()=>setSoalSoalIdx(i=>Math.max(0,i-1))} disabled={soalSoalIdx===0}
                            className={`w-8 h-8 rounded-xl flex items-center justify-center disabled:opacity-40 ${appMode ? "bg-white text-slate-600" : "bg-white/15 text-white/80 hover:bg-white/30"}`}>
                            <ChevronLeft size={16}/>
                          </button>
                          <button onClick={()=>setSoalSoalIdx(i=>Math.min(allSoal.length-1,i+1))} disabled={soalSoalIdx===allSoal.length-1}
                            className={`w-8 h-8 rounded-xl flex items-center justify-center disabled:opacity-40 ${appMode ? "bg-white text-slate-600" : "bg-white/15 text-white/80 hover:bg-white/30"}`}>
                            <ChevronRight size={16}/>
                          </button>
                        </>)}
                        <button onClick={()=>{ setOpenSoalModal(false); setOpenTambahSoal(true); }}
                          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-black/10 text-black hover:bg-black/20 transition-colors">
                          <CloudUpload size={13}/> Tambah
                        </button>
                        <button onClick={()=>setOpenSoalModal(false)}
                          className={`w-8 h-8 rounded-xl flex items-center justify-center ${appMode ? "bg-white text-slate-600" : "bg-white/15 text-white/80 hover:bg-white/30"}`}>
                          <X size={16}/>
                        </button>
                      </div>
                    </div>
                    {curSoal ? (
                      <SoalPdfViewer soal={curSoal} onClose={()=>setOpenSoalModal(false)}/>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
                        <FileText size={30} className="text-[#D7263D]"/>
                        <p className="font-bold text-slate-700 dark:text-slate-200">Belum ada soal</p>
                      </div>
                    )}
                  </motion.div>
                </motion.div>
              );
            })()}
          </AnimatePresence>

          {(()=>{ const jadwalFiles = tahapanList.flatMap(t=>t.soal).filter(s=>s.deskripsi?.startsWith("__jadwal__:")); return (
          <div className="mb-8 grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-[1fr_2.3fr]">
            <div>
            <div className="hidden rounded-3xl border border-slate-100 bg-white p-8 shadow-lg dark:border-slate-700 dark:bg-slate-800 lg:block">
              <p className="mb-4 text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">Kategori</p>
                <div className="flex flex-col gap-4">
              <button type="button" onClick={()=>{ setSoalJadwalIdx(0); setOpenJadwalModal(true); }}
                className="relative flex h-32 flex-col justify-between overflow-hidden rounded-2xl px-5 py-5 text-left text-white transition-all hover:scale-[1.01] active:scale-[0.99]"
                style={{ background: "#D7263D", boxShadow: "0 8px 24px rgba(0,0,0,0.15)" }}>
                <div className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/10" />
                <div className="relative flex h-9 w-9 items-center justify-center rounded-2xl bg-white/20">
                  <CalendarDays size={16} />
                </div>
                <div className="relative min-w-0">
                  <p className="truncate text-xl font-black leading-tight">Jadwal<span className="text-white/70"> UKK</span></p>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-white/75">{jadwalFiles.length} file jadwal · TA 2026/2027</p>
                </div>
              </button>

              <button type="button" onClick={()=>{ setSoalSoalIdx(0); setOpenSoalModal(true); }}
                className="relative flex h-32 flex-col justify-between overflow-hidden rounded-2xl px-5 py-5 text-left transition-all hover:scale-[1.01] active:scale-[0.99]"
                style={{ background: "#D7263D", color: "#0F172A", boxShadow: "0 8px 24px rgba(0,0,0,0.15)" }}>
                <div className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full bg-[#000000]/10" />
                <div className="relative flex h-9 w-9 items-center justify-center rounded-2xl bg-[#000000]/15">
                  <FileText size={16} />
                </div>
                <div className="relative min-w-0">
                  <p className="truncate text-xl font-black leading-tight">Soal<span className="text-[#000000]/70"> UKK</span></p>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-[#000000]/75">{totalSoal} soal diunggah · TA 2026/2027</p>
                </div>
              </button>
                </div>
              </div>

              {appMode && (
                <div className="space-y-5 lg:hidden">
                  <div>
                    <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">Ujian Kompetensi Keahlian</p>
                    <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">UKK</h1>
                  </div>
                  <section>
                    <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">Berkas UKK</h2>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      {[
                        { label: "Jadwal UKK", sub: `${jadwalFiles.length} file`, icon: CalendarDays, tone: "amber" as const, onClick: () => { setSoalJadwalIdx(0); setOpenJadwalModal(true); } },
                        { label: "Soal UKK", sub: `${totalSoal} soal`, icon: FileText, tone: "red" as const, onClick: () => { setSoalSoalIdx(0); setOpenSoalModal(true); } },
                      ].map((b) => (
                        <button key={b.label} type="button" onClick={b.onClick}
                          className="flex flex-col items-center gap-2 rounded-3xl bg-white p-4 shadow-[0_4px_16px_-6px_rgba(15,23,42,0.14)] active:scale-[0.97] dark:bg-[#1E293B]">
                          <span className="flex h-16 w-16 items-center justify-center rounded-[22px]" style={icon3dStyle(b.tone)}>
                            <b.icon size={26} color="#fff" />
                          </span>
                          <span className="text-[15px] font-bold text-slate-900 dark:text-white">{b.label}</span>
                          <span className="-mt-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">{b.sub}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                </div>
              )}
              <div className={appMode ? "hidden" : "contents"}>
              <div className="relative -mx-4 -mt-4 lg:hidden" style={{ background: "#D7263D" }}>
                <div className="relative flex items-center px-4 pb-3 pt-4">
                  <button type="button" onClick={() => router.push("/guru/dashboard")}
                    className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white active:bg-white/25">
                    <ChevronLeft size={18} />
                  </button>
                  <h1 className="absolute inset-x-0 text-center text-base font-bold text-white">UKK</h1>
                </div>
                <div className="rounded-t-[28px] bg-[#FFFFFF] px-4 pb-1 pt-3 dark:bg-[#1E293B]">
                  <div className="grid grid-cols-2 gap-2.5">
                    <button type="button" onClick={() => { setSoalJadwalIdx(0); setOpenJadwalModal(true); }}
                      className="relative flex h-24 flex-col justify-between overflow-hidden rounded-2xl px-3 py-3 text-left text-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] transition-transform active:scale-[0.98]"
                      style={{ background: "#D7263D" }}>
                      <div className="pointer-events-none absolute -right-4 -top-4 h-16 w-16 rounded-full bg-white/10" />
                      <div className="relative flex h-7 w-7 items-center justify-center rounded-xl bg-white/20">
                        <CalendarDays size={14} />
                      </div>
                      <div className="relative min-w-0">
                        <p className="truncate text-sm font-black leading-tight">Jadwal UKK</p>
                        <p className="mt-0.5 truncate text-[9px] font-medium text-white/75">{jadwalFiles.length} file jadwal</p>
                      </div>
                    </button>
                    <button type="button" onClick={() => { setSoalSoalIdx(0); setOpenSoalModal(true); }}
                      className="relative flex h-24 flex-col justify-between overflow-hidden rounded-2xl px-3 py-3 text-left shadow-[0_2px_8px_rgba(0,0,0,0.06)] transition-transform active:scale-[0.98]"
                      style={{ background: "#D7263D", color: "#0F172A" }}>
                      <div className="pointer-events-none absolute -right-4 -top-4 h-16 w-16 rounded-full bg-[#000000]/10" />
                      <div className="relative flex h-7 w-7 items-center justify-center rounded-xl bg-[#000000]/15">
                        <FileText size={14} />
                      </div>
                      <div className="relative min-w-0">
                        <p className="truncate text-sm font-black leading-tight">Soal UKK</p>
                        <p className="mt-0.5 truncate text-[9px] font-medium text-[#000000]/75">{totalSoal} soal diunggah</p>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
              </div>
            </div>

              <div className="flex flex-col gap-6">

          {appMode && (
            <div className="space-y-4 lg:hidden">
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">Task UKK</h2>
              <div className="relative">
                <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                <input value={taskSearch} onChange={(e) => setTaskSearch(e.target.value)} placeholder="Cari task..."
                  className="w-full rounded-full bg-slate-100 py-3.5 pl-11 pr-4 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-[#D7263D]/30 dark:bg-slate-800 dark:text-slate-200" />
              </div>
              <AppTabs
                tabs={[["all", "Semua"], ["active", "Aktif"], ["completed", "Selesai"]] as const}
                value={tab} onChange={setTab} layoutId="app-ukk-guru-tab" />
              {loading ? (
                <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-3xl bg-slate-100 dark:bg-slate-800" />)}</div>
              ) : shown.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-3xl bg-white px-6 py-12 text-center shadow-[0_4px_16px_-6px_rgba(15,23,42,0.14)] dark:bg-[#1E293B]">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl" style={{ background: APP_SOFT, color: APP_ACCENT }}><CalendarDays size={24} /></span>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {taskSearch.trim() ? `Tidak ada task dengan nama "${taskSearch.trim()}"` : tab === "active" ? "Tidak ada task aktif" : tab === "completed" ? "Tidak ada task selesai" : "Belum ada task"}
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {shown.map((t, idx) => {
                    const exp = expanded.has(t.id);
                    const submisiTahapan = submisiList.filter((s) => t.soal.some((so) => so.id === s.soal?.id));
                    return (
                      <li key={t.id} className="overflow-hidden rounded-3xl bg-white shadow-[0_4px_16px_-6px_rgba(15,23,42,0.14)] dark:bg-[#1E293B]">
                        <button type="button" onClick={() => toggleExpand(t.id)} className="flex w-full items-center gap-4 p-3 text-left active:opacity-80">
                          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-xl font-extrabold text-white" style={icon3dStyle(toneAt(idx))}>{idx + 1}</span>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-[15px] font-bold leading-snug text-slate-900 dark:text-white">{t.judul}</p>
                            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{formatTgl(t.tanggal)} · {t.jamMulai}–{t.jamSelesai} · {t.lokasi}</p>
                            <span className="mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold" style={{ background: "#FDECEE", color: "#D7263D" }}>
                              {submisiTahapan.length} pengumpulan
                            </span>
                          </div>
                          <ChevronRight size={18} className={`shrink-0 text-slate-300 transition-transform ${exp ? "rotate-90" : ""}`} />
                        </button>
                        {exp && (
                          <div className="border-t border-slate-100 bg-slate-50/60 dark:border-slate-700/40 dark:bg-slate-700/20">
                            <div className="px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">Hasil Kerja Siswa</div>
                            <SubmisiList items={submisiTahapan} />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          <div className={`flex flex-col bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden ${appMode ? "max-lg:hidden" : ""}`}>
              <div className="px-5 pt-5 pb-0" style={{background:"rgba(215,38,61,0.05)"}}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{background:"#D7263D"}}>
                      <BookOpen size={14} className="text-white"/>
                    </div>
                    <p className="text-base font-bold text-slate-800 dark:text-slate-100">My Task</p>
                  </div>
                </div>
                <div className="relative mb-3">
                  <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 dark:text-slate-500" />
                  <input value={taskSearch} onChange={(e) => setTaskSearch(e.target.value)}
                    placeholder="Cari nama task..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-700 outline-none focus:border-[#F07A8A] focus:ring-2 focus:ring-[#FDECEE] dark:border-slate-600 dark:bg-slate-700/50 dark:text-slate-200 dark:focus:ring-[#000000]/30" />
                </div>
                <div className="flex gap-5 border-b border-slate-100 dark:border-slate-700">
                  <button onClick={()=>setTab("all")}
                    className={`pb-3 text-sm font-semibold border-b-2 -mb-px transition-all ${tab==="all" ? "border-slate-500" : "text-slate-400 border-transparent hover:text-slate-600"}`}
                    style={tab==="all"?{color:"#64748B"}:{}}>
                    Semua
                    {tab==="all" && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-lg text-white font-bold" style={{backgroundColor:"#64748B"}}>{tahapanList.length}</span>}
                  </button>
                  <button onClick={()=>setTab("active")}
                    className={`pb-3 text-sm font-semibold border-b-2 -mb-px transition-all ${tab==="active" ? "border-[#00AAFA] text-[#D7263D] dark:text-[#F07A8A]" : "text-slate-400 border-transparent hover:text-slate-600"}`}>
                    Aktif
                    {tab==="active" && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-lg text-white font-bold" style={{backgroundColor:"#D7263D"}}>{active.length}</span>}
                  </button>
                  <button onClick={()=>setTab("completed")}
                    className={`pb-3 text-sm font-semibold border-b-2 -mb-px transition-all ${tab==="completed" ? "border-[#A1F919] text-[#5D900F] dark:text-[#A1F919]" : "text-slate-400 border-transparent hover:text-slate-600"}`}>
                    Selesai
                    {tab==="completed" && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-lg text-black font-bold" style={{backgroundColor:"#D7263D"}}>{completed.length}</span>}
                  </button>
                </div>
              </div>

              <div className="max-h-[330px] overflow-auto">
                {loading && <div className="px-5 py-10 text-center text-sm text-slate-400">Memuat data...</div>}
                {!loading && shown.length === 0 && (
                  <div className="px-5 py-12 text-center">
                    <CalendarDays size={32} className="mx-auto mb-3 text-slate-200"/>
                    <p className="text-sm text-slate-400">{taskSearch.trim() ? `Tidak ada task dengan nama "${taskSearch.trim()}"` : tab==="active" ? "Tidak ada task aktif" : tab==="completed" ? "Tidak ada task selesai" : "Belum ada task"}</p>
                  </div>
                )}
                {!loading && shown.length > 0 && (
                <>
                  <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full min-w-170 text-left text-sm">
                    <thead className="sticky top-0 z-10 border-b border-slate-100 bg-slate-50/90 backdrop-blur dark:border-slate-700/40 dark:bg-slate-700/60">
                      <tr>
                        <th className="whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">Task</th>
                        <th className="whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">Tanggal</th>
                        <th className="whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">Waktu</th>
                        <th className="whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">Lokasi</th>
                        <th className="whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">Terkumpul</th>
                        <th className="whitespace-nowrap px-4 py-3 text-right text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((t, idx) => {
                        const rp  = rowPalette(idx);
                        const exp = expanded.has(t.id);
                        const submisiTahapan = submisiList.filter(s => t.soal.some(so => so.id === s.soal?.id));
                        const sudahKumpul = submisiTahapan.length;
                        const pct = Math.min(Math.round((sudahKumpul / Math.max(totalSoal,1))*100),100);
                        const onLime = rp.gradient === "#A1F919";
                        return (
                          <Fragment key={t.id}>
                            <tr className="border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50 dark:border-slate-700/40 dark:hover:bg-slate-700/20">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2.5">
                                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full shadow-sm" style={{background:rp.gradient}}>
                                    <span className={`text-xs font-bold ${onLime ? "text-black" : "text-white"}`}>{idx+1}</span>
                                  </div>
                                  <p className="max-w-[160px] truncate text-sm font-bold text-slate-800 dark:text-slate-100">{t.judul}</p>
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 dark:text-slate-400">{formatTgl(t.tanggal)}</td>
                              <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 dark:text-slate-400">{t.jamMulai}–{t.jamSelesai}</td>
                              <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 dark:text-slate-400">{t.lokasi}</td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                                    <div className="h-full rounded-full" style={{width:`${pct}%`, background:rp.gradient}}/>
                                  </div>
                                  <span className="text-xs font-bold" style={{color:rp.bar}}>{pct}%</span>
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right">
                                <button onClick={()=>toggleExpand(t.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all"
                                  style={{borderColor:rp.bar, color:rp.bar, backgroundColor:rp.bg}}>
                                  <BookOpen size={11}/>
                                  Lihat
                                  {sudahKumpul > 0 && (
                                    <span className="rounded-lg px-1.5 py-0.5 text-[9px] font-bold text-white" style={{backgroundColor:rp.bar}}>{sudahKumpul}</span>
                                  )}
                                </button>
                              </td>
                            </tr>
                            {exp && (
                              <tr className="border-b border-slate-100 dark:border-slate-700/40">
                                <td colSpan={6} className="bg-slate-50/50 p-0 dark:bg-slate-700/20">
                                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-700">
                                    <span>Hasil Kerja Siswa</span>
                                    <span className="text-[10px] normal-case font-semibold">{submisiTahapan.length} pengumpulan</span>
                                  </div>
                                  <SubmisiList items={submisiTahapan} />
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                  </div>

                  <div className="divide-y divide-slate-100 lg:hidden dark:divide-slate-700/40">
                    {shown.map((t, idx) => {
                      const rp = rowPalette(idx);
                      const exp = expanded.has(t.id);
                      const submisiTahapan = submisiList.filter((s) => t.soal.some((so) => so.id === s.soal?.id));
                      const sudahKumpul = submisiTahapan.length;
                      const pct = Math.min(Math.round((sudahKumpul / Math.max(totalSoal, 1)) * 100), 100);
                      const onLime = rp.gradient === "#A1F919";
                      return (
                        <div key={t.id}>
                          <button type="button" onClick={() => toggleExpand(t.id)} className="flex w-full items-center gap-3 p-3 text-left">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full shadow-sm" style={{ background: rp.gradient }}>
                              <span className={`text-xs font-bold ${onLime ? "text-black" : "text-white"}`}>{idx + 1}</span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{t.judul}</p>
                              <p className="truncate text-[11px] text-slate-400 dark:text-slate-500">{formatTgl(t.tanggal)} · {t.jamMulai}–{t.jamSelesai} · {t.lokasi}</p>
                              <div className="mt-1.5 flex items-center gap-2">
                                <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: rp.gradient }} />
                                </div>
                                <span className="text-[11px] font-bold" style={{ color: rp.bar }}>{pct}%</span>
                              </div>
                            </div>
                            <span className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold"
                              style={{ color: rp.bar, backgroundColor: rp.bg }}>
                              {sudahKumpul > 0 && sudahKumpul}
                              <BookOpen size={11} />
                            </span>
                          </button>
                          {exp && (
                            <div className="border-t border-slate-100 bg-slate-50/50 dark:border-slate-700/40 dark:bg-slate-700/20">
                              <div className="flex items-center justify-between px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                <span>Hasil Kerja Siswa</span>
                                <span className="text-[10px] normal-case font-semibold">{submisiTahapan.length} pengumpulan</span>
                              </div>
                              <SubmisiList items={submisiTahapan} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
                )}
              </div>
            </div>
            </div>
          </div>
          )})()}

        </div>
      </div>

      <TambahSoalModal open={openTambahSoal} onClose={() => setOpenTambahSoal(false)} onUpload={uploadSoal} tahapanList={tahapanList} />
    </div>
  );
}
