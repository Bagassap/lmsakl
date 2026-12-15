"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useRouter, usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle, Bell, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock, Loader2,
  MessageCircle, Pencil, Pin, PinOff, Plus, Search, Trash2,
} from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import type { PengumumanItem } from "./PengumumanFormModal";
import { PengumumanFormModal } from "./PengumumanFormModal";
import type { KomentarItem } from "./KomentarSection";
import { KomentarSection } from "./KomentarSection";
import { Avatar } from "@/components/shared/Avatar";
import { AppMobileFrame } from "@/components/app/AppUI";
import { KartuSamping, PanelDesktopShell, PilihanSelect } from "@/components/shared/PanelDesktop";
import { PilMapel, GRADIEN_APP } from "@/components/materi/AppMateriTugasUI";
import { namaOrang } from "@/lib/nama";
import { BarisBerkasApp, DriveBerkasModal, KartuBerkasPenting } from "./BerkasPenting";
import { inisial, warnaInisial } from "@/lib/inisial";
import {
  ChipKategori, ChipPrioritas, ChipSemat, KATEGORI_PENGUMUMAN, KotakKategori, gayaKategori, waktuLalu,
} from "./gayaPengumuman";

type PengumumanDetail = PengumumanItem & { komentar: KomentarItem[] };
type FilterPrioritas = "" | "NORMAL" | "PENTING" | "MENDESAK";
type FilterStatus = "" | "semat" | "biasa";

const MONTH_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DAY_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function jakartaYMDParts(d: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { year: get("year"), month: get("month") - 1, date: get("day") };
}
function jakartaYMD(iso: string): string {
  const { year, month, date } = jakartaYMDParts(new Date(iso));
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(date).padStart(2, "0")}`;
}

function KalenderPengumuman({ tanggal }: { tanggal: Set<string> }) {
  const today = jakartaYMDParts(new Date());
  const [view, setView] = useState(new Date(today.year, today.month, 1));
  const year = view.getFullYear();
  const month = view.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <KartuSamping judul={`${MONTH_ID[month]} ${year}`} ikon={<CalendarDays size={18} className="text-[#2962FF]" />}
      aksi={
        <div className="flex items-center gap-1">
          <button type="button" data-keep-style onClick={() => setView(new Date(year, month - 1, 1))} aria-label="Bulan sebelumnya"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-[#2962FF]/10 hover:text-[#1745B0] dark:bg-slate-700 dark:text-slate-300">
            <ChevronLeft size={15} />
          </button>
          <button type="button" data-keep-style onClick={() => setView(new Date(year, month + 1, 1))} aria-label="Bulan berikutnya"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-[#2962FF]/10 hover:text-[#1745B0] dark:bg-slate-700 dark:text-slate-300">
            <ChevronRight size={15} />
          </button>
        </div>
      }>
      <div className="mt-4 grid grid-cols-7 gap-y-1">
        {DAY_ID.map((d) => <div key={d} className="pb-1 text-center text-[10px] font-bold text-slate-400">{d}</div>)}
        {cells.map((d, i) => {
          if (d === null) return <div key={i} />;
          const kunci = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const hariIni = d === today.date && month === today.month && year === today.year;
          const ada = tanggal.has(kunci);
          return (
            <div key={i} className="flex justify-center">
              <span className={`relative flex h-8 w-8 items-center justify-center rounded-xl text-xs font-semibold ${hariIni ? "font-extrabold text-white" : ada ? "bg-[#2962FF]/10 font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]" : "text-slate-600 dark:text-slate-300"}`}
                style={hariIni ? { background: GRADIEN_APP } : undefined}>
                {d}
                {ada && <span className={`absolute bottom-1 h-1 w-1 rounded-full ${hariIni ? "bg-white" : "bg-[#2962FF]"}`} />}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-4 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded" style={{ background: GRADIEN_APP }} />Hari ini</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#2962FF]/20" />Ada pengumuman</span>
      </div>
    </KartuSamping>
  );
}

function TombolBulat({ judul, onClick, warna, children }: { judul: string; onClick: () => void; warna: string; children: React.ReactNode }) {
  return (
    <button type="button" data-keep-style title={judul} aria-label={judul} onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:brightness-95"
      style={{ background: `${warna}1A`, color: warna }}>
      {children}
    </button>
  );
}

function ItemDesktop({ p, isOpen, detail, detailLoading, canManage, currentUserId, onToggle, onEdit, onDelete, onPin }: {
  p: PengumumanItem; isOpen: boolean; detail: PengumumanDetail | null; detailLoading: boolean; canManage: boolean; currentUserId: string;
  onToggle: () => void; onEdit: () => void; onDelete: () => void; onPin: () => void;
}) {
  const g = gayaKategori(p.kategori);
  const penulis = namaOrang(p.author.nama);
  return (
    <div className={`overflow-hidden rounded-2xl transition-shadow ${isOpen ? "bg-white shadow-[0_10px_30px_-16px_rgba(46,16,101,0.45)] ring-1 ring-[#2962FF]/15 dark:bg-slate-800" : "bg-slate-50 hover:bg-slate-100/70 dark:bg-slate-900/40 dark:hover:bg-slate-900/70"}`}>
      <div role="button" tabIndex={0} onClick={onToggle} onKeyDown={(e) => { if (e.key === "Enter") onToggle(); }}
        className="flex w-full cursor-pointer items-center gap-3.5 p-3.5 text-left">
        <KotakKategori kategori={p.kategori} />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-1 text-sm font-extrabold text-slate-900 dark:text-white">{p.judul}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <ChipKategori kategori={p.kategori} />
            <ChipPrioritas prioritas={p.prioritas} />
            {p.isPinned && <ChipSemat />}
          </div>
        </div>
        <div className="hidden min-w-0 items-center gap-2 xl:flex">
          <Avatar src={p.author.fotoProfil} nama={p.author.nama} sizePx={28} fallbackBg={warnaInisial(penulis)} textClassName="text-[10px] font-bold" />
          <div className="min-w-0 max-w-[150px]">
            <p className="truncate text-xs font-bold text-slate-700 dark:text-slate-200">{penulis}</p>
            <p className="flex items-center gap-1 text-[10.5px] font-medium text-slate-500 dark:text-slate-400"><Clock size={10} />{waktuLalu(p.createdAt)}</p>
          </div>
        </div>
        <span className="hidden shrink-0 items-center gap-1 rounded-full bg-[#3B82F6]/10 px-2 py-1 text-[11px] font-bold text-[#2563EB] dark:bg-[#3B82F6]/20 dark:text-[#93C5FD] lg:inline-flex">
          <MessageCircle size={11} />{p._count.komentar}
        </span>
        {canManage && (
          <div className="flex shrink-0 items-center gap-1">
            <TombolBulat judul={p.isPinned ? "Lepas sematan" : "Sematkan"} onClick={onPin} warna="#2962FF">{p.isPinned ? <PinOff size={14} /> : <Pin size={14} />}</TombolBulat>
            <TombolBulat judul="Edit" onClick={onEdit} warna="#0EA5E9"><Pencil size={14} /></TombolBulat>
            <TombolBulat judul="Hapus" onClick={onDelete} warna="#DC2626"><Trash2 size={14} /></TombolBulat>
          </div>
        )}
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform duration-300 ${isOpen ? "rotate-180 text-white" : "bg-white text-slate-500 shadow-sm dark:bg-slate-800 dark:text-slate-300"}`}
          style={isOpen ? { background: GRADIEN_APP } : undefined}>
          <ChevronDown size={15} />
        </span>
      </div>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div key="isi" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.04, 0.62, 0.23, 0.98] }} className="overflow-hidden">
            <div className="px-4 pb-4">
              <div className="rounded-2xl p-4" style={{ background: `${g.warna}0D` }}>
                <div className="mb-3 flex items-center gap-2.5">
                  <Avatar src={p.author.fotoProfil} nama={p.author.nama} sizePx={32} fallbackBg={warnaInisial(penulis)} textClassName="text-[10px] font-bold" />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-extrabold text-slate-900 dark:text-white">{penulis}</p>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {p.author.role === "ADMIN" ? "Admin" : "Guru"} · {new Date(p.createdAt).toLocaleString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })}
                    </p>
                  </div>
                </div>
                <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-200">{p.konten}</p>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3B82F6]/10 text-[#2563EB] dark:bg-[#3B82F6]/20 dark:text-[#93C5FD]"><MessageCircle size={14} /></span>
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">Ruang Diskusi</p>
                {detail && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                    {detail.komentar.reduce((s, k) => s + 1 + (k.replies?.length ?? 0), 0)} pesan
                  </span>
                )}
              </div>
              <div className="mt-3">
                {detailLoading ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-slate-400"><Loader2 size={16} className="animate-spin text-[#2962FF]" /> Memuat diskusi…</div>
                ) : detail ? (
                  <KomentarSection initialKomentar={detail.komentar} pengumumanId={detail.id} currentUserId={currentUserId} canManage={canManage} />
                ) : (
                  <p className="py-6 text-center text-xs text-slate-400">Gagal memuat diskusi</p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function KartuSematApp({ p, onOpen }: { p: PengumumanItem; onOpen: () => void }) {
  const g = gayaKategori(p.kategori);
  return (
    <motion.button type="button" whileTap={{ scale: 0.97 }} onClick={onOpen}
      className="w-56 shrink-0 overflow-hidden rounded-3xl bg-white text-left shadow-[0_8px_22px_-12px_rgba(15,23,42,0.35)] dark:bg-[#1E293B]">
      <div className="relative flex h-20 items-end overflow-hidden p-3" style={{ background: `linear-gradient(135deg, ${g.warna}33 0%, ${g.warna}14 100%)` }}>
        <span className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full" style={{ background: `${g.warna}1F` }} />
        <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-sm dark:bg-slate-900" style={{ color: g.warna }}>
          <g.icon size={19} />
        </span>
        <span className="relative ml-auto flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold shadow-sm dark:bg-slate-900" style={{ color: g.warna }}>
          <Pin size={10} />{p.kategori}
        </span>
      </div>
      <div className="p-3">
        <p className="line-clamp-2 min-h-9 text-[13px] font-bold leading-snug text-slate-900 dark:text-white">{p.judul}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <ChipPrioritas prioritas={p.prioritas} />
          <span className="inline-flex items-center gap-1 rounded-md bg-[#22A06B]/10 px-1.5 py-0.5 text-[10.5px] font-bold text-[#15803D] dark:bg-[#22A06B]/20 dark:text-[#86EFAC]">
            <Clock size={10} />{waktuLalu(p.createdAt)}
          </span>
        </div>
      </div>
    </motion.button>
  );
}

function BarisApp({ p, onOpen }: { p: PengumumanItem; onOpen: () => void }) {
  const penulis = namaOrang(p.author.nama);
  const w = warnaInisial(penulis);
  return (
    <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={onOpen}
      className="flex w-full items-start gap-3 rounded-3xl bg-white p-3 text-left shadow-[0_4px_16px_-8px_rgba(15,23,42,0.18)] dark:bg-[#1E293B]">
      <KotakKategori kategori={p.kategori} ukuran="h-12 w-12" ikon={20} />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-bold leading-snug text-slate-900 dark:text-white">{p.judul}</p>
        <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{penulis} · {waktuLalu(p.createdAt)}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <ChipKategori kategori={p.kategori} />
          <ChipPrioritas prioritas={p.prioritas} />
          {p.isPinned && <ChipSemat />}
          <span className="inline-flex items-center gap-1 rounded-md bg-[#3B82F6]/10 px-1.5 py-0.5 text-[10.5px] font-bold text-[#2563EB] dark:bg-[#3B82F6]/20 dark:text-[#93C5FD]">
            <MessageCircle size={10} />{p._count.komentar}
          </span>
        </div>
      </div>
      <span title={penulis} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold" style={{ background: `${w}1F`, color: w }}>
        {inisial(penulis)}
      </span>
    </motion.button>
  );
}

export function PengumumanListPage({ canManage }: { canManage: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const dashboardHref = pathname.startsWith("/guru/") ? "/guru/dashboard" : pathname.startsWith("/admin/") ? "/admin/dashboard" : "/siswa/dashboard";
  const toast = useToast();
  const [list, setList] = useState<PengumumanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<PengumumanItem | null>(null);
  const [error, setError] = useState("");
  const [currentUserId, setCurrentUserId] = useState("");

  const [cari, setCari] = useState("");
  const [kategori, setKategori] = useState("");
  const [prioritas, setPrioritas] = useState<FilterPrioritas>("");
  const [status, setStatus] = useState<FilterStatus>("");

  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [detailCache, setDetailCache] = useState<Record<string, PengumumanDetail>>({});
  const [loadingSlug, setLoadingSlug] = useState<string | null>(null);
  const autoOpenDone = useRef(false);
  const [drive, setDrive] = useState<{ folder?: string } | null>(null);
  const [versiBerkas, setVersiBerkas] = useState(0);

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/pengumuman");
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
      const first = [...arr].sort((a, b) => (a.isPinned !== b.isPinned ? (a.isPinned ? -1 : 1) : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()))[0];
      setOpenSlug(first.slug);
      fetchDetail(first.slug);
    });
  }, []);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setCurrentUserId(d?.id ?? "")).catch(() => {});
  }, []);

  function handleToggle(slug: string) {
    if (openSlug === slug) setOpenSlug(null);
    else { setOpenSlug(slug); fetchDetail(slug); }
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
      setDetailCache((prev) => (prev[p.slug] ? { ...prev, [p.slug]: { ...prev[p.slug], isPinned: !p.isPinned } } : prev));
    }
  }

  const sorted = useMemo(() => [...list].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  }), [list]);

  const tampil = sorted
    .filter((p) => (kategori ? p.kategori === kategori : true))
    .filter((p) => (prioritas ? p.prioritas === prioritas : true))
    .filter((p) => (status === "semat" ? p.isPinned : status === "biasa" ? !p.isPinned : true))
    .filter((p) => {
      const q = cari.trim().toLowerCase();
      return q ? p.judul.toLowerCase().includes(q) || p.konten.toLowerCase().includes(q) : true;
    });

  const tanggalAda = useMemo(() => new Set(list.map((p) => jakartaYMD(p.createdAt))), [list]);
  const hitung = (fn: (p: PengumumanItem) => boolean) => list.filter(fn).length;
  const mendesak = hitung((p) => p.prioritas === "MENDESAK");
  const disematkan = sorted.filter((p) => p.isPinned);

  function bukaBaru() { setEditItem(null); setModalOpen(true); }
  function bukaDetail(p: PengumumanItem) { router.push(`${pathname.replace(/\/$/, "")}/${p.slug}`); }

  const pesanError = error && (
    <div className="mx-4 mb-3 flex items-center gap-2 rounded-2xl bg-[#DC2626]/10 px-4 py-3 text-sm font-semibold text-[#B91C1C] dark:bg-[#DC2626]/20 dark:text-[#FCA5A5]">
      <AlertCircle size={15} className="shrink-0" />{error}
    </div>
  );

  const kosong = (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Bell size={24} /></span>
      <p className="font-bold text-slate-700 dark:text-slate-200">{list.length === 0 ? "Belum ada pengumuman" : "Tidak ada hasil"}</p>
      {canManage && list.length === 0 && (
        <button type="button" onClick={bukaBaru} className="mt-4 flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white" style={{ background: GRADIEN_APP }}>
          <Plus size={15} /> Buat Pengumuman
        </button>
      )}
    </div>
  );

  return (
    <div>
      <PanelDesktopShell
        judul="Pengumuman"
        aksi={canManage ? (
          <button type="button" onClick={bukaBaru}
            className="flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white shadow-[0_8px_20px_-10px_rgba(215,38,61,0.8)] transition-transform hover:-translate-y-0.5"
            style={{ background: GRADIEN_APP }}>
            <Plus size={15} /> Buat Pengumuman
          </button>
        ) : undefined}
        filter={<>
          <PilihanSelect label="Kategori" value={kategori} onChange={setKategori}
            options={[{ value: "", label: `Semua (${list.length})` }, ...KATEGORI_PENGUMUMAN.map((k) => ({ value: k, label: `${k} (${hitung((p) => p.kategori === k)})` }))]} />
          <PilihanSelect<FilterPrioritas> label="Prioritas" value={prioritas} onChange={setPrioritas}
            options={[
              { value: "", label: "Semua" },
              { value: "NORMAL", label: `Normal (${hitung((p) => p.prioritas === "NORMAL")})` },
              { value: "PENTING", label: `Penting (${hitung((p) => p.prioritas === "PENTING")})` },
              { value: "MENDESAK", label: `Mendesak (${mendesak})` },
            ]} />
          <PilihanSelect<FilterStatus> label="Status" value={status} onChange={setStatus}
            options={[{ value: "", label: "Semua" }, { value: "semat", label: `Disematkan (${disematkan.length})` }, { value: "biasa", label: "Tidak disematkan" }]} />
        </>}
        judulData="Daftar Pengumuman"
        jumlah={tampil.length}
        cari={cari}
        onCari={setCari}
        placeholderCari="Cari judul atau isi..."
        pemberitahuan={pesanError}
        tabel={
          loading ? (
            <div className="space-y-3 px-4 pb-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-700/50" />)}</div>
          ) : tampil.length === 0 ? kosong : (
            <div className="space-y-2.5 px-4 pb-4">
              {tampil.map((p) => (
                <ItemDesktop key={p.id} p={p} isOpen={openSlug === p.slug} detail={detailCache[p.slug] ?? null} detailLoading={loadingSlug === p.slug}
                  canManage={canManage} currentUserId={currentUserId} onToggle={() => handleToggle(p.slug)}
                  onEdit={() => { setEditItem(p); setModalOpen(true); }} onDelete={() => handleDelete(p)} onPin={() => handleTogglePin(p)} />
              ))}
            </div>
          )
        }
        samping={<>
          <KalenderPengumuman tanggal={tanggalAda} />
          <KartuBerkasPenting versi={versiBerkas} onBuka={(folder) => setDrive({ folder })} />
        </>}
      />

      <AppMobileFrame eyebrow="Informasi" title="Pengumuman" backHref={dashboardHref}>
        {canManage && (
          <motion.button type="button" onClick={bukaBaru} whileTap={{ scale: 0.97 }}
            className="flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(215,38,61,0.8)]"
            style={{ background: GRADIEN_APP }}>
            <Plus size={17} /> Buat Pengumuman
          </motion.button>
        )}

        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari pengumuman..." aria-label="Cari pengumuman"
            className="w-full rounded-xl bg-slate-100 py-3.5 pl-11 pr-4 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-[#D7263D]/30 dark:bg-slate-800 dark:text-slate-200" />
        </div>

        <BarisBerkasApp versi={versiBerkas} onBuka={() => setDrive({})} />

        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <PilMapel aktif={kategori === ""} onClick={() => setKategori("")}>Semua</PilMapel>
          {KATEGORI_PENGUMUMAN.map((k) => <PilMapel key={k} aktif={kategori === k} onClick={() => setKategori(k)}>{k}</PilMapel>)}
        </div>

        {error && (
          <p className="flex items-center gap-2 rounded-2xl bg-[#DC2626]/10 px-4 py-3 text-sm font-semibold text-[#B91C1C] dark:bg-[#DC2626]/20 dark:text-[#FCA5A5]">
            <AlertCircle size={15} className="shrink-0" />{error}
          </p>
        )}

        {loading ? (
          <div className="space-y-3">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-3xl bg-slate-100 dark:bg-slate-800" />)}</div>
        ) : tampil.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-[#1E293B]">{kosong}</div>
        ) : (
          <>
            {!cari.trim() && tampil.some((p) => p.isPinned) && (
              <section>
                <h2 className="mb-3 text-[15px] font-extrabold text-slate-900 dark:text-white">Disematkan</h2>
                <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {tampil.filter((p) => p.isPinned).map((p) => <KartuSematApp key={p.id} p={p} onOpen={() => bukaDetail(p)} />)}
                </div>
              </section>
            )}
            <section>
              <h2 className="mb-3 text-[15px] font-extrabold text-slate-900 dark:text-white">Semua Pengumuman</h2>
              <ul className="space-y-3">
                {tampil.map((p) => <li key={p.id}><BarisApp p={p} onOpen={() => bukaDetail(p)} /></li>)}
              </ul>
            </section>
          </>
        )}
      </AppMobileFrame>

      {drive && (
        <DriveBerkasModal folderAwal={drive.folder} onClose={() => setDrive(null)} onBerubah={() => setVersiBerkas((v) => v + 1)} />
      )}

      <PengumumanFormModal
        open={modalOpen}
        pengumuman={editItem}
        onClose={() => setModalOpen(false)}
        onSaved={(saved) => {
          if (editItem) setList((prev) => prev.map((x) => (x.id === saved.id ? saved : x)));
          else setList((prev) => [saved, ...prev]);
          setModalOpen(false);
        }}
      />
    </div>
  );
}
