import { jakartaParts } from '../common/utils/jakarta-date.util';

export type ModeJadwalPkl = 'NORMAL' | 'KHUSUS' | 'BEBAS';
export type SumberJadwalPkl = 'NORMAL' | 'KHUSUS' | 'BEBAS' | 'POLA' | 'PILIHAN';

export const JADWAL_PKL_NORMAL = { hadirMulai: 7 * 60, hadirSelesai: 10 * 60, pulangMulai: 15 * 60, pulangSelesai: 17 * 60 };
export type JamUmumPkl = typeof JADWAL_PKL_NORMAL;
let jamUmum: JamUmumPkl = { ...JADWAL_PKL_NORMAL };
export function aturJamUmumPkl(j: JamUmumPkl) {
  jamUmum = { hadirMulai: j.hadirMulai, hadirSelesai: j.hadirSelesai, pulangMulai: j.pulangMulai, pulangSelesai: j.pulangSelesai };
}
export function jamUmumPkl(): JamUmumPkl {
  return jamUmum;
}
export function jamUmumValid(j: JamUmumPkl) {
  const v = [j.hadirMulai, j.hadirSelesai, j.pulangMulai, j.pulangSelesai];
  return v.every((x) => Number.isInteger(x) && x >= 0 && x < 1440) && j.hadirMulai < j.hadirSelesai && j.hadirSelesai <= j.pulangMulai && j.pulangMulai < j.pulangSelesai;
}
export const HARI_POLA = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
export const ENTRI_KHUSUS_POLA = ['NORMAL', 'LIBUR', 'BEBAS'];

export type ShiftPkl = { id: string; nama: string; hadirMulai: number; hadirSelesai: number; pulangMulai: number; pulangSelesai: number };
export type PolaShiftPkl = { minggu: string[][]; mulai: string };

type SumberJadwal = {
  jadwalMode?: string | null;
  hadirMulai?: number | null;
  hadirSelesai?: number | null;
  pulangMulai?: number | null;
  pulangSelesai?: number | null;
  catatanJadwal?: string | null;
  polaShift?: unknown;
};

export type JadwalPkl = {
  mode: ModeJadwalPkl;
  sumber: SumberJadwalPkl;
  libur: boolean;
  namaShift: string | null;
  hadirMulai: number;
  hadirSelesai: number;
  pulangMulai: number;
  pulangSelesai: number;
  lintasHari: boolean;
  catatan: string | null;
};

function menitValid(v: unknown, maks: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= maks;
}

export function shiftValid(s: unknown): s is ShiftPkl {
  if (!s || typeof s !== 'object') return false;
  const x = s as Record<string, unknown>;
  return typeof x.id === 'string' && typeof x.nama === 'string'
    && menitValid(x.hadirMulai, 1439) && menitValid(x.hadirSelesai, 1440)
    && menitValid(x.pulangMulai, 1439) && menitValid(x.pulangSelesai, 1440);
}

export function bacaShiftList(v: unknown): ShiftPkl[] {
  return Array.isArray(v) ? v.filter(shiftValid) : [];
}

export function bacaPola(v: unknown): PolaShiftPkl | null {
  if (!v || typeof v !== 'object') return null;
  const x = v as Record<string, unknown>;
  if (typeof x.mulai !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x.mulai)) return null;
  if (!Array.isArray(x.minggu) || x.minggu.length < 1 || x.minggu.length > 2) return null;
  const minggu = x.minggu.map((m) => (Array.isArray(m) && m.length === 7 && m.every((e) => typeof e === 'string') ? (m as string[]) : null));
  if (minggu.some((m) => !m)) return null;
  return { mulai: x.mulai, minggu: minggu as string[][] };
}

export function bacaEntriJam(entri: string | undefined): Omit<ShiftPkl, 'id'> | null {
  const m = /^JAM:(\d{1,4})-(\d{1,4})-(\d{1,4})-(\d{1,4})$/.exec(entri ?? '');
  if (!m) return null;
  const [a, b, c, d] = m.slice(1).map(Number);
  if (a > 1439 || b > 1440 || c > 1439 || d > 1440 || a >= b || c >= d) return null;
  return { nama: `Jam ${labelMenit(a)}–${labelMenit(d)}`, hadirMulai: a, hadirSelesai: b, pulangMulai: c, pulangSelesai: d };
}

export function entriPolaValid(entri: string, idShift: Set<string>) {
  return ENTRI_KHUSUS_POLA.includes(entri) || idShift.has(entri) || !!bacaEntriJam(entri);
}

function hariKe(tanggal: string) {
  const [y, m, d] = tanggal.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}

export function seninDari(tanggal: string) {
  const hari = hariKe(tanggal);
  const dow = (new Date(hari * 86400000).getUTCDay() + 6) % 7;
  const t = new Date((hari - dow) * 86400000);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

export function geserHari(tanggal: string, n: number) {
  const t = new Date((hariKe(tanggal) + n) * 86400000);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

export function kemarin(tanggal: string): string {
  return geserHari(tanggal, -1);
}

export function entriPola(pola: PolaShiftPkl, tanggal: string) {
  const dow = (new Date(hariKe(tanggal) * 86400000).getUTCDay() + 6) % 7;
  const pekan = Math.floor((hariKe(seninDari(tanggal)) - hariKe(seninDari(pola.mulai))) / 7);
  const n = pola.minggu.length;
  return { entri: pola.minggu[((pekan % n) + n) % n][dow], mingguKe: ((pekan % n) + n) % n };
}

function dasar(mode: ModeJadwalPkl, sumber: SumberJadwalPkl, catatan: string | null): JadwalPkl {
  return { mode, sumber, libur: false, namaShift: null, ...jamUmum, lintasHari: false, catatan };
}

export function jadwalDariShift(s: Omit<ShiftPkl, 'id'>, sumber: SumberJadwalPkl, catatan: string | null = null): JadwalPkl {
  return {
    mode: 'KHUSUS',
    sumber,
    libur: false,
    namaShift: s.nama,
    hadirMulai: s.hadirMulai,
    hadirSelesai: s.hadirSelesai,
    pulangMulai: s.pulangMulai,
    pulangSelesai: s.pulangSelesai,
    lintasHari: s.pulangMulai < s.hadirMulai,
    catatan,
  };
}

export function jadwalPenempatan(p: SumberJadwal): JadwalPkl {
  const catatan = p.catatanJadwal ?? null;
  if (p.jadwalMode === 'BEBAS') return dasar('BEBAS', 'BEBAS', catatan);
  if (p.jadwalMode === 'KHUSUS' && p.hadirMulai != null && p.hadirSelesai != null && p.pulangMulai != null && p.pulangSelesai != null) {
    return { ...jadwalDariShift({ nama: '', hadirMulai: p.hadirMulai, hadirSelesai: p.hadirSelesai, pulangMulai: p.pulangMulai, pulangSelesai: p.pulangSelesai }, 'KHUSUS', catatan), namaShift: null };
  }
  return dasar('NORMAL', 'NORMAL', null);
}

function jadwalEntri(entri: string | undefined, shiftList: ShiftPkl[], catatan: string | null): JadwalPkl {
  if (entri === 'LIBUR') return { ...dasar('NORMAL', 'POLA', catatan), libur: true };
  if (entri === 'BEBAS') return dasar('BEBAS', 'POLA', catatan);
  const s = shiftList.find((x) => x.id === entri);
  if (s) return jadwalDariShift(s, 'POLA', catatan);
  const jam = bacaEntriJam(entri);
  if (jam) return jadwalDariShift(jam, 'POLA', catatan);
  return dasar('NORMAL', 'POLA', catatan);
}

export function jadwalHari(p: SumberJadwal, shiftList: ShiftPkl[], tanggal: string, snapshot?: unknown): JadwalPkl {
  if (snapshot && typeof snapshot === 'object') {
    const snap = snapshot as Record<string, unknown>;
    if (snap.libur === true) return { ...dasar('NORMAL', 'POLA', p.catatanJadwal ?? null), libur: true };
    if (shiftValid(snap)) return jadwalDariShift(snap, (snapshot as { sumber?: string }).sumber === 'POLA' ? 'POLA' : 'PILIHAN', p.catatanJadwal ?? null);
  }
  if (p.jadwalMode === 'POLA') {
    const pola = bacaPola(p.polaShift);
    if (!pola) return dasar('NORMAL', 'NORMAL', null);
    return jadwalEntri(entriPola(pola, tanggal).entri, shiftList, p.catatanJadwal ?? null);
  }
  return jadwalPenempatan(p);
}

export function snapshotShift(j: JadwalPkl, id?: string) {
  if (j.mode !== 'KHUSUS' || !j.namaShift) return undefined;
  return {
    id: id ?? '',
    nama: j.namaShift,
    hadirMulai: j.hadirMulai,
    hadirSelesai: j.hadirSelesai,
    pulangMulai: j.pulangMulai,
    pulangSelesai: j.pulangSelesai,
    sumber: j.sumber,
  };
}

export function labelMenit(menit: number): string {
  return `${String(Math.floor(menit / 60) % 24).padStart(2, '0')}.${String(menit % 60).padStart(2, '0')}`;
}

export function shiftBuka(s: Pick<ShiftPkl, 'hadirMulai' | 'hadirSelesai'>, sekarang: number) {
  return sekarang >= s.hadirMulai && sekarang < s.hadirSelesai;
}

export function statusJendelaPkl(hariIni: JadwalPkl, kemarinJ: JadwalPkl, at: Date = new Date()) {
  const { hour, minute, date } = jakartaParts(at);
  const sekarang = hour * 60 + minute;
  const hadirBuka = !hariIni.libur && (hariIni.mode === 'BEBAS' || shiftBuka(hariIni, sekarang));
  if (!kemarinJ.libur && kemarinJ.lintasHari && sekarang < kemarinJ.pulangSelesai) {
    return { hadirBuka, pulangBuka: sekarang >= kemarinJ.pulangMulai, tanggalAktif: kemarin(date), jadwalPulang: kemarinJ, sekarang };
  }
  const pulangBuka = !hariIni.libur && (hariIni.mode === 'BEBAS' || (!hariIni.lintasHari && sekarang >= hariIni.pulangMulai && sekarang < hariIni.pulangSelesai));
  return { hadirBuka, pulangBuka, tanggalAktif: date, jadwalPulang: hariIni, sekarang };
}

export function ringkasJadwal(j: JadwalPkl) {
  const bebas = j.mode === 'BEBAS';
  return {
    mode: j.mode,
    sumber: j.sumber,
    libur: j.libur,
    namaShift: j.namaShift,
    hadirMulai: j.hadirMulai,
    hadirSelesai: j.hadirSelesai,
    pulangMulai: j.pulangMulai,
    pulangSelesai: j.pulangSelesai,
    lintasHari: j.lintasHari,
    catatan: j.catatan,
    labelHadir: j.libur ? 'Libur' : bebas ? 'Bebas' : `${labelMenit(j.hadirMulai)}–${labelMenit(j.hadirSelesai)} WIB`,
    labelPulang: j.libur ? 'Libur' : bebas ? 'Bebas' : `${labelMenit(j.pulangMulai)}–${labelMenit(j.pulangSelesai)} WIB${j.lintasHari ? ' (hari berikutnya)' : ''}`,
  };
}

export function labelEntriPola(entri: string | undefined, shiftList: ShiftPkl[]) {
  if (entri === 'LIBUR') return 'Libur';
  if (entri === 'BEBAS') return 'Jam bebas';
  return shiftList.find((s) => s.id === entri)?.nama ?? bacaEntriJam(entri)?.nama ?? 'Normal';
}

export type AturanDokumentasi = { bebas: boolean; mulai: number; selesai: number };

export const ATURAN_DOKUMENTASI_BAWAAN: AturanDokumentasi = { bebas: false, mulai: 11 * 60, selesai: 13 * 60 };

export function jendelaDokumentasi(j: JadwalPkl, aturan: AturanDokumentasi = ATURAN_DOKUMENTASI_BAWAAN) {
  if (j.mode === 'BEBAS' || aturan.bebas) return { bebas: true, mulai: 0, selesai: 1440 };
  if (j.mode === 'KHUSUS') {
    const durasi = (j.pulangMulai - j.hadirMulai + 1440) % 1440;
    const tengah = (j.hadirMulai + Math.round(durasi / 2)) % 1440;
    return { bebas: false, mulai: (tengah - 60 + 1440) % 1440, selesai: (tengah + 60) % 1440 };
  }
  return { bebas: false, mulai: aturan.mulai, selesai: aturan.selesai };
}

export function statusDokumentasi(hariIni: JadwalPkl, kemarinJ: JadwalPkl, aturan: AturanDokumentasi = ATURAN_DOKUMENTASI_BAWAAN, at: Date = new Date()) {
  const { hour, minute, date } = jakartaParts(at);
  const sekarang = hour * 60 + minute;
  const pakaiKemarin = !kemarinJ.libur && kemarinJ.lintasHari && sekarang < kemarinJ.pulangSelesai;
  const j = pakaiKemarin ? kemarinJ : hariIni;
  const tanggal = pakaiKemarin ? kemarin(date) : date;
  if (j.libur) return { buka: false, tanggal, label: 'Libur', mulai: 0, selesai: 0, bebas: false };
  const w = jendelaDokumentasi(j, aturan);
  const buka = w.bebas || (w.mulai < w.selesai ? sekarang >= w.mulai && sekarang < w.selesai : sekarang >= w.mulai || sekarang < w.selesai);
  return {
    buka,
    tanggal,
    label: w.bebas ? 'Bebas' : `${labelMenit(w.mulai)}–${labelMenit(w.selesai)} WIB`,
    mulai: w.mulai,
    selesai: w.selesai,
    bebas: w.bebas,
  };
}
