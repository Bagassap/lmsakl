import type { ReactNode } from "react";
import {
  BarChart3, CalendarDays, CheckCircle2, CircleDot, ClipboardList, Clock, FileText, GraduationCap, Hash, IdCard, Image,
  Inbox, KeyRound, PenLine, List, Mail, MapPin, Paperclip, Percent, Phone, Settings2, StickyNote, Tag, TrendingUp, UserCheck,
  UserRound, Users, XCircle, type LucideIcon,
} from "lucide-react";

const PETA: [RegExp, LucideIcon][] = [
  [/^aksi$/i, Settings2],
  [/^(no|#)$/i, Hash],
  [/^nis$|nisn/i, IdCard],
  [/^%$|persen/i, Percent],
  [/penguji|pembimbing|pengajar|guru|dibuat|wali/i, UserCheck],
  [/lokasi|alamat|tempat|instansi/i, MapPin],
  [/siswa|nama|peserta/i, UserRound],
  [/kelas/i, Users],
  [/status/i, CircleDot],
  [/deadline|tanggal|hari|periode/i, CalendarDays],
  [/waktu|jam|durasi/i, Clock],
  [/terkumpul|progress|progres/i, Inbox],
  [/materi|dokumen|laporan/i, FileText],
  [/tugas|task|soal/i, ClipboardList],
  [/mapel|mata pelajaran|pelajaran/i, GraduationCap],
  [/file|pdf|berkas|lampiran/i, Paperclip],
  [/jumlah|total|kuota/i, Hash],
  [/gender|jenis kelamin/i, Users],
  [/ttd|tanda tangan/i, PenLine],
  [/kelengkapan/i, CheckCircle2],
  [/rata|nilai|skor|poin/i, BarChart3],
  [/kehadiran|hadir/i, CheckCircle2],
  [/tidak|alpa/i, XCircle],
  [/rincian|detail/i, List],
  [/foto|gambar/i, Image],
  [/wa\b|whatsapp|kontak|telepon|hp/i, Phone],
  [/catatan|keterangan/i, StickyNote],
  [/email|surel/i, Mail],
  [/password|sandi/i, KeyRound],
  [/jenis|tipe|kategori/i, Tag],
  [/tren|statistik/i, TrendingUp],
];

function teksDari(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(teksDari).join("");
  return "";
}

export function JudulKolom({ children, ikon, kanan, tengah }: { children: ReactNode; ikon?: LucideIcon; kanan?: boolean; tengah?: boolean }) {
  const teks = teksDari(children).trim();
  const Ikon = ikon ?? PETA.find(([re]) => re.test(teks))?.[1];
  return (
    <span className={`inline-flex items-center gap-1.5 ${kanan ? "w-full justify-end" : tengah ? "w-full justify-center" : ""}`}>
      {Ikon && <Ikon size={13} className="shrink-0 text-[#F0566A]" aria-hidden />}
      {children}
    </span>
  );
}
