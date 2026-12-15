"use client";

import { AlertTriangle, Bell, BookOpen, Briefcase, FileText, Flame, Megaphone, Pin, type LucideIcon } from "lucide-react";

export const KATEGORI_PENGUMUMAN = ["Umum", "Akademik", "Magang", "Ujian", "Lainnya"] as const;

const GAYA_KATEGORI: Record<string, { warna: string; icon: LucideIcon }> = {
  Umum: { warna: "#2962FF", icon: Megaphone },
  Akademik: { warna: "#0EA5E9", icon: BookOpen },
  Magang: { warna: "#22A06B", icon: Briefcase },
  Ujian: { warna: "#D97706", icon: FileText },
  Lainnya: { warna: "#64748B", icon: Bell },
};

export function gayaKategori(kategori: string) {
  return GAYA_KATEGORI[kategori] ?? GAYA_KATEGORI.Lainnya;
}

export function waktuLalu(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "baru saja";
  if (diff < 3600) return `${Math.floor(diff / 60)} mnt lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  if (diff < 86400 * 2) return "Kemarin";
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} hari lalu`;
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
}

export function KotakKategori({ kategori, ukuran = "h-11 w-11", ikon = 19 }: { kategori: string; ukuran?: string; ikon?: number }) {
  const g = gayaKategori(kategori);
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-2xl ${ukuran}`} style={{ background: `${g.warna}1F`, color: g.warna }}>
      <g.icon size={ikon} />
    </span>
  );
}

export function ChipKategori({ kategori }: { kategori: string }) {
  const g = gayaKategori(kategori);
  return (
    <span className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-bold" style={{ background: `${g.warna}1A`, color: g.warna }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: g.warna }} />{kategori}
    </span>
  );
}

export function ChipPrioritas({ prioritas }: { prioritas: string }) {
  if (prioritas === "MENDESAK") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#DC2626]/10 px-1.5 py-0.5 text-[10.5px] font-bold text-[#B91C1C] dark:bg-[#DC2626]/20 dark:text-[#FCA5A5]">
        <Flame size={10} />Mendesak
      </span>
    );
  }
  if (prioritas === "PENTING") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#D97706]/12 px-1.5 py-0.5 text-[10.5px] font-bold text-[#B45309] dark:bg-[#D97706]/20 dark:text-[#FDBA74]">
        <AlertTriangle size={10} />Penting
      </span>
    );
  }
  return null;
}

export function ChipSemat() {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-[#2962FF]/10 px-1.5 py-0.5 text-[10.5px] font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
      <Pin size={10} />Disematkan
    </span>
  );
}
