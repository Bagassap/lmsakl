import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import sharp from 'sharp';
import { promises as fs } from 'fs';
import { join, normalize } from 'path';
import { tglDMY } from '../common/utils/tanggal-dmy.util';

type Kunjungan = {
  namaTempat: string; tanggal: string; jenis: string; ditemui: string | null; temuan: string; tindakLanjut: string | null;
  foto: string[]; siswa: { nama: string }[]; pembuat: { nama: string };
};

const FONT = (f: string) => join(process.cwd(), 'src', 'assets', 'fonts', f);
const UNGU = '#D7263D';
const TEKS = '#1F1F1F';
const ABU = '#64748B';
const LABEL_JENIS: Record<string, string> = { PENERJUNAN: 'Penerjunan', PENGANTARAN: 'Penerjunan', MONITORING: 'Monitoring', PENJEMPUTAN: 'Penjemputan', LAINNYA: 'Lainnya' };

function tgl(ymd: string) {
  return tglDMY(ymd);
}

async function bacaFoto(url: string) {
  if (!url.startsWith('/uploads/')) return null;
  const p = normalize(join(process.cwd(), url));
  if (!p.startsWith(join(process.cwd(), 'uploads'))) return null;
  try {
    return await sharp(await fs.readFile(p)).rotate().resize(600, 450, { fit: 'cover' }).jpeg({ quality: 78 }).toBuffer();
  } catch {
    return null;
  }
}

@Injectable()
export class KunjunganPklPdfService {
  async build(judulGuru: string, tp: string, daftar: Kunjungan[]): Promise<Buffer> {
    const doc = new PDFDocument({ size: 'A4', margins: { top: 50, bottom: 50, left: 50, right: 50 }, info: { Title: 'Laporan Monitoring PKL' } });
    doc.registerFont('Isi', FONT('Poppins-Regular.ttf'));
    doc.registerFont('Semi', FONT('Poppins-SemiBold.ttf'));
    doc.registerFont('Tebal', FONT('Poppins-Bold.ttf'));
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    const done = new Promise<Buffer>((res, rej) => { doc.on('end', () => res(Buffer.concat(chunks))); doc.on('error', rej); });

    const W = doc.page.width - 100;
    const X = 50;
    doc.font('Tebal').fontSize(14).fillColor(TEKS).text('LAPORAN MONITORING PRAKTIK KERJA LAPANGAN', X, 50, { width: W, align: 'center' });
    doc.font('Semi').fontSize(10).fillColor(ABU).text(`SMK Ma'arif NU 01 Limpung · Tahun Pelajaran ${tp}`, { width: W, align: 'center' });
    doc.moveDown(0.4);
    doc.font('Isi').fontSize(10).fillColor(TEKS).text(`Guru Pembimbing: ${judulGuru}`, { width: W, align: 'center' });
    doc.moveTo(X, doc.y + 8).lineTo(X + W, doc.y + 8).lineWidth(1.2).stroke(UNGU);
    doc.y += 18;

    if (!daftar.length) doc.font('Isi').fontSize(10).fillColor(ABU).text('Belum ada catatan kunjungan.', X, doc.y, { width: W, align: 'center' });

    const bawah = () => doc.page.height - 50;
    const pastikan = (tinggi: number) => { if (doc.y + tinggi > bawah()) doc.addPage(); };

    for (let i = 0; i < daftar.length; i++) {
      const k = daftar[i];
      pastikan(120);
      const yAwal = doc.y;
      doc.roundedRect(X, yAwal, W, 24, 6).fill(UNGU);
      doc.font('Tebal').fontSize(10).fillColor('#FFFFFF').text(`${i + 1}. ${k.namaTempat}`, X + 10, yAwal + 6, { width: W - 160, lineBreak: false, ellipsis: true });
      doc.font('Semi').fontSize(9).text(`${tgl(k.tanggal)} · ${LABEL_JENIS[k.jenis] ?? k.jenis}`, X + W - 160, yAwal + 7, { width: 150, align: 'right' });
      doc.y = yAwal + 32;

      const baris = (label: string, isi: string) => {
        pastikan(30);
        const y = doc.y;
        doc.font('Semi').fontSize(9).fillColor(ABU).text(label, X + 4, y, { width: 110 });
        doc.font('Isi').fontSize(9.5).fillColor(TEKS).text(isi, X + 118, y, { width: W - 122 });
        doc.y = Math.max(doc.y, y + 14) + 3;
      };
      if (k.ditemui) baris('Ditemui', k.ditemui);
      if (k.siswa.length) baris('Siswa', k.siswa.map((s) => s.nama).join(', '));
      baris('Temuan', k.temuan);
      baris('Tindak lanjut', k.tindakLanjut || '-');
      if (judulGuru === 'Semua guru pembimbing') baris('Dicatat oleh', k.pembuat.nama);

      const foto = (await Promise.all(k.foto.map(bacaFoto))).filter((b) => b !== null) as Buffer[];
      if (foto.length) {
        const kolom = 3;
        const jarak = 8;
        const lebar = (W - jarak * (kolom - 1)) / kolom;
        const tinggi = lebar * 0.75;
        for (let f = 0; f < foto.length; f += kolom) {
          pastikan(tinggi + 8);
          const y = doc.y;
          foto.slice(f, f + kolom).forEach((b, j) => doc.image(b, X + j * (lebar + jarak), y, { width: lebar, height: tinggi }));
          doc.y = y + tinggi + jarak;
        }
      }
      doc.y += 12;
    }

    pastikan(110);
    const hari = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    const xTtd = X + W - 200;
    const yTtd = doc.y + 10;
    doc.font('Isi').fontSize(10).fillColor(TEKS);
    doc.text(`Batang, ${tgl(hari)}`, xTtd, yTtd, { width: 200 });
    doc.text('Guru Pembimbing', xTtd, yTtd + 14, { width: 200 });
    doc.font('Tebal').text(judulGuru === 'Semua guru pembimbing' ? '( ........................................ )' : judulGuru, xTtd, yTtd + 72, { width: 200 });

    doc.end();
    return done;
  }
}
