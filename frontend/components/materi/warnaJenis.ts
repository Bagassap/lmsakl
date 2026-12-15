import { ClipboardList, ListChecks, PenLine, Sheet, Upload, type LucideIcon } from "lucide-react";

export type GayaItem = { label: string; warna: string; icon?: LucideIcon };

const JENIS_MATERI: { cocok: RegExp; label: string; warna: string }[] = [
  { cocok: /\.pdf$/i, label: "PDF", warna: "#DC2626" },
  { cocok: /\.(pptx?|odp)$/i, label: "Slide", warna: "#EA580C" },
  { cocok: /\.(docx?|odt|rtf|txt)$/i, label: "Dokumen", warna: "#2563EB" },
  { cocok: /\.(xlsx?|ods|csv)$/i, label: "Sheet", warna: "#16A34A" },
  { cocok: /\.(mp4|webm|mov|mkv|avi)$/i, label: "Video", warna: "#1745B0" },
  { cocok: /\.(png|jpe?g|gif|webp|svg)$/i, label: "Gambar", warna: "#0891B2" },
  { cocok: /\.(zip|rar|7z)$/i, label: "Arsip", warna: "#64748B" },
];

export function jenisMateri(berkas: string | null): GayaItem {
  if (!berkas) return { label: "Teks", warna: "#D7263D" };
  const bersih = berkas.split("?")[0];
  return JENIS_MATERI.find((j) => j.cocok.test(bersih)) ?? { label: "Berkas", warna: "#2962FF" };
}

const GAYA_TUGAS: Record<string, GayaItem> = {
  SUBMIT: { label: "Kirim File", warna: "#D7263D", icon: Upload },
  SPREADSHEET: { label: "Spreadsheet", warna: "#22A06B", icon: Sheet },
  PILIHAN_GANDA: { label: "Pilihan Ganda", warna: "#2962FF", icon: ListChecks },
  ESSAY: { label: "Essay", warna: "#D97706", icon: PenLine },
};

export function gayaTugas(tipe: string): GayaItem {
  return GAYA_TUGAS[tipe] ?? { label: "Tugas", warna: "#D7263D", icon: ClipboardList };
}
