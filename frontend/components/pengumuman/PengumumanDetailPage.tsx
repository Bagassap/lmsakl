"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pin, PinOff, AlertCircle, Megaphone, MessageCircle, Pencil, Trash2, Loader2 } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { PengumumanFormModal } from "./PengumumanFormModal";
import { KomentarSection } from "./KomentarSection";
import type { PengumumanItem } from "./PengumumanFormModal";
import type { KomentarItem } from "./KomentarSection";
import { Avatar } from "@/components/shared/Avatar";
import { namaOrang } from "@/lib/nama";
import { warnaInisial } from "@/lib/inisial";
import { GRADIEN_APP } from "@/components/materi/AppMateriTugasUI";
import { gayaKategori } from "./gayaPengumuman";

type PengumumanDetail = PengumumanItem & { komentar: KomentarItem[] };

function formatDate(iso: string) {
  return `${new Date(iso).toLocaleDateString("id-ID", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
    hourCycle: "h23", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta",
  })} WIB`;
}

export function PengumumanDetailPage({
  slug, role, currentUserId,
}: {
  slug: string;
  role: "ADMIN" | "GURU" | "SISWA";
  currentUserId: string;
}) {
  const toast = useToast();
  const router = useRouter();
  const canManage = role === "ADMIN";
  const back = `/${role.toLowerCase()}/pengumuman`;
  const [p, setP] = useState<PengumumanDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pinning, setPinning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    try {
      const res = await fetch(`/api/pengumuman/${slug}`);
      if (!res.ok) { setNotFound(true); return; }
      setP(await res.json());
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => { load(); }, [load]);

  async function hapus() {
    if (!p || !await toast.confirm("Hapus pengumuman?", `"${p.judul}" akan dihapus permanen.`)) return;
    setDeleting(true);
    await fetch(`/api/pengumuman/${p.id}`, { method: "DELETE" });
    router.replace(back);
  }

  async function sematkan() {
    if (!p) return;
    setPinning(true);
    const res = await fetch(`/api/pengumuman/${p.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPinned: !p.isPinned }),
    });
    if (res.ok) {
      const u = await res.json();
      setP((x) => (x ? { ...x, isPinned: u.isPinned } : x));
    }
    setPinning(false);
  }

  const g = gayaKategori(p?.kategori ?? "Lainnya");
  const jumlahPesan = p ? p.komentar.reduce((n, k) => n + 1 + (k.replies?.length ?? 0), 0) : 0;
  const tombolHero = "flex h-10 w-10 items-center justify-center rounded-2xl text-white transition-transform active:scale-95 disabled:opacity-60";
  const latarHero = { background: "rgba(255,255,255,0.16)" };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 pb-6">
      <div className="relative overflow-hidden rounded-3xl p-5 text-white shadow-[0_16px_36px_-18px_rgba(215,38,61,0.8)]" style={{ background: GRADIEN_APP }}>
        <span className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
        <span className="pointer-events-none absolute -bottom-16 left-10 h-36 w-36 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }} />
        <div className="relative flex items-center gap-2">
          <button type="button" onClick={() => router.push(back)} aria-label="Kembali" className={tombolHero} style={latarHero}>
            <ArrowLeft size={18} />
          </button>
          <span className="flex-1" />
          {canManage && p && (
            <>
              <button type="button" onClick={() => setEditOpen(true)} aria-label="Edit" title="Edit" className={tombolHero} style={latarHero}><Pencil size={16} /></button>
              <button type="button" onClick={sematkan} disabled={pinning} aria-label={p.isPinned ? "Lepas sematan" : "Sematkan"} title={p.isPinned ? "Lepas sematan" : "Sematkan"} className={tombolHero} style={latarHero}>
                {pinning ? <Loader2 size={16} className="animate-spin" /> : p.isPinned ? <PinOff size={16} /> : <Pin size={16} />}
              </button>
              <button type="button" onClick={hapus} disabled={deleting} aria-label="Hapus" title="Hapus" className={tombolHero} style={latarHero}>
                {deleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
              </button>
            </>
          )}
        </div>

        {loading ? (
          <div className="relative mt-5 space-y-2">
            <div className="h-6 w-3/4 animate-pulse rounded-lg" style={latarHero} />
            <div className="h-4 w-1/2 animate-pulse rounded-lg" style={latarHero} />
          </div>
        ) : p ? (
          <div className="relative mt-5 flex items-start gap-3.5">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl" style={{ background: "rgba(255,255,255,0.18)" }}>
              <g.icon size={26} />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-extrabold leading-snug lg:text-xl">{p.judul}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="rounded-full px-2.5 py-1 text-[11px] font-bold" style={latarHero}>{p.kategori}</span>
                {p.isPinned && <span className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold" style={latarHero}><Pin size={11} />Disematkan</span>}
                {(p.prioritas === "PENTING" || p.prioritas === "MENDESAK") && (
                  <span className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>
                    <AlertCircle size={11} />{p.prioritas === "MENDESAK" ? "Mendesak" : "Penting"}
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          <p className="relative mt-5 text-lg font-extrabold">Pengumuman</p>
        )}
      </div>

      {!loading && notFound && (
        <div className="flex flex-col items-center rounded-3xl bg-white py-16 text-center shadow-sm dark:bg-slate-800">
          <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Megaphone size={24} /></span>
          <p className="font-bold text-slate-700 dark:text-slate-200">Pengumuman tidak ditemukan</p>
        </div>
      )}

      {loading && <div className="h-40 animate-pulse rounded-3xl bg-slate-100 dark:bg-slate-800" />}

      {!loading && p && (
        <>
          <article className="rounded-3xl bg-white p-5 shadow-[0_4px_18px_-10px_rgba(15,23,42,0.25)] dark:bg-slate-800">
            <div className="flex items-center gap-3">
              <Avatar src={p.author.fotoProfil} nama={p.author.nama} sizePx={40} fallbackBg={warnaInisial(namaOrang(p.author.nama))} textClassName="text-xs font-bold" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">{namaOrang(p.author.nama)}</p>
                <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{p.author.role === "ADMIN" ? "Admin" : "Guru"} · {formatDate(p.createdAt)}</p>
              </div>
            </div>
            <div className="mt-4 rounded-2xl p-4" style={{ background: `${g.warna}0D` }}>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">{p.konten}</p>
            </div>
          </article>

          <section className="rounded-3xl bg-white p-5 shadow-[0_4px_18px_-10px_rgba(15,23,42,0.25)] dark:bg-slate-800">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#3B82F6]/10 text-[#2563EB] dark:bg-[#3B82F6]/20 dark:text-[#93C5FD]"><MessageCircle size={15} /></span>
              <h2 className="flex-1 text-sm font-extrabold text-slate-900 dark:text-white">Ruang Diskusi</h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-300">{jumlahPesan} pesan</span>
            </div>
            <KomentarSection
              initialKomentar={p.komentar}
              pengumumanId={p.id}
              currentUserId={currentUserId}
              canManage={canManage}
            />
          </section>
        </>
      )}

      <PengumumanFormModal
        open={editOpen}
        pengumuman={p}
        onClose={() => setEditOpen(false)}
        onSaved={(saved) => { setP((x) => (x ? { ...x, ...saved } : x)); setEditOpen(false); }}
      />
    </div>
  );
}
