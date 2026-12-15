"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { salamWaktu } from "@/lib/salam";
import { namaPanggilan } from "@/lib/nama";
import { motion } from "framer-motion";
import { ChevronRight, LayoutGrid, type LucideIcon } from "lucide-react";

export const APP_GRADIENT = "linear-gradient(135deg, #A61B2E 0%, #D7263D 45%, #F0566A 100%)";
const HERO_GRADIENT = "linear-gradient(180deg, #A61B2E 0%, #D7263D 50%, #C2203A 100%)";

export type AksiHome = { href: string; label: string; icon: LucideIcon; warna: string };

const SEMANGAT_SISWA = [
  "Belajar sedikit setiap hari, hasilnya besar nanti.",
  "Hari ini kesempatan baru untuk jadi lebih hebat.",
  "Terus semangat, masa depanmu sedang kamu bangun.",
  "Jangan berhenti mencoba, kamu pasti bisa!",
  "Ilmu hari ini adalah bekal untuk esok.",
  "Kerjakan yang terbaik, nikmati prosesnya.",
  "Langkah kecil yang konsisten membawa hasil besar.",
];

const SEMANGAT_PENGAJAR = [
  "Terima kasih telah menginspirasi siswa hari ini.",
  "Setiap ilmu yang dibagikan menjadi cahaya bagi mereka.",
  "Semangat mendidik, masa depan siswa ada di tangan kita.",
  "Hari yang baik untuk menebar ilmu dan kebaikan.",
  "Kesabaran hari ini adalah keberhasilan mereka esok.",
  "Terus berkarya, perjuangan Anda sangat berarti.",
  "Mari jadikan hari ini penuh makna untuk siswa.",
];

export function AppHomeHero({ nama, pengajar = false }: { nama: string; pengajar?: boolean }) {
  const [salam, setSalam] = useState("");
  const [semangat, setSemangat] = useState("");
  useEffect(() => {
    setSalam(salamWaktu());
    const daftar = pengajar ? SEMANGAT_PENGAJAR : SEMANGAT_SISWA;
    const hari = Math.floor(Date.now() / 86_400_000);
    setSemangat(daftar[hari % daftar.length]);
  }, [pengajar]);
  return (
    <div className="relative -mx-4 -mt-4 overflow-hidden px-6 pb-16 pt-6 text-center md:-mx-6 md:-mt-6" style={{ background: HERO_GRADIENT }}>
      <div className="pointer-events-none absolute -left-16 top-6 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }} />
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
      <p className="relative truncate text-[20px] font-extrabold leading-tight" style={{ color: "#FFFFFF" }}>
        <span className="font-semibold" style={{ color: "rgba(255,255,255,0.8)" }}>{salam ? `${salam}, ` : ""}</span>{namaPanggilan(nama)} 👋
      </p>
      <p className="relative mx-auto mt-1.5 max-w-xs truncate text-xs font-medium" style={{ color: "rgba(255,255,255,0.85)" }}>{semangat || " "}</p>
    </div>
  );
}

export function AppAksiCepat({ items }: { items: AksiHome[] }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
      className="relative z-10 -mt-12 grid grid-cols-4 gap-1 rounded-3xl bg-white p-3 shadow-[0_14px_30px_-12px_rgba(215,38,61,0.45)] dark:bg-[#1E293B]">
      {items.slice(0, 4).map((a) => (
        <Link key={a.href} href={a.href} className="flex flex-col items-center gap-1.5 rounded-2xl py-1.5 transition-colors active:bg-[#2962FF]/10">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
            <a.icon size={18} />
          </span>
          <span className="w-full truncate text-center text-[11px] font-semibold text-slate-600 dark:text-slate-300">{a.label}</span>
        </Link>
      ))}
    </motion.div>
  );
}

export function AppJudulBagian({ children, href, aksi = "Lihat semua" }: { children: React.ReactNode; href?: string; aksi?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[15px] font-extrabold text-slate-900 dark:text-white">{children}</h2>
      {href && <Link href={href} className="text-xs font-bold text-[#D7263D] dark:text-[#F5A3AE]">{aksi}</Link>}
    </div>
  );
}

export function AppGridMenu({ judul, items, lainnyaHref }: { judul: string; items: AksiHome[]; lainnyaHref?: string }) {
  const tampil = lainnyaHref ? [...items.slice(0, 7), { href: lainnyaHref, label: "Lainnya", icon: LayoutGrid, warna: "#2962FF" }] : items;
  return (
    <section>
      <AppJudulBagian>{judul}</AppJudulBagian>
      <div className="grid grid-cols-4 gap-x-2 gap-y-4">
        {tampil.map((a, i) => (
          <motion.div key={a.href + a.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.05 + i * 0.03 }}>
            <Link href={a.href} className="flex flex-col items-center gap-1.5 active:opacity-70">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: APP_GRADIENT, color: "#FFFFFF" }}>
                  <a.icon size={16} />
                </span>
              </span>
              <span className="w-full truncate text-center text-[11px] font-semibold text-slate-600 dark:text-slate-300">{a.label}</span>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

export type BannerHome = { key: string; judul: string; teks?: string; aksi?: string; onClick?: () => void; href?: string };

export function AppBanner({ judul, href, items, kosong }: { judul: string; href?: string; items: BannerHome[]; kosong: string }) {
  return (
    <section>
      <AppJudulBagian href={href}>{judul}</AppJudulBagian>
      {items.length === 0 ? (
        <p className="rounded-3xl bg-slate-100 px-4 py-8 text-center text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">{kosong}</p>
      ) : (
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1">
          {items.map((b, i) => {
            const isi = (
              <>
                <div className="pointer-events-none absolute -bottom-10 -right-8 h-36 w-36 rounded-full" style={{ background: "rgba(255,255,255,0.10)" }} />
                <div className="pointer-events-none absolute -right-2 top-4 h-16 w-16 rotate-12 rounded-2xl" style={{ background: "rgba(255,255,255,0.10)" }} />
                <p className="relative line-clamp-2 text-lg font-extrabold leading-snug text-white">{b.judul}</p>
                {b.teks && <p className="relative mt-1 line-clamp-1 text-xs font-medium text-white/75">{b.teks}</p>}
                <span className="relative mt-4 inline-flex w-fit items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold" style={{ background: "#FFFFFF", color: "#D7263D" }}>
                  {b.aksi ?? "Buka"} <ChevronRight size={12} />
                </span>
              </>
            );
            const cls = "relative flex w-[78%] shrink-0 snap-start flex-col overflow-hidden rounded-3xl p-5 text-left";
            const style = { background: i % 2 === 0 ? APP_GRADIENT : "linear-gradient(135deg, #1E1B4B 0%, #D7263D 100%)" };
            return b.href
              ? <Link key={b.key} href={b.href} className={cls} style={style}>{isi}</Link>
              : <button key={b.key} type="button" onClick={b.onClick} className={cls} style={style}>{isi}</button>;
          })}
        </div>
      )}
    </section>
  );
}
