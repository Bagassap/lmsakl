"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  BookOpen, ClipboardCheck, Megaphone, GraduationCap, FileText,
  ClipboardList, Clock, CheckCircle2, UserCircle, Bell,
} from "lucide-react";
import { AppAksiCepat, AppBanner, AppGridMenu, AppHomeHero, type AksiHome } from "@/components/app/AppHomeUI";
import { icon3dStyle, TONE_ORDER } from "@/components/shared/Icon3D";
import { formatTgl, isTugasActive, type TugasItem } from "@/components/tugas/types";
import type { MateriItem } from "@/components/materi/MateriFormModal";
import { useSiswaFitur } from "@/components/dashboard/useDashboardMenu";

const ACCENT = "#D7263D";
const ACCENT_RED = "#D7263D";
const MAX_ITEMS = 5;

type Tab = "materi" | "tugas";

function relDeadline(deadline: string) {
  const ms = new Date(deadline).getTime() - Date.now();
  if (ms <= 0) return "Berakhir";
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 24) return `${Math.max(hours, 1)} jam lagi`;
  return `${Math.floor(hours / 24)} hari lagi`;
}

function MetaIcon({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md" style={{ background: "#F1F5F9", color }}>
      {children}
    </span>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-4">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex animate-pulse items-center gap-4">
          <div className="h-16 w-16 shrink-0 rounded-2xl bg-slate-200 dark:bg-slate-700" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="h-4 w-4/5 rounded bg-slate-200 dark:bg-slate-700" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SiswaAppHome({ nama }: { nama: string }) {
  const fitur = useSiswaFitur();
  const [tab, setTab] = useState<Tab>("materi");
  const [materi, setMateri] = useState<MateriItem[] | null>(null);
  const [tugas, setTugas] = useState<TugasItem[] | null>(null);

  useEffect(() => {
    fetch("/api/materi").then((r) => r.json()).then((d) => setMateri(Array.isArray(d) ? d : [])).catch(() => setMateri([]));
    fetch("/api/tugas").then((r) => r.json()).then((d) => setTugas(Array.isArray(d) ? d : [])).catch(() => setTugas([]));
  }, []);

  const materiList = useMemo(
    () => [...(materi ?? [])].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
    [materi],
  );
  const tugasList = useMemo(() => {
    const all = tugas ?? [];
    const aktif = all.filter(isTugasActive).sort((a, b) => +new Date(a.deadline) - +new Date(b.deadline));
    const lewat = all.filter((t) => !isTugasActive(t)).sort((a, b) => +new Date(b.deadline) - +new Date(a.deadline));
    return [...aktif, ...lewat];
  }, [tugas]);

  const loading = tab === "materi" ? materi === null : tugas === null;

  const aksi: AksiHome[] = [
    { href: fitur.absensiHref, label: "Absensi", icon: ClipboardCheck, warna: "#22A06B" },
    { href: "/siswa/pengumuman", label: "Pengumuman", icon: Megaphone, warna: "#D97706" },
    { href: fitur.magangHref, label: "PKL", icon: GraduationCap, warna: "#0EA5E9" },
    { href: fitur.ukkHref, label: "UKK", icon: FileText, warna: "#2962FF" },
  ];
  const menu: AksiHome[] = [
    { href: "/siswa/materi", label: "Materi", icon: BookOpen, warna: "#2962FF" },
    { href: "/siswa/materi?tab=tugas", label: "Tugas", icon: ClipboardList, warna: "#EC4899" },
    { href: "/siswa/profil", label: "Profil", icon: UserCircle, warna: "#0EA5E9" },
    { href: "/siswa/notifikasi", label: "Notifikasi", icon: Bell, warna: "#D97706" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <AppHomeHero nama={nama} />
        <AppAksiCepat items={aksi} />
      </div>

      <AppGridMenu judul="Menu Belajar" items={menu} lainnyaHref="/siswa/menu" />

      <AppBanner judul="Materi Terbaru" href="/siswa/materi" kosong={materi === null ? "Memuat materi..." : "Belum ada materi"}
        items={materiList.slice(0, 5).map((m) => ({ key: m.id, judul: m.judul, teks: m.mapel, aksi: "Pelajari", href: `/siswa/materi/${m.id}` }))} />

      <section>
        <h2 className="text-[15px] font-extrabold text-slate-900 dark:text-white">Materi &amp; Tugas</h2>

        <div className="mt-4 flex gap-7 border-b border-slate-200 dark:border-slate-700/60">
          {([["materi", "Materi"], ["tugas", "Tugas"]] as const).map(([key, label]) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className="relative pb-3 text-[15px] font-semibold transition-colors"
                style={{ color: active ? ACCENT : "#64748b" }}
              >
                {label}
                {active && (
                  <motion.span layoutId="app-home-tab" className="absolute inset-x-0 -bottom-px h-0.5 rounded-xl" style={{ background: "#D7263D" }} />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-5">
          {loading ? (
            <ListSkeleton />
          ) : tab === "materi" ? (
            materiList.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">Belum ada materi</p>
            ) : (
              <ul className="space-y-5">
                {materiList.slice(0, MAX_ITEMS).map((m, i) => (
                  <li key={m.id}>
                    <Link href={`/siswa/materi/${m.id}`} className="flex items-center gap-4 active:opacity-70">
                      <span
                        className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl"
                        style={icon3dStyle(TONE_ORDER[i % TONE_ORDER.length])}
                      >
                        <BookOpen size={26} color="#fff" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <MetaIcon color={ACCENT_RED}><FileText size={11} /></MetaIcon>
                            <span className="truncate">{m.mapel}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <MetaIcon color="#D97706"><Clock size={11} /></MetaIcon>
                            {formatTgl(m.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-base font-bold leading-snug text-slate-900 dark:text-white">{m.judul}</p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )
          ) : tugasList.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">Belum ada tugas</p>
          ) : (
            <ul className="space-y-5">
              {tugasList.slice(0, MAX_ITEMS).map((t, i) => {
                const terkumpul = (t.submisi?.length ?? 0) > 0;
                const aktif = isTugasActive(t);
                return (
                  <li key={t.id}>
                    <Link
                      href="/siswa/materi"
                      className="flex items-center gap-4 active:opacity-70"
                    >
                      <span
                        className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl"
                        style={icon3dStyle(TONE_ORDER[(i + 2) % TONE_ORDER.length])}
                      >
                        <ClipboardList size={26} color="#fff" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <MetaIcon color={ACCENT_RED}><FileText size={11} /></MetaIcon>
                            <span className="truncate">{t.mapel}</span>
                          </span>
                          {terkumpul ? (
                            <span className="flex shrink-0 items-center gap-1.5 font-semibold text-[#5D900F]">
                              <MetaIcon color="#D7263D"><CheckCircle2 size={11} /></MetaIcon>
                              Terkumpul
                            </span>
                          ) : (
                            <span className="flex shrink-0 items-center gap-1.5" style={{ color: aktif ? undefined : "#94a3b8" }}>
                              <MetaIcon color="#D97706"><Clock size={11} /></MetaIcon>
                              {relDeadline(t.deadline)}
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-base font-bold leading-snug text-slate-900 dark:text-white">{t.judul}</p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          {!loading && (tab === "materi" ? materiList : tugasList).length > MAX_ITEMS && (
            <Link href="/siswa/materi" className="mt-6 block rounded-2xl py-3 text-center text-sm font-bold" style={{ background: "#FDECEE", color: ACCENT }}>
              Lihat Semua
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
