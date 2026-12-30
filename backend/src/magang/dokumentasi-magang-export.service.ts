import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import sharp from 'sharp';
import { promises as fs } from 'fs';
import { join, normalize } from 'path';
import type { DataMingguDokumentasi } from './dokumentasi-magang.service';
import { tglDMY } from '../common/utils/tanggal-dmy.util';

const UPLOADS_ROOT = join(process.cwd(), 'uploads');
const FONT_REGULAR = join(process.cwd(), 'src', 'assets', 'fonts', 'Satoshi-Regular.ttf');
const FONT_BOLD = join(process.cwd(), 'src', 'assets', 'fonts', 'Satoshi-Bold.ttf');
const UNGU = '#D7263D';
const UNGU_MUDA = '#FDECEE';
const GARIS = '#9CA3AF';

type Gambar = { buffer: Buffer; width: number; height: number };

async function bacaGambar(url?: string | null): Promise<Gambar | null> {
  if (!url || !url.startsWith('/uploads/')) return null;
  const path = normalize(join(process.cwd(), url));
  if (!path.startsWith(UPLOADS_ROOT)) return null;
  try {
    const mentah = await fs.readFile(path);
    const { data, info } = await sharp(mentah)
      .rotate()
      .resize({ width: 700, height: 700, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 78 })
      .toBuffer({ resolveWithObject: true });
    return { buffer: data, width: info.width, height: info.height };
  } catch {
    return null;
  }
}

function hariTanggal(t: string) {
  const d = new Date(`${t}T00:00:00Z`);
  const hari = d.toLocaleDateString('id-ID', { weekday: 'long', timeZone: 'UTC' });
  const tgl = tglDMY(t);
  return { hari, tgl };
}

function tanggalPanjang(t: string) {
  const { tgl } = hariTanggal(t);
  return tgl;
}

function periode(data: DataMingguDokumentasi) {
  const list = data.tanggalList;
  return `${tanggalPanjang(list[0])} - ${tanggalPanjang(list[list.length - 1])}`;
}

function muat(w: number, h: number, maxW: number, maxH: number) {
  const skala = Math.min(maxW / w, maxH / h);
  return { width: Math.round(w * skala), height: Math.round(h * skala) };
}

@Injectable()
export class DokumentasiMagangExportService {
  async pdf(data: DataMingguDokumentasi): Promise<Buffer> {
    const gambar = await Promise.all(data.tanggalList.map((t) => bacaGambar(data.items[t]?.foto)));
    const doc = new PDFDocument({ size: 'A4', margin: 32 });
    doc.registerFont('Satoshi', FONT_REGULAR);
    doc.registerFont('Satoshi-Bold', FONT_BOLD);
    const potongan: Buffer[] = [];
    doc.on('data', (c: Buffer) => potongan.push(c));
    const selesai = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(potongan))));

    const kiri = 32;
    const lebar = doc.page.width - 64;
    let y = 30;

    doc.font('Satoshi-Bold').fontSize(13).fillColor(UNGU).text('LAPORAN DOKUMENTASI PROJECT PKL', kiri, y, { width: lebar, align: 'center' });
    y += 18;
    doc.font('Satoshi').fontSize(8.5).fillColor('#475569').text(`Periode ${periode(data)}`, kiri, y, { width: lebar, align: 'center' });
    y += 18;

    const identitas: [string, string][] = [
      ['Nama Siswa', data.siswa.nama],
      ['NIS', data.siswa.nis || '-'],
      ['Kelas', data.siswa.kelas || '-'],
      ['Tempat PKL', data.tempatMagang?.namaTempat || '-'],
    ];
    const kolomId = lebar / 2;
    identitas.forEach(([label, nilai], i) => {
      const x = kiri + (i % 2) * kolomId;
      const yy = y + Math.floor(i / 2) * 13;
      doc.font('Satoshi').fontSize(8.5).fillColor('#64748B').text(label, x, yy, { width: 62 });
      doc.font('Satoshi-Bold').fontSize(8.5).fillColor('#0F172A').text(`: ${nilai}`, x + 62, yy, { width: kolomId - 68, lineBreak: false, ellipsis: true });
    });
    y += 32;

    const kolom = [88, 175, 160, lebar - 88 - 175 - 160];
    const judul = ['Tanggal', 'Deskripsi', 'Gambar', 'TTD Instruktur'];
    const tinggiJudul = 20;
    const ruangTtd = 118;
    const tinggiBaris = Math.floor((doc.page.height - 32 - y - tinggiJudul - ruangTtd) / 7);

    let x = kiri;
    doc.rect(kiri, y, lebar, tinggiJudul).fill(UNGU);
    judul.forEach((j, i) => {
      doc.font('Satoshi-Bold').fontSize(8.5).fillColor('#FFFFFF').text(j, x, y + 6, { width: kolom[i], align: 'center' });
      x += kolom[i];
    });
    y += tinggiJudul;

    data.tanggalList.forEach((t, i) => {
      const item = data.items[t];
      if (i % 2 === 1) doc.rect(kiri, y, lebar, tinggiBaris).fill(UNGU_MUDA);
      const { hari, tgl } = hariTanggal(t);
      let cx = kiri;
      doc.font('Satoshi-Bold').fontSize(8.5).fillColor('#0F172A').text(hari, cx + 6, y + 8, { width: kolom[0] - 12 });
      doc.font('Satoshi').fontSize(7.5).fillColor('#475569').text(tgl, cx + 6, y + 20, { width: kolom[0] - 12 });
      if (item) doc.font('Satoshi').fontSize(7).fillColor('#2962FF').text(`Dikirim ${item.waktuKirim} WIB`, cx + 6, y + 42, { width: kolom[0] - 12 });
      cx += kolom[0];

      if (item) {
        doc.font('Satoshi').fontSize(7.5).fillColor('#1E293B').text(item.deskripsi, cx + 6, y + 6, {
          width: kolom[1] - 12,
          height: tinggiBaris - 12,
          ellipsis: true,
        });
      } else {
        doc.font('Satoshi').fontSize(7.5).fillColor('#94A3B8').text(data.libur?.includes(t) ? data.keterangan?.[t] ?? 'Libur' : 'Tidak ada dokumentasi', cx + 6, y + tinggiBaris / 2 - 5, { width: kolom[1] - 12, align: 'center' });
      }
      cx += kolom[1];

      const g = gambar[i];
      if (g) {
        const ukuran = muat(g.width, g.height, kolom[2] - 10, tinggiBaris - 10);
        doc.image(g.buffer, cx + (kolom[2] - ukuran.width) / 2, y + (tinggiBaris - ukuran.height) / 2, ukuran);
      } else {
        doc.font('Satoshi').fontSize(7.5).fillColor('#94A3B8').text('-', cx, y + tinggiBaris / 2 - 5, { width: kolom[2], align: 'center' });
      }
      y += tinggiBaris;
    });

    const atas = y - tinggiBaris * 7 - tinggiJudul;
    doc.lineWidth(0.6).strokeColor(GARIS);
    doc.rect(kiri, atas, lebar, y - atas).stroke();
    let gx = kiri;
    kolom.slice(0, 3).forEach((w) => {
      gx += w;
      doc.moveTo(gx, atas).lineTo(gx, y).stroke();
    });
    for (let i = 0; i <= 7; i++) {
      const gy = atas + tinggiJudul + i * tinggiBaris;
      doc.moveTo(kiri, gy).lineTo(kiri + lebar, gy).stroke();
    }

    y += 16;
    const lebarTtd = lebar / 2;
    const blok = [
      { peran: 'Guru Pembimbing', nama: data.guruPembimbing?.nama ?? '', sub: data.guruPembimbing?.nip ? `NIP. ${data.guruPembimbing.nip}` : 'NIP. ' },
      { peran: 'Instruktur', nama: '', sub: data.tempatMagang?.namaTempat ?? '' },
    ];
    blok.forEach((b, i) => {
      const bx = kiri + i * lebarTtd;
      doc.font('Satoshi').fontSize(9).fillColor('#0F172A').text('Mengetahui,', bx, y, { width: lebarTtd, align: 'center' });
      doc.font('Satoshi-Bold').fontSize(9).fillColor('#0F172A').text(b.peran, bx, y + 12, { width: lebarTtd, align: 'center' });
      const garisY = y + 70;
      doc.font('Satoshi-Bold').fontSize(9).fillColor('#0F172A').text(b.nama || ' ', bx, garisY - 12, { width: lebarTtd, align: 'center' });
      doc.moveTo(bx + 45, garisY).lineTo(bx + lebarTtd - 45, garisY).lineWidth(0.7).strokeColor('#0F172A').stroke();
      doc.font('Satoshi').fontSize(8).fillColor('#475569').text(b.sub, bx, garisY + 4, { width: lebarTtd, align: 'center' });
    });

    doc.end();
    return selesai;
  }

  async excel(data: DataMingguDokumentasi): Promise<Buffer> {
    const gambar = await Promise.all(data.tanggalList.map((t) => bacaGambar(data.items[t]?.foto)));
    const wb = new ExcelJS.Workbook();
    wb.creator = 'LMS AKL';
    wb.created = new Date();
    const ws = wb.addWorksheet('Dokumentasi Project', {
      pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 1, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } },
    });
    ws.columns = [{ width: 20 }, { width: 42 }, { width: 34 }, { width: 22 }];
    const tepi: Partial<ExcelJS.Borders> = {
      top: { style: 'thin', color: { argb: 'FF9CA3AF' } },
      left: { style: 'thin', color: { argb: 'FF9CA3AF' } },
      bottom: { style: 'thin', color: { argb: 'FF9CA3AF' } },
      right: { style: 'thin', color: { argb: 'FF9CA3AF' } },
    };

    ws.mergeCells('A1:D1');
    ws.getCell('A1').value = 'LAPORAN DOKUMENTASI PROJECT PKL';
    ws.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FFD7263D' } };
    ws.getCell('A1').alignment = { horizontal: 'center' };
    ws.mergeCells('A2:D2');
    ws.getCell('A2').value = `Periode ${periode(data)}`;
    ws.getCell('A2').alignment = { horizontal: 'center' };
    ws.getCell('A2').font = { size: 10, color: { argb: 'FF475569' } };

    const identitas: [string, string][] = [
      ['Nama Siswa', data.siswa.nama],
      ['NIS', data.siswa.nis || '-'],
      ['Kelas', data.siswa.kelas || '-'],
      ['Tempat PKL', data.tempatMagang?.namaTempat || '-'],
    ];
    identitas.forEach(([label, nilai], i) => {
      const r = 4 + i;
      ws.getCell(`A${r}`).value = label;
      ws.getCell(`A${r}`).font = { color: { argb: 'FF64748B' } };
      ws.mergeCells(`B${r}:D${r}`);
      ws.getCell(`B${r}`).value = `: ${nilai}`;
      ws.getCell(`B${r}`).font = { bold: true };
    });

    const barisJudul = 9;
    const judul = ws.getRow(barisJudul);
    judul.values = ['Tanggal', 'Deskripsi', 'Gambar', 'TTD Instruktur'];
    judul.height = 22;
    judul.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD7263D' } };
      c.alignment = { horizontal: 'center', vertical: 'middle' };
      c.border = tepi;
    });

    const tinggiPt = 96;
    const tinggiPx = Math.round(tinggiPt * (96 / 72));
    const lebarGambarPx = Math.round(34 * 7.5);
    data.tanggalList.forEach((t, i) => {
      const item = data.items[t];
      const { hari, tgl } = hariTanggal(t);
      const nomor = barisJudul + 1 + i;
      const row = ws.getRow(nomor);
      row.height = tinggiPt;
      row.getCell(1).value = item ? `${hari}\n${tgl}\nDikirim ${item.waktuKirim} WIB` : `${hari}\n${tgl}`;
      row.getCell(2).value = item ? item.deskripsi : data.libur?.includes(t) ? data.keterangan?.[t] ?? 'Libur' : 'Tidak ada dokumentasi';
      row.getCell(3).value = gambar[i] ? '' : '-';
      row.getCell(4).value = '';
      for (let c = 1; c <= 4; c++) {
        const cell = row.getCell(c);
        cell.border = tepi;
        cell.alignment = { vertical: 'middle', horizontal: c === 2 ? 'left' : 'center', wrapText: true };
        if (c === 1) cell.font = { bold: true, size: 10 };
        if (c === 2) cell.font = { size: 10, color: { argb: item ? 'FF1E293B' : 'FF94A3B8' } };
        if (i % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDECEE' } };
      }
      const g = gambar[i];
      if (g) {
        const ukuran = muat(g.width, g.height, lebarGambarPx - 12, tinggiPx - 12);
        const id = wb.addImage({ buffer: g.buffer, extension: 'jpeg' } as unknown as ExcelJS.Image);
        ws.addImage(id, {
          tl: { col: 2 + ((lebarGambarPx - ukuran.width) / 2) / lebarGambarPx, row: nomor - 1 + ((tinggiPx - ukuran.height) / 2) / tinggiPx },
          ext: ukuran,
          editAs: 'oneCell',
        } as ExcelJS.ImagePosition & { editAs?: string });
      }
    });

    const awalTtd = barisJudul + 9;
    const blok = [
      { kol: ['A', 'B'], peran: 'Guru Pembimbing', nama: data.guruPembimbing?.nama ?? '', sub: data.guruPembimbing?.nip ? `NIP. ${data.guruPembimbing.nip}` : 'NIP. ' },
      { kol: ['C', 'D'], peran: 'Instruktur', nama: '', sub: data.tempatMagang?.namaTempat ?? '' },
    ];
    blok.forEach((b) => {
      const isi: [number, string, Partial<ExcelJS.Font>][] = [
        [awalTtd, 'Mengetahui,', {}],
        [awalTtd + 1, b.peran, { bold: true }],
        [awalTtd + 5, b.nama ? b.nama : '(.................................)', { bold: true, underline: !!b.nama }],
        [awalTtd + 6, b.sub, { color: { argb: 'FF475569' } }],
      ];
      isi.forEach(([r, teks, font]) => {
        ws.mergeCells(`${b.kol[0]}${r}:${b.kol[1]}${r}`);
        const c = ws.getCell(`${b.kol[0]}${r}`);
        c.value = teks;
        c.font = font;
        c.alignment = { horizontal: 'center' };
      });
    });

    const hasil = await wb.xlsx.writeBuffer();
    return Buffer.from(hasil as ArrayBuffer);
  }
}
