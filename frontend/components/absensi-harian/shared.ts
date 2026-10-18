import { CheckCircle2, MinusCircle, AlertCircle, Thermometer, LogOut, CalendarDays, CalendarRange, CalendarCheck2 } from "lucide-react";
import type { StatusAbsensi } from "./types";
import type { Tone3D } from "@/components/shared/Icon3D";
import { isAppModeNow } from "@/lib/pwaInstall";

export const STATUS_CFG: Record<StatusAbsensi, {
  label: string; bg: string; clr: string; darkBg: string; icon: React.ElementType;
}> = {
  // Tata letak warna status AKL berbeda dari PPLG: Hadir/Pulang sky, Izin lime, Sakit hitam, Alpa merah
  HADIR: { label: "Hadir", bg: "#E6F7FF", clr: "#0284C7", darkBg: "#00AAFA20", icon: CheckCircle2 },
  IZIN:  { label: "Izin",  bg: "#F6FEE8", clr: "#5D900F", darkBg: "#A1F91920", icon: AlertCircle  },
  SAKIT: { label: "Sakit", bg: "#F2F2F2", clr: "#000000", darkBg: "#00000020", icon: Thermometer  },
  ALPA:  { label: "Alpa",  bg: "#FDECEE", clr: "#D7263D", darkBg: "#D7263D20", icon: MinusCircle  },
};

export const PULANG_CFG = {
  label: "Pulang", bg: "#E6F7FF", clr: "#0284C7", darkBg: "#00AAFA20", icon: LogOut,
};

export const STATUS_GRADIENT: Record<StatusAbsensi, string> = {
  HADIR: "#00AAFA",
  IZIN:  "#A1F919",
  SAKIT: "#000000",
  ALPA:  "#D7263D",
};
export const PULANG_GRADIENT = "#00AAFA";

export const BRAND_GRADIENT = "#D7263D";

// Urutan warna kartu AKL: merah, sky, lime, hitam (berbeda dari PPLG)
export const CARD_GRADIENTS = ["#D7263D", "#00AAFA", "#A1F919", "#000000", "#D7263D", "#00AAFA"];
export const CARD_ACCENT = ["#D7263D", "#00AAFA", "#A1F919", "#000000", "#D7263D", "#00AAFA"];

export const DASHBOARD_GRADIENTS = ["#D7263D", "#00AAFA", "#A1F919", "#000000"];
export const DASHBOARD_ACCENT = ["#D7263D", "#00AAFA", "#A1F919", "#000000"];
export const DASHBOARD_PASTEL = ["#FDECEE", "#E6F7FF", "#F6FEE8", "#F2F2F2"];

export const WALLET_ON_TEXT = ["#FFFFFF", "#FFFFFF", "#000000", "#FFFFFF"];
export const WALLET_GRADIENTS = ["#D7263D", "#00AAFA", "#A1F919", "#000000"];

export const WALLET_WAVE_PATTERN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='60' viewBox='0 0 120 60'%3E%3Cpath d='M0 30 Q15 10 30 30 T60 30 T90 30 T120 30' stroke='white' stroke-opacity='0.35' stroke-width='2' fill='none'/%3E%3Cpath d='M0 45 Q15 25 30 45 T60 45 T90 45 T120 45' stroke='white' stroke-opacity='0.22' stroke-width='2' fill='none'/%3E%3C/svg%3E\")";

export const WALLET_DOT_PATTERN = "radial-gradient(circle, rgba(255,255,255,0.55) 1.5px, transparent 1.5px)";
export const WALLET_DOT_SIZE = "18px 18px";

export const RANGE_MODE_CARDS: { key: "harian" | "mingguan" | "bulanan"; label: string; caption: string; icon: React.ElementType; tone: Tone3D }[] = [
  { key: "harian", label: "Harian", caption: "Rekap hari ini", icon: CalendarDays, tone: "red" },
  { key: "mingguan", label: "Mingguan", caption: "Rekap minggu ini", icon: CalendarRange, tone: "sky" },
  { key: "bulanan", label: "Bulanan", caption: "Rekap bulan ini", icon: CalendarCheck2, tone: "emerald" },
];

export function reportCardFg(gradient: string): string {
  return gradient === "#A1F919" ? "#000000" : "#FFFFFF";
}

export function todayJakarta(): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = fmt.formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function formatTgl(tgl?: string) {
  if (!tgl) return "-";
  return new Date(tgl).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
}

export function formatTglSlash(tgl: string): string {
  const [y, m, d] = tgl.split("-");
  if (!y || !m || !d) return tgl;
  return `${d}/${m}/${y}`;
}

export type ExportRangeMode = "harian" | "mingguan" | "bulanan";
export type ExportRange =
  | { mode: "harian"; tanggal: string }
  | { mode: "mingguan"; tanggalMulai: string; tanggalSelesai: string }
  | { mode: "bulanan"; bulan: number; tahun: number };

export function weekRangeFor(anchor: string): { start: string; end: string } {
  const [y, m, d] = anchor.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const dow = date.getUTCDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() + mondayOffset);
  const friday = new Date(monday);
  friday.setUTCDate(monday.getUTCDate() + 4);
  const fmt = (dt: Date) => `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
  return { start: fmt(monday), end: fmt(friday) };
}

export const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function getInitials(name: string) {
  return name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

export function avatarColor(_name: string) {
  return "#D7263D";
}

export function parseLokasi(raw: string | null | undefined) {
  if (!raw) return null;
  const parts = raw.split(",");
  if (parts.length >= 2) return { lat: parts[0].trim(), lng: parts[1].trim() };
  return null;
}

export { API_BASE, resolveMediaSrc } from "@/lib/media";

/* Mode aplikasi: warna status memakai palet 5 warna (ungu + hijau, biru, oranye, ungu).
   Dijalankan sekali di klien sebelum komponen merender; browser biasa tidak berubah. */
// Mode aplikasi: palet status & kartu 4 warna khas AKL (PPLG: hijau/biru/oranye/ungu; AKL: sky/hijau/oranye/merah, tanpa ungu)
if (typeof window !== "undefined" && isAppModeNow()) {
  Object.assign(STATUS_CFG.HADIR, { bg: "#E0F2FE", clr: "#0284C7", darkBg: "#0284C733" });
  Object.assign(STATUS_CFG.IZIN, { bg: "#E3F8EF", clr: "#059669", darkBg: "#05966933" });
  Object.assign(STATUS_CFG.SAKIT, { bg: "#FFF4E0", clr: "#D97706", darkBg: "#D9770633" });
  Object.assign(STATUS_CFG.ALPA, { bg: "#FDECEE", clr: "#D7263D", darkBg: "#D7263D33" });
  Object.assign(PULANG_CFG, { bg: "#E0F2FE", clr: "#0284C7", darkBg: "#0284C733" });
  Object.assign(STATUS_GRADIENT, { HADIR: "#0EA5E9", IZIN: "#10B981", SAKIT: "#F59E0B", ALPA: "#D7263D" });
  CARD_GRADIENTS.splice(0, CARD_GRADIENTS.length, "#D7263D", "#0EA5E9", "#F59E0B", "#10B981", "#D7263D", "#0EA5E9");
  CARD_ACCENT.splice(0, CARD_ACCENT.length, "#D7263D", "#0284C7", "#D97706", "#059669", "#D7263D", "#0284C7");
  DASHBOARD_GRADIENTS.splice(0, DASHBOARD_GRADIENTS.length, "#D7263D", "#0EA5E9", "#F59E0B", "#10B981");
  DASHBOARD_ACCENT.splice(0, DASHBOARD_ACCENT.length, "#D7263D", "#0284C7", "#D97706", "#059669");
  DASHBOARD_PASTEL.splice(0, DASHBOARD_PASTEL.length, "#FDECEE", "#E0F2FE", "#FFF4E0", "#E3F8EF");
  WALLET_ON_TEXT.splice(0, WALLET_ON_TEXT.length, "#FFFFFF", "#FFFFFF", "#FFFFFF", "#FFFFFF");
  WALLET_GRADIENTS.splice(0, WALLET_GRADIENTS.length, "#D7263D", "#0EA5E9", "#F59E0B", "#10B981");
}
