import ExcelJS from 'exceljs';
import { promises as fs } from 'fs';
import { join, normalize } from 'path';
import { getStaticMapImage } from './static-map.util';
import { tglDMY } from './tanggal-dmy.util';

export type BarisDetailAbsensi = {
  tanggal: string;
  nis: string | null;
  nama: string;
  status: string | null;
  waktuAbsen?: string | null;
  catatan?: string | null;
  foto?: string | null;
  ttd?: string | null;
  lokasi?: string | null;
  waktuPulang?: string | null;
  catatanPulang?: string | null;
  fotoPulang?: string | null;
  ttdPulang?: string | null;
  lokasiPulang?: string | null;
};

const LABEL: Record<string, string> = { HADIR: 'Hadir', IZIN: 'Izin', SAKIT: 'Sakit', ALPA: 'Alpa', LIBUR: 'Libur' };
const FONT_STATUS: Record<string, string> = { HADIR: 'FF059669', IZIN: 'FF6334F4', SAKIT: 'FFD97706', ALPA: 'FFDC2626', LIBUR: 'FF64748B' };
const UNGU = 'FFD7263D';
const KOSONG = { color: { argb: 'FFCBD5E1' }, italic: true };
const TAUTAN = { color: { argb: 'FF2563EB' }, underline: true };
const FOTO = { width: 80, height: 80 };
const TTD = { width: 100, height: 50 };
const PETA = { width: 120, height: 90 };
const TINGGI_MEDIA = 76;
const UPLOADS = join(process.cwd(), 'uploads');

async function bacaFoto(url?: string | null): Promise<Buffer | null> {
  if (!url || !url.startsWith('/uploads/')) return null;
  const path = normalize(join(process.cwd(), url));
  if (!path.startsWith(UPLOADS)) return null;
  try {
    return await fs.readFile(path);
  } catch {
    return null;
  }
}

function bacaTtd(ttd?: string | null): Buffer | null {
  if (!ttd) return null;
  const m = /^data:image\/(png|jpe?g);base64,([a-zA-Z0-9+/=]+)$/.exec(ttd.trim());
  if (!m) return null;
  try {
    return Buffer.from(m[2], 'base64');
  } catch {
    return null;
  }
}

function jenisGambar(b: Buffer): 'png' | 'jpeg' | 'gif' | null {
  if (b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length >= 6 && b.subarray(0, 3).toString('ascii') === 'GIF') return 'gif';
  return null;
}

function urlMaps(lokasi?: string | null): string | null {
  if (!lokasi) return null;
  const [lat, lng] = lokasi.split(',').map((x) => x?.trim());
  if (!lat || !lng || Number.isNaN(Number(lat)) || Number.isNaN(Number(lng))) return null;
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

function sisip(wb: ExcelJS.Workbook, ws: ExcelJS.Worksheet, row: ExcelJS.Row, kolom: number, buf: Buffer | null, ukuran: { width: number; height: number }) {
  const cell = row.getCell(kolom);
  const ext = buf ? jenisGambar(buf) : null;
  if (!buf || !ext) {
    cell.value = '-';
    cell.font = KOSONG;
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    return false;
  }
  cell.value = '';
  const id = wb.addImage({ buffer: buf, extension: ext } as unknown as ExcelJS.Image);
  ws.addImage(id, { tl: { col: kolom - 1 + 0.08, row: row.number - 1 + 0.08 }, ext: ukuran, editAs: 'oneCell' } as ExcelJS.ImagePosition & { editAs?: string });
  return true;
}

function isiLokasi(cell: ExcelJS.Cell, lokasi?: string | null) {
  const url = urlMaps(lokasi);
  if (url && lokasi) {
    cell.value = { text: lokasi, hyperlink: url };
    cell.font = TAUTAN;
  } else {
    cell.value = lokasi || '-';
  }
}

export async function tambahSheetDetailAbsensi(wb: ExcelJS.Workbook, judul: string, baris: BarisDetailAbsensi[], denganPulang = true) {
  const ws = wb.addWorksheet('Detail Absensi', { views: [{ state: 'frozen', ySplit: 3 }] });
  const kolom: { judul: string; lebar: number }[] = [
    { judul: 'No', lebar: 5 },
    { judul: 'Tanggal', lebar: 22 },
    { judul: 'NIS', lebar: 13 },
    { judul: 'Nama', lebar: 28 },
    { judul: 'Status', lebar: 9 },
    { judul: 'Waktu Absen', lebar: 11 },
    { judul: 'Keterangan', lebar: 28 },
    { judul: 'Foto', lebar: 13 },
    { judul: 'Tanda Tangan', lebar: 16 },
    { judul: 'Lokasi', lebar: 24 },
    { judul: 'Peta', lebar: 18 },
    ...(denganPulang
      ? [
          { judul: 'Waktu Pulang', lebar: 11 },
          { judul: 'Keterangan Pulang', lebar: 28 },
          { judul: 'Foto Pulang', lebar: 13 },
          { judul: 'TTD Pulang', lebar: 16 },
          { judul: 'Lokasi Pulang', lebar: 24 },
          { judul: 'Peta Pulang', lebar: 18 },
        ]
      : []),
  ];
  ws.mergeCells(1, 1, 1, kolom.length);
  ws.getCell(1, 1).value = judul;
  ws.getCell(1, 1).font = { bold: true, size: 14 };
  const header = ws.getRow(3);
  header.values = kolom.map((k) => k.judul);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  header.height = 22;
  kolom.forEach((k, i) => {
    header.getCell(i + 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: UNGU } };
    ws.getColumn(i + 1).width = k.lebar;
  });

  for (const [i, b] of baris.entries()) {
    const libur = b.status === 'LIBUR';
    const row = ws.addRow([
      i + 1,
      tglDMY(b.tanggal, { hari: 'long' }),
      b.nis ?? '-',
      b.nama,
      b.status ? (LABEL[b.status] ?? b.status) : '-',
      b.waktuAbsen || '-',
      b.catatan || '-',
    ]);
    row.alignment = { vertical: 'middle', wrapText: true };
    [1, 5, 6].forEach((c) => { row.getCell(c).alignment = { vertical: 'middle', horizontal: 'center' }; });
    if (b.status) row.getCell(5).font = { bold: true, color: { argb: FONT_STATUS[b.status] ?? 'FF334155' } };
    isiLokasi(row.getCell(10), b.lokasi);
    const [foto, peta, fotoP, petaP] = await Promise.all([
      bacaFoto(b.foto),
      getStaticMapImage(b.lokasi),
      denganPulang ? bacaFoto(b.fotoPulang) : Promise.resolve(null),
      denganPulang ? getStaticMapImage(b.lokasiPulang) : Promise.resolve(null),
    ]);
    const media = [
      sisip(wb, ws, row, 8, foto, FOTO),
      sisip(wb, ws, row, 9, bacaTtd(b.ttd), TTD),
      sisip(wb, ws, row, 11, peta, PETA),
    ];
    if (denganPulang) {
      row.getCell(12).value = libur ? 'Libur' : b.waktuPulang || '-';
      row.getCell(12).alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell(13).value = b.catatanPulang || '-';
      isiLokasi(row.getCell(16), b.lokasiPulang);
      media.push(
        sisip(wb, ws, row, 14, fotoP, FOTO),
        sisip(wb, ws, row, 15, bacaTtd(b.ttdPulang), TTD),
        sisip(wb, ws, row, 17, petaP, PETA),
      );
    }
    if (media.some(Boolean)) row.height = TINGGI_MEDIA;
  }
  if (baris.length === 0) ws.addRow(['', 'Tidak ada data absensi pada periode ini']);
  return ws;
}
