"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  LayoutDashboard, Megaphone, Users, Briefcase,
  FileText,
  Building2, ClipboardCheck, FileBarChart,
  CalendarDays, Trophy, NotebookPen, BookOpen, Settings, ClipboardList, ClipboardPen, Award, MapPinned,
} from "lucide-react";
import type { UserPayload } from "@/lib/auth";

export type SubItem = { href: string; label: string; icon: React.ComponentType<{ size?: number; className?: string; style?: React.CSSProperties }> };
export type MenuItem = {
  key: string;
  href?: string;
  label: string;
  icon: React.ComponentType<{ size?: number; style?: React.CSSProperties; className?: string }>;
  submenu?: SubItem[];
  locked?: boolean;
};

export const MENUS: Record<string, MenuItem[]> = {
  ADMIN: [
    { key: "dashboard",    href: "/admin/dashboard",    label: "Dashboard",   icon: LayoutDashboard },
    { key: "absensi-harian", href: "/admin/absensi-harian", label: "Absensi Harian", icon: ClipboardCheck },
    { key: "pengumuman",   href: "/admin/pengumuman",   label: "Pengumuman",  icon: Megaphone },
    { key: "materi",       href: "/admin/materi",       label: "Materi",      icon: BookOpen },
    { key: "data-siswa",   href: "/admin/data-siswa",   label: "Data Siswa",  icon: Users },
    {
      key: "magang", label: "PKL", icon: Briefcase,
      submenu: [
        { href: "/admin/magang/pendaftaran", label: "Pendaftaran",  icon: ClipboardList },
        { href: "/admin/magang/penempatan", label: "Penempatan",    icon: Building2 },
        { href: "/admin/magang/absensi",    label: "Absensi",       icon: ClipboardCheck },
        { href: "/admin/magang/rekap",      label: "Rekap & Laporan", icon: FileBarChart },
        { href: "/admin/magang/penilaian",  label: "Penilaian",     icon: ClipboardPen },
        { href: "/admin/magang/sertifikat", label: "Sertifikat",    icon: Award },
        { href: "/admin/magang/kunjungan",  label: "Kunjungan",     icon: MapPinned },
      ],
    },
    { key: "ujian-ukk", href: "/admin/ujian-ukk/jadwal-soal", label: "UKK", icon: FileText },
    { key: "pengaturan", href: "/admin/pengaturan", label: "Pengaturan", icon: Settings },
  ],
  GURU: [
    { key: "dashboard",    href: "/guru/dashboard",    label: "Dashboard",   icon: LayoutDashboard },
    { key: "absensi-harian", href: "/guru/absensi-harian", label: "Absensi Harian", icon: ClipboardCheck },
    { key: "pengumuman",   href: "/guru/pengumuman",   label: "Pengumuman",  icon: Megaphone },
    { key: "materi",       href: "/guru/materi",       label: "Materi & Tugas", icon: BookOpen },
    { key: "data-siswa",   href: "/guru/data-siswa",   label: "Data Siswa",  icon: Users },
    {
      key: "magang", label: "PKL", icon: Briefcase,
      submenu: [
        { href: "/guru/magang/penempatan", label: "Penempatan",     icon: Building2 },
        { href: "/guru/magang/absensi",    label: "Absensi",        icon: ClipboardCheck },
        { href: "/guru/magang/rekap",      label: "Rekap & Laporan",icon: FileBarChart },
        { href: "/guru/magang/penilaian",  label: "Penilaian",      icon: ClipboardPen },
        { href: "/guru/magang/sertifikat", label: "Sertifikat",     icon: Award },
        { href: "/guru/magang/kunjungan",  label: "Kunjungan",      icon: MapPinned },
      ],
    },
    { key: "ujian-ukk", href: "/guru/ujian-ukk/jadwal-soal", label: "UKK", icon: FileText },
  ],
  SISWA: [
    { key: "dashboard",    href: "/siswa/dashboard",    label: "Dashboard",   icon: LayoutDashboard },
    { key: "absensi-harian", href: "/siswa/absensi-harian", label: "Absensi Harian", icon: ClipboardCheck },
    { key: "pengumuman",   href: "/siswa/pengumuman",   label: "Pengumuman",  icon: Megaphone },
    { key: "materi",       href: "/siswa/materi",       label: "Materi",      icon: BookOpen },
    { key: "catatan-siswa", href: "/siswa/catatan-siswa", label: "Catatan Saya", icon: NotebookPen },
    {
      key: "magang", label: "PKL", icon: Briefcase,
      submenu: [
        { href: "/siswa/magang/penempatan", label: "Penempatan", icon: Building2 },
        { href: "/siswa/magang/absensi",    label: "Absensi",    icon: ClipboardCheck },
        { href: "/siswa/magang/rekap",      label: "Rekap",      icon: FileBarChart },
        { href: "/siswa/magang/nilai",      label: "Nilai",      icon: Trophy },
        { href: "/siswa/magang/sertifikat", label: "Sertifikat", icon: Award },
      ],
    },
    {
      key: "ujian-ukk", href: "/siswa/ujian-ukk", label: "UKK", icon: FileText, locked: true,
      submenu: [
        { href: "/siswa/ujian-ukk/jadwal-soal", label: "Jadwal & Soal", icon: CalendarDays },
        { href: "/siswa/ujian-ukk/nilai-saya",  label: "Nilai Saya",    icon: Trophy },
      ],
    },
  ],
};

const FITUR_KEY = "lms_siswa_fitur";
export type JadwalFitur = { magangDibuka?: string | null; magangMulai?: string | null; magangSelesai?: string | null; ukkDibuka?: string | null; ukkMulai?: string | null; ukkSelesai?: string | null };
type FiturCache = { kelasXII: boolean; magangAktif: boolean; ukkAktif: boolean; absensiHarianXIIAktif?: boolean };

const tanpaLangganan = () => () => {};

function bacaCacheFitur(): string | null {
  try { return sessionStorage.getItem(FITUR_KEY); } catch { return null; }
}

function parseFitur(v: string | null): FiturCache | null {
  try {
    const d = JSON.parse(v ?? "null");
    return d && typeof d === "object" ? d : null;
  } catch {
    return null;
  }
}

export function useSiswaFitur(enabled = true) {
  const cacheMentah = useSyncExternalStore(tanpaLangganan, bacaCacheFitur, () => null);
  const cache = useMemo(() => parseFitur(cacheMentah), [cacheMentah]);
  const [kelasXIIFetch, setKelasXII] = useState<boolean | null>(null);
  const [aturFetch, setPengaturan] = useState<{ magangAktif: boolean; ukkAktif: boolean; absensiHarianXIIAktif: boolean } | null>(null);
  const [jadwal, setJadwal] = useState<JadwalFitur | null>(null);
  const [meSiap, setMeSiap] = useState(false);
  const [aturSiap, setAturSiap] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((me: { siswa?: { kelas?: { nama?: string } } } | null) => {
        if (cancelled) return;
        const namaKelas = me?.siswa?.kelas?.nama?.trim().toUpperCase() ?? "";
        setKelasXII(namaKelas.startsWith("XII") || /^12(?!\d)/.test(namaKelas));
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setMeSiap(true); });
    fetch("/api/pengaturan", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: (JadwalFitur & { magangAktif?: boolean; ukkAktif?: boolean; magangTerbuka?: boolean; ukkTerbuka?: boolean; absensiHarianXIIAktif?: boolean }) | null) => {
        if (cancelled || !d) return;
        setPengaturan({ magangAktif: d.magangTerbuka ?? !!d.magangAktif, ukkAktif: d.ukkTerbuka ?? !!d.ukkAktif, absensiHarianXIIAktif: d.absensiHarianXIIAktif !== false });
        setJadwal({ magangDibuka: d.magangDibuka ?? null, magangMulai: d.magangMulai ?? null, magangSelesai: d.magangSelesai ?? null, ukkDibuka: d.ukkDibuka ?? null, ukkMulai: d.ukkMulai ?? null, ukkSelesai: d.ukkSelesai ?? null });
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setAturSiap(true); });
    return () => { cancelled = true; };
  }, [enabled]);

  const kelasXII = kelasXIIFetch ?? cache?.kelasXII ?? false;
  const pengaturan = aturFetch ?? { magangAktif: cache?.magangAktif ?? false, ukkAktif: cache?.ukkAktif ?? false, absensiHarianXIIAktif: cache?.absensiHarianXIIAktif !== false };
  const siap = (meSiap && aturSiap) || !!cache;

  useEffect(() => {
    if (!enabled || !meSiap || !aturSiap) return;
    try { sessionStorage.setItem(FITUR_KEY, JSON.stringify({ kelasXII, magangAktif: pengaturan.magangAktif, ukkAktif: pengaturan.ukkAktif, absensiHarianXIIAktif: pengaturan.absensiHarianXIIAktif })); } catch {}
  }, [enabled, meSiap, aturSiap, kelasXII, pengaturan.magangAktif, pengaturan.ukkAktif, pengaturan.absensiHarianXIIAktif]);

  return {
    siap,
    kelasXII,
    jadwal,
    magangAktif: pengaturan.magangAktif,
    ukkAktif: pengaturan.ukkAktif,
    absensiHarianTutup: kelasXII && !pengaturan.absensiHarianXIIAktif,
    absensiHref: kelasXII && !pengaturan.absensiHarianXIIAktif ? (pengaturan.magangAktif ? "/siswa/magang/absensi" : "/siswa/magang") : "/siswa/absensi-harian",
    magangHref: "/siswa/magang",
    ukkHref: kelasXII && pengaturan.ukkAktif ? "/siswa/ujian-ukk/jadwal-soal" : "/siswa/ujian-ukk",
  };
}

export function useDashboardMenu(user: UserPayload): { items: MenuItem[]; pendingResetCount: number } {
  const isGuru = user.role === "GURU";
  const isSiswa = user.role === "SISWA";

  const [guruHasMapel, setGuruHasMapel] = useState<boolean | null>(null);
  useEffect(() => {
    if (!isGuru) return;
    let cancelled = false;
    fetch("/api/mapel/saya", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((list: string[]) => {
        if (!cancelled) setGuruHasMapel(Array.isArray(list) && list.length > 0);
      })
      .catch(() => { if (!cancelled) setGuruHasMapel(true); });
    return () => { cancelled = true; };
  }, [isGuru]);

  const [guruHasBimbingan, setGuruHasBimbingan] = useState<boolean | null>(null);
  useEffect(() => {
    if (!isGuru) return;
    let cancelled = false;
    fetch("/api/magang/penempatan/bimbingan", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((list: unknown[]) => { if (!cancelled) setGuruHasBimbingan(Array.isArray(list) && list.length > 0); })
      .catch(() => { if (!cancelled) setGuruHasBimbingan(true); });
    return () => { cancelled = true; };
  }, [isGuru]);

  const { kelasXII: siswaKelasXII, magangAktif, ukkAktif, absensiHarianTutup } = useSiswaFitur(isSiswa);

  const items = (MENUS[user.role] ?? [])
    .filter((item) => {
      if (item.key === "materi" && isGuru) return guruHasMapel !== false;
      if (item.key === "absensi-harian" && isSiswa) return !absensiHarianTutup;
      return true;
    })
    .map((item) => {
      if (isGuru && item.key === "magang" && guruHasBimbingan === false) {
        return { ...item, locked: true, href: "/guru/magang" };
      }
      if (!isSiswa || (item.key !== "magang" && item.key !== "ujian-ukk")) return item;
      const fiturAktif = item.key === "magang" ? magangAktif : ukkAktif;
      if (siswaKelasXII && fiturAktif) return { ...item, locked: false, href: undefined };
      return { ...item, locked: true, href: item.key === "magang" ? "/siswa/magang" : "/siswa/ujian-ukk" };
    });

  return { items, pendingResetCount: 0 };
}
