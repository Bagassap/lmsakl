"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Megaphone, Plus, Pin, MessageCircle,
  AlertCircle, ChevronRight, ChevronLeft,
  Clock, BookOpen, Bell, ChevronDown, Loader2, Trash2,
} from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import type { PengumumanItem } from "./PengumumanFormModal";
import { PengumumanFormModal } from "./PengumumanFormModal";
import type { KomentarItem } from "./KomentarSection";
import { KomentarSection } from "./KomentarSection";
import { Avatar } from "@/components/shared/Avatar";
import PengumumanDetailModal from "./PengumumanDetailModal";
import { timeAgo as timeAgoShared } from "@/components/dashboard/ActivityList";
import { AppMobileFrame, AppCard, AppEmpty } from "@/components/app/AppUI";
import { icon3dStyle, toneAt } from "@/components/shared/Icon3D";
import { useIsAppMode } from "@/lib/pwaInstall";

type PengumumanDetail = PengumumanItem & { komentar: KomentarItem[] };

const KATEGORI_GRADIENT: Record<string, string> = {
  Umum:     "#D7263D",
  Akademik: "#00AAFA",
  Magang:   "#D7263D",
  Ujian:    "#A1F919",
  Lainnya:  "#A1F919",
};

const MONTH_ID = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const DAY_ID   = ["Min","Sen","Sel","Rab","Kam","Jum","Sab"];

function jakartaYMDParts(d: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { year: get("year"), month: get("month") - 1, date: get("day") };
}
function jakartaYMD(iso: string): string {
  const { year, month, date } = jakartaYMDParts(new Date(iso));
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(date).padStart(2, "0")}`;
}
function jakartaToday() {
  return jakartaYMDParts(new Date());
}

function MiniCalendar({ announcementDates }: { announcementDates: Set<string> }) {
  const today = jakartaToday();
  const [viewDate, setViewDate] = useState(new Date(today.year, today.month, 1));

  const year        = viewDate.getFullYear();
  const month       = viewDate.getMonth();
  const firstDay    = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  function isToday(d: number) {
    return d === today.date && month === today.month && year === today.year;
  }
  function hasAnnouncement(d: number) {
    const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    return announcementDates.has(key);
  }

  const CALENDAR_GRADIENT = "#D7263D";
  const DOT_COLOR = "#00AAFA";
  function dotColor(_d: number) { return DOT_COLOR; }

  return (
    <div className="rounded-2xl overflow-hidden shadow-[0_2px_12px_rgba(0,0,0,0.08)] dark:shadow-none">
      <div className="relative px-5 py-4 overflow-hidden"
        style={{ background: CALENDAR_GRADIENT }}>
        <div className="pointer-events-none absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/10"/>
        <div className="pointer-events-none absolute -bottom-4 right-16 w-20 h-20 rounded-full bg-white/8"/>
        <div className="relative flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold tracking-widest text-white/60 uppercase mb-0.5">Kalender</p>
            <h2 className="text-base font-extrabold text-white">{MONTH_ID[month]} {year}</h2>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setViewDate(new Date(year, month - 1, 1))}
              className="w-7 h-7 flex items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/35 transition-colors">
              <ChevronLeft size={14}/>
            </button>
            <button onClick={() => setViewDate(new Date(year, month + 1, 1))}
              className="w-7 h-7 flex items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/35 transition-colors">
              <ChevronRight size={14}/>
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#1E293B] px-4 pb-4 pt-3">
        <div className="grid grid-cols-7 mb-2">
          {DAY_ID.map((d, i) => (
            <div key={d} className="text-center text-[10px] font-bold"
              style={{ color: i >= 5 ? "#D7263D" : "#94a3b8" }}>{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-1">
          {cells.map((d, i) => {
            if (d === null) return <div key={i}/>;
            const todayFlag = isToday(d);
            const hasAnn    = hasAnnouncement(d);
            const weekend   = (i - (firstDay === 0 ? 6 : firstDay - 1)) % 7 >= 5;
            return (
              <div key={i} className="flex flex-col items-center py-0.5">
                <div className={`relative w-7 h-7 flex items-center justify-center rounded-full text-[12px] font-medium transition-all
                  ${todayFlag ? "text-white font-bold shadow-md" : weekend ? "text-[#D7263D] dark:text-[#D7263D]" : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"}`}
                  style={todayFlag ? { background: CALENDAR_GRADIENT } : {}}>
                  {d}
                  {hasAnn && !todayFlag && (
                    <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full"
                      style={{ backgroundColor: dotColor(d) }}/>
                  )}
                  {hasAnn && todayFlag && (
                    <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-white/80"/>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded-full" style={{ background: CALENDAR_GRADIENT }}/>
            <span className="text-[10px] text-slate-400">Hari ini</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: DOT_COLOR }}/>
            <span className="text-[10px] text-slate-400">Ada pengumuman</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function AccordionCard({
  p,
  isOpen,
  detail,
  detailLoading,
  canManage,
  currentUserId,
  onToggle,
  onEdit,
  onDelete,
  onPin,
}: {
  p: PengumumanItem;
  isOpen: boolean;
  detail: PengumumanDetail | null;
  detailLoading: boolean;
  canManage: boolean;
  currentUserId: string;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onPin: () => void;
}) {
  const gradient = p.isPinned
    ? "#A1F919"
    : (KATEGORI_GRADIENT[p.kategori] ?? KATEGORI_GRADIENT.Lainnya);
  const onLime = gradient === "#A1F919";

  function timeAgo(iso: string): string {
    const diff = (Date.now() - new Date(iso).getTime()) / 1000;
    if (diff < 60)        return "baru saja";
    if (diff < 3600)      return `${Math.floor(diff / 60)} mnt lalu`;
    if (diff < 86400)     return `${Math.floor(diff / 3600)} jam lalu`;
    if (diff < 86400 * 2) return "Kemarin";
    if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} hari lalu`;
    return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-white shadow-[0_2px_10px_rgba(0,0,0,0.07)] transition-shadow dark:bg-[#1E293B] ${
      isOpen ? "shadow-[0_4px_20px_rgba(0,0,0,0.12)]" : ""
    }`}>

      {canManage && !isOpen && (
        <button type="button" onClick={(e) => { e.stopPropagation(); onDelete(); }} title="Hapus pengumuman"
          className="absolute right-3 top-3 z-10 flex h-7 w-7 items-center justify-center rounded-lg bg-white/20 text-black backdrop-blur-sm transition-all hover:bg-[#A1F919]/60">
          <Trash2 size={13} />
        </button>
      )}

      <button
        type="button"
        onClick={onToggle}
        className="w-full text-left"
      >
        <div className="relative overflow-hidden px-4 py-4" style={{ background: gradient }}>
          <div className="pointer-events-none absolute -right-5 -top-5 h-24 w-24 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -bottom-8 right-12 h-20 w-20 rounded-full bg-white/8" />

          <div className="relative flex items-start gap-3">
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl backdrop-blur-sm ${onLime ? "bg-black/10" : "bg-white/20"}`}>
              {p.isPinned ? <Pin size={15} className={onLime ? "text-black" : "text-white"} /> : <Bell size={15} className={onLime ? "text-black" : "text-white"} />}
            </div>
            <div className="min-w-0 flex-1">
              <p className={`text-[13px] font-bold leading-snug ${onLime ? "text-black" : "text-white"}`}>{p.judul}</p>
              <p className={`mt-0.5 flex items-center gap-1 text-[11px] ${onLime ? "text-black/65" : "text-white/65"}`}>
                <Clock size={9} />{timeAgo(p.createdAt)}
              </p>
            </div>
            <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-transform duration-300 ${onLime ? "bg-black/10" : "bg-white/20"} ${isOpen ? "rotate-180" : ""}`}>
              <ChevronDown size={13} className={onLime ? "text-black" : "text-white"} />
            </div>
          </div>

          <div className="relative mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className={`rounded-lg px-2.5 py-0.5 text-[10px] font-semibold ${onLime ? "bg-black/10 text-black" : "bg-white/20 text-white"}`}>
              {p.kategori}
            </span>
            {p.isPinned && (
              <span className={`rounded-lg px-2 py-0.5 text-[9px] font-bold ${onLime ? "bg-black/15 text-black" : "bg-white/25 text-white"}`}>Disematkan</span>
            )}
            {p.prioritas === "PENTING" && (
              <span className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold ${onLime ? "bg-black/10 text-black" : "bg-white/20 text-white"}`}>Penting</span>
            )}
            {p.prioritas === "MENDESAK" && (
              <span className="animate-pulse rounded-lg bg-[#A1F919]/30 px-2 py-0.5 text-[10px] font-bold text-black">Mendesak</span>
            )}
          </div>
        </div>

        {!isOpen && (
          <div className="flex items-center justify-between px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Avatar
                src={p.author.fotoProfil}
                nama={p.author.nama}
                sizePx={24}
                fallbackBg={gradient}
                textClassName="text-[9px] font-bold"
              />
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{p.author.nama}</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500">
                · <MessageCircle size={9} className="mr-0.5 inline" />{p._count.komentar}
              </span>
            </div>
            <span className="text-[10px] text-slate-400 dark:text-slate-500">Klik untuk baca →</span>
          </div>
        )}
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: [0.04, 0.62, 0.23, 0.98] }}
            className="overflow-hidden"
          >
            <div className="relative overflow-hidden">
              <div className="absolute bottom-0 left-0 top-0 w-1 rounded-r" style={{ background: gradient }} />

              <div
                className="absolute inset-0 opacity-[0.035] dark:opacity-[0.06]"
                style={{ background: gradient }}
              />

              <div
                className="pointer-events-none absolute right-4 top-0 select-none font-serif text-[96px] leading-none opacity-[0.06]"
                style={{ color: "currentColor" }}
              >"</div>

              <div className="relative px-6 py-5">
                <div className="mb-4 flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
                  <div className="relative shrink-0">
                    <Avatar
                      src={p.author.fotoProfil}
                      nama={p.author.nama}
                      sizePx={36}
                      fallbackBg={gradient}
                      textClassName="text-[11px] font-extrabold"
                      className="shadow-lg ring-2 ring-white dark:ring-slate-700"
                    />
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#A1F919] ring-1 ring-white dark:ring-[#1E293B]">
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    </span>
                  </div>

                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-slate-800 dark:text-white">{p.author.nama}</p>
                    <p className="flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500">
                      <Clock size={9} /> {timeAgo(p.createdAt)}
                    </p>
                  </div>

                  {canManage && (
                    <div className="ml-auto flex items-center gap-0.5">
                      <button onClick={onPin} title={p.isPinned ? "Lepas sematkan" : "Sematkan"}
                        className={`flex h-7 w-7 items-center justify-center rounded-lg transition-all ${
                          p.isPinned
                            ? "bg-[#FFFFFF] text-[#5D900F] dark:text-[#A1F919] dark:bg-[#000000]/20"
                            : "text-slate-400 hover:bg-[#FFFFFF] hover:text-[#5D900F] hover:dark:text-[#A1F919] dark:hover:bg-[#000000]/20"
                        }`}><Pin size={13} /></button>
                      <button onClick={onEdit} title="Edit"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-all hover:bg-[#FDECEE] hover:text-[#00AAFA] dark:hover:bg-[#000000]/20">
                        <BookOpen size={13} /></button>
                      <button onClick={onDelete} title="Hapus"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-all hover:bg-[#F6FEE8] hover:text-[#5D900F] hover:dark:text-[#A1F919] dark:hover:bg-[#48700B]/20">
                        <Trash2 size={13} /></button>
                    </div>
                  )}
                </div>

                <p className="text-[13.5px] leading-[1.85] text-slate-600 dark:text-slate-300" style={{ whiteSpace: "pre-wrap" }}>
                  {p.konten}
                </p>
              </div>
            </div>

            <div className="relative overflow-hidden">
              <div
                className="absolute inset-0 opacity-[0.07] dark:opacity-[0.12]"
                style={{ background: "#D7263D" }}
              />
              <div className="relative flex items-center gap-3 border-y border-[#D7263D]/10 px-6 py-3 dark:border-[#D7263D]/20">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D7263D]/12 dark:bg-[#D7263D]/20">
                  <MessageCircle size={13} className="text-[#D7263D] dark:text-[#D7263D]" />
                </div>
                <span className="text-[13px] font-extrabold tracking-tight text-slate-800 dark:text-white">
                  Ruang Diskusi
                </span>
                {detail && (
                  <span className="rounded-lg bg-[#D7263D]/10 px-2.5 py-0.5 text-[10px] font-bold text-[#D7263D] dark:bg-[#00AAFA]/30 dark:text-[#D7263D]">
                    {detail.komentar.reduce((s, k) => s + 1 + (k.replies?.length ?? 0), 0)} pesan
                  </span>
                )}
                <div className="ml-auto flex items-center gap-1 opacity-30">
                  {[0,1,2].map(i => (
                    <span key={i} className="h-1.5 w-1.5 rounded-full bg-[#D7263D]" style={{ opacity: 1 - i * 0.25 }} />
                  ))}
                </div>
              </div>
            </div>

            <div className="px-5 pb-6 pt-4">
              {detailLoading ? (
                <div className="flex flex-col items-center justify-center gap-3 py-10">
                  <div className="relative">
                    <div className="h-10 w-10 rounded-full bg-[#D7263D]/10" />
                    <Loader2 size={18} className="absolute inset-0 m-auto animate-spin text-[#D7263D]" />
                  </div>
                  <span className="text-[12px] text-slate-400">Memuat diskusi...</span>
                </div>
              ) : detail ? (
                <KomentarSection
                  initialKomentar={detail.komentar}
                  pengumumanId={detail.id}
                  currentUserId={currentUserId}
                  canManage={canManage}
                />
              ) : (
                <div className="py-6 text-center text-[12px] text-slate-400">Gagal memuat diskusi</div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function PengumumanListPage({ canManage }: { canManage: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const dashboardHref = pathname.startsWith("/guru/") ? "/guru/dashboard" : pathname.startsWith("/admin/") ? "/admin/dashboard" : "/siswa/dashboard";
  const toast = useToast();
  const appMode = useIsAppMode();
  const [appSlug, setAppSlug] = useState<string | null>(null);
  const [list,          setList]          = useState<PengumumanItem[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [modalOpen,     setModalOpen]     = useState(false);
  const [editItem,      setEditItem]      = useState<PengumumanItem | null>(null);
  const [error,         setError]         = useState("");
  const [currentUserId, setCurrentUserId] = useState("");

  const [openSlug,    setOpenSlug]    = useState<string | null>(null);
  const [detailCache, setDetailCache] = useState<Record<string, PengumumanDetail>>({});
  const [loadingSlug, setLoadingSlug] = useState<string | null>(null);
  const autoOpenDone  = useRef(false);

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res  = await fetch("/api/pengumuman");
      const data = await res.json();
      const arr: PengumumanItem[] = Array.isArray(data) ? data : [];
      setList(arr);
      return arr;
    } catch {
      setError("Gagal memuat pengumuman. Pastikan server berjalan.");
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  async function fetchDetail(slug: string): Promise<PengumumanDetail | null> {
    if (detailCache[slug]) return detailCache[slug];
    setLoadingSlug(slug);
    try {
      const res = await fetch(`/api/pengumuman/${slug}`);
      if (!res.ok) return null;
      const data: PengumumanDetail = await res.json();
      setDetailCache((prev) => ({ ...prev, [slug]: data }));
      return data;
    } catch {
      return null;
    } finally {
      setLoadingSlug(null);
    }
  }

  useEffect(() => {
    fetchList().then((arr) => {
      if (autoOpenDone.current || arr.length === 0) return;
      autoOpenDone.current = true;
      const sorted = [...arr].sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      const first = sorted[0];
      setOpenSlug(first.slug);
      fetchDetail(first.slug);
    });
  }, []);

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.json()).then(d => setCurrentUserId(d?.id ?? "")).catch(() => {});
  }, []);

  async function handleToggle(slug: string) {
    if (openSlug === slug) {
      setOpenSlug(null);
    } else {
      setOpenSlug(slug);
      fetchDetail(slug);
    }
  }

  async function handleDelete(p: PengumumanItem) {
    if (!await toast.confirm("Hapus pengumuman?", `"${p.judul}" akan dihapus permanen.`)) return;
    await fetch(`/api/pengumuman/${p.id}`, { method: "DELETE" });
    setList((prev) => prev.filter((x) => x.id !== p.id));
    if (openSlug === p.slug) setOpenSlug(null);
    setDetailCache((prev) => { const c = { ...prev }; delete c[p.slug]; return c; });
  }

  async function handleTogglePin(p: PengumumanItem) {
    const res = await fetch(`/api/pengumuman/${p.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPinned: !p.isPinned }),
    });
    if (res.ok) {
      const updated = await res.json();
      setList((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setDetailCache((prev) => {
        if (!prev[p.slug]) return prev;
        return { ...prev, [p.slug]: { ...prev[p.slug], isPinned: !p.isPinned } };
      });
    }
  }

  const sorted = [...list].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const announcementDates = new Set(list.map((p) => jakartaYMD(p.createdAt)));

  return (
    <div className="space-y-5">

      <div className="relative hidden overflow-hidden rounded-2xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800 lg:block">
        <div className="relative flex items-center gap-3 sm:gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.4),inset_0_-2px_3px_rgba(0,0,0,0.25),0_2px_4px_rgba(215,38,61,0.35)] sm:h-14 sm:w-14"
            style={{ background: "linear-gradient(145deg, #F0566A 0%, #D7263D 55%, #A61B2E 100%)" }}>
            <Megaphone size={22} className="text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)] sm:hidden"/>
            <Megaphone size={26} className="hidden text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)] sm:block"/>
          </div>
          <div>
            <span className="text-[10px] font-bold tracking-widest text-slate-400 dark:text-slate-500 uppercase">Papan Informasi</span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 dark:text-white leading-tight">Pengumuman</h1>
          </div>
        </div>
      </div>

      <div className="hidden gap-5 lg:grid lg:grid-cols-[280px_1fr]">

      <div className="space-y-4">
        {canManage && (
          <motion.button
            onClick={() => { setEditItem(null); setModalOpen(true); }}
            whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
            className="flex w-full items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-bold text-white shadow-md shrink-0"
            style={{ background: "#D7263D" }}>
            <Plus size={15}/> Buat Pengumuman
          </motion.button>
        )}
        <MiniCalendar announcementDates={announcementDates} />
      </div>

      <div>
        <AnimatePresence>
          {error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="mb-3 flex items-center gap-2 rounded-xl border border-[#F6FEE8] bg-[#F6FEE8] px-4 py-3 text-sm text-[#5D900F] dark:border-[#48700B]/40 dark:bg-[#48700B]/20 dark:text-[#A1F919]"
            >
              <AlertCircle size={14} className="shrink-0" />{error}
            </motion.div>
          )}
        </AnimatePresence>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800"
                style={{ animationDelay: `${i * 70}ms` }} />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-100 bg-white py-24 text-center dark:border-slate-700/50 dark:bg-[#1E293B]">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
              <Bell size={22} className="text-primary" />
            </div>
            <p className="font-bold text-slate-600 dark:text-slate-300">Belum ada pengumuman</p>
            <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">Pengumuman akan muncul di sini</p>
            {canManage && (
              <motion.button
                onClick={() => { setEditItem(null); setModalOpen(true); }}
                whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                className="mt-5 flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white"
              >
                <Plus size={14} /> Buat Pertama
              </motion.button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {sorted.map((p, idx) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.04 }}
              >
                <AccordionCard
                  p={p}
                  isOpen={openSlug === p.slug}
                  detail={detailCache[p.slug] ?? null}
                  detailLoading={loadingSlug === p.slug}
                  canManage={canManage}
                  currentUserId={currentUserId}
                  onToggle={() => handleToggle(p.slug)}
                  onEdit={() => { setEditItem(p); setModalOpen(true); }}
                  onDelete={() => handleDelete(p)}
                  onPin={() => handleTogglePin(p)}
                />
              </motion.div>
            ))}
          </div>
        )}
      </div>

      </div>

      <AppMobileFrame eyebrow="Informasi" title="Pengumuman" backHref={dashboardHref} legacyBodyClass="space-y-4">
        {appMode ? (
          <>
          {canManage && (
            <motion.button
              onClick={() => { setEditItem(null); setModalOpen(true); }}
              whileTap={{ scale: 0.97 }}
              className="flex w-full items-center justify-center gap-2 rounded-full py-4 text-base font-bold text-white"
              style={{ background: "#D7263D", boxShadow: "0 10px 24px -8px rgba(215,38,61,0.7)" }}>
              <Plus size={18} /> Buat Pengumuman
            </motion.button>
          )}

          {error && (
            <p className="rounded-2xl px-4 py-3 text-sm font-semibold" style={{ background: "#FDECEE", color: "#D7263D" }}>{error}</p>
          )}

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-24 animate-pulse rounded-3xl bg-slate-100 dark:bg-slate-800" />
              ))}
            </div>
          ) : sorted.length === 0 ? (
            <AppEmpty icon={Bell} title="Belum ada pengumuman" desc="Pengumuman akan muncul di sini" />
          ) : (
            <ul className="space-y-3">
              {sorted.map((p, idx) => (
                <li key={p.id}>
                  <AppCard onClick={() => setAppSlug(p.slug)} className="flex items-center gap-4">
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl" style={icon3dStyle(toneAt(idx))}>
                      <Megaphone size={26} color="#fff" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <span className="rounded-full px-2 py-0.5" style={{ background: "#FDECEE", color: "#D7263D" }}>{p.kategori}</span>
                        {p.isPinned && <span className="flex items-center gap-0.5"><Pin size={10} /> Disematkan</span>}
                        {p.prioritas === "MENDESAK" && <span className="font-bold" style={{ color: "#D7263D" }}>Mendesak</span>}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[15px] font-bold leading-snug text-slate-900 dark:text-white">{p.judul}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="truncate">{p.author.nama}</span><span>•</span>
                        <span className="shrink-0">{timeAgoShared(p.createdAt)}</span><span>•</span>
                        <span className="flex shrink-0 items-center gap-0.5"><MessageCircle size={10} />{p._count.komentar}</span>
                      </p>
                    </div>
                    <ChevronRight size={18} className="shrink-0 text-slate-300" />
                  </AppCard>
                </li>
              ))}
            </ul>
          )}

          <AnimatePresence>
            {appSlug && (
              <PengumumanDetailModal
                key={appSlug}
                slug={appSlug}
                canManage={canManage}
                currentUserId={currentUserId}
                onClose={() => setAppSlug(null)}
                onDeleted={(id) => setList((prev) => prev.filter((x) => x.id !== id))}
                onPinChanged={(id, isPinned) => setList((prev) => prev.map((x) => (x.id === id ? { ...x, isPinned } : x)))}
              />
            )}
          </AnimatePresence>
          </>
        ) : (
          <>

        {canManage && (
          <motion.button
            onClick={() => { setEditItem(null); setModalOpen(true); }}
            whileTap={{ scale: 0.97 }}
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl py-3 text-sm font-bold text-white shadow-md"
            style={{ background: "#D7263D" }}>
            <Plus size={16} /> Buat Pengumuman
          </motion.button>
        )}

        <AnimatePresence>
          {error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex items-center gap-2 rounded-xl border border-[#F6FEE8] bg-[#F6FEE8] px-4 py-3 text-sm text-[#5D900F] dark:border-[#48700B]/40 dark:bg-[#48700B]/20 dark:text-[#A1F919]">
              <AlertCircle size={14} className="shrink-0" />{error}
            </motion.div>
          )}
        </AnimatePresence>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl bg-white/60 dark:bg-slate-800/60"
                style={{ animationDelay: `${i * 70}ms` }} />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white px-6 py-16 text-center shadow-[0_2px_8px_rgba(0,0,0,0.05)] dark:bg-[#1E293B]">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full" style={{ backgroundColor: "#D7263D18" }}>
              <Bell size={24} style={{ color: "#D7263D" }} />
            </div>
            <p className="font-bold text-slate-600 dark:text-slate-300">Belum ada pengumuman</p>
            <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">Pengumuman akan muncul di sini</p>
            {canManage && (
              <motion.button
                onClick={() => { setEditItem(null); setModalOpen(true); }}
                whileTap={{ scale: 0.97 }}
                className="mt-5 flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
                style={{ background: "#D7263D" }}>
                <Plus size={14} /> Buat Pertama
              </motion.button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {sorted.map((p, idx) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.04 }}
              >
                <AccordionCard
                  p={p}
                  isOpen={openSlug === p.slug}
                  detail={detailCache[p.slug] ?? null}
                  detailLoading={loadingSlug === p.slug}
                  canManage={canManage}
                  currentUserId={currentUserId}
                  onToggle={() => handleToggle(p.slug)}
                  onEdit={() => { setEditItem(p); setModalOpen(true); }}
                  onDelete={() => handleDelete(p)}
                  onPin={() => handleTogglePin(p)}
                />
              </motion.div>
            ))}
          </div>
        )}
          </>
        )}
      </AppMobileFrame>

      <PengumumanFormModal
        open={modalOpen}
        pengumuman={editItem}
        onClose={() => setModalOpen(false)}
        onSaved={(saved) => {
          if (editItem) {
            setList((prev) => prev.map((x) => (x.id === saved.id ? saved : x)));
          } else {
            setList((prev) => [saved, ...prev]);
          }
          setModalOpen(false);
        }}
      />
    </div>
  );
}
