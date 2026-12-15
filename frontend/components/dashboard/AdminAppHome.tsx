"use client";

import {
  ClipboardCheck,
  Megaphone,
  Users,
  BookOpen,
  NotebookPen,
  Briefcase,
  FileText,
  Settings,
  School,
  ClipboardList,
} from "lucide-react";
import { AppAksiCepat, AppBanner, AppGridMenu, AppHomeHero, type AksiHome } from "@/components/app/AppHomeUI";
import { timeAgo } from "@/components/dashboard/ActivityList";
import { namaOrang } from "@/lib/nama";

type Pengumuman = {
  id: string; judul: string; slug: string; kategori: string; isPinned: boolean; createdAt: string;
  author: { id: string; nama: string; role: string };
  _count: { komentar: number };
};

export type AdminHomeData = {
  totalSiswa: number; totalGuru: number; totalKelas: number;
  kehadiran: { hadir: number; izin: number; sakit: number; alpa: number; total: number; persen: number };
  pengumuman: Pengumuman[];
  kehadiranPerKelas: { kelas: string; totalSiswa: number; hadir: number; tidakHadir: number; persentase: number }[];
};

const AKSI: AksiHome[] = [
  { href: "/admin/absensi-harian", label: "Absensi", icon: ClipboardCheck, warna: "#22A06B" },
  { href: "/admin/data-siswa", label: "Data Siswa", icon: Users, warna: "#0EA5E9" },
  { href: "/admin/pengumuman", label: "Pengumuman", icon: Megaphone, warna: "#D97706" },
  { href: "/admin/materi", label: "Materi", icon: BookOpen, warna: "#2962FF" },
];

const MENU: AksiHome[] = [
  { href: "/admin/catatan-siswa", label: "Catatan", icon: NotebookPen, warna: "#0EA5E9" },
  { href: "/admin/magang/pendaftaran", label: "Daftar PKL", icon: Briefcase, warna: "#D97706" },
  { href: "/admin/magang/penempatan", label: "Penempatan", icon: School, warna: "#22A06B" },
  { href: "/admin/ujian-ukk/jadwal-soal", label: "UKK", icon: FileText, warna: "#2962FF" },
  { href: "/admin/pengaturan", label: "Pengaturan", icon: Settings, warna: "#D7263D" },
  { href: "/admin/materi?tab=tugas", label: "Tugas", icon: ClipboardList, warna: "#EC4899" },
];

export function AdminAppHome({ data, nama, onOpenPengumuman }: { data: AdminHomeData; nama: string; onOpenPengumuman: (slug: string) => void }) {

  return (
    <div className="space-y-6">
      <div>
        <AppHomeHero nama={nama} pengajar />
        <AppAksiCepat items={AKSI} />
      </div>

      <AppGridMenu judul="Menu Admin" items={MENU} lainnyaHref="/admin/menu" />

      <AppBanner judul="Pengumuman Terbaru" href="/admin/pengumuman" kosong="Belum ada pengumuman"
        items={data.pengumuman.slice(0, 5).map((p) => ({ key: p.id, judul: p.judul, teks: `${namaOrang(p.author.nama)} • ${timeAgo(p.createdAt)}`, aksi: "Baca", onClick: () => onOpenPengumuman(p.slug) }))} />
    </div>
  );
}
