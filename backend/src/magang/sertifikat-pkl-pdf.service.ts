import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import sharp from 'sharp';
import { join, normalize } from 'path';
import { existsSync, promises as fs } from 'fs';

export type SertifikatPklPdfData = {
  nama: string;
  kelas: string;
  nomor: string;
  tahunAjaran: string;
  tanggalMulai: Date;
  tanggalSelesai: Date | null;
  instansi: string;
  pimpinan: string;
  /** Jabatan pimpinan dari data sertifikat; kosong = "Pimpinan". */
  jabatanPimpinan?: string | null;
  foto: string | null;
  baris: { label: string; nilai: number }[];
  jumlah: number;
  rataRata: number;
};

const KEPALA_SEKOLAH = 'Amin Zaenudin, SE.';
const PROGRAM_KEAHLIAN = 'Akuntansi dan Keuangan Lembaga';
const TEMPAT = 'Batang';
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const ASET = join(process.cwd(), 'src', 'assets');
const FONT = (f: string) => join(ASET, 'fonts', f);
const UPLOADS_ROOT = join(process.cwd(), 'uploads');
const TEKS = '#1F1F1F';

export type JenisBackgroundPkl = 'sertifikat' | 'nilai';
export const FOLDER_BACKGROUND_PKL = join(process.cwd(), 'storage', 'sertifikat-pkl');
export const pathBackgroundPkl = (jenis: JenisBackgroundPkl) => join(FOLDER_BACKGROUND_PKL, `background-${jenis}.jpg`);
const pathBawaan = (jenis: JenisBackgroundPkl) => join(ASET, 'sertifikat-pkl', `background-${jenis}.jpg`);
export function backgroundAktifPkl(jenis: JenisBackgroundPkl) {
  const kustom = pathBackgroundPkl(jenis);
  if (existsSync(kustom)) return kustom;
  const bawaan = pathBawaan(jenis);
  return existsSync(bawaan) ? bawaan : null;
}

function tanggalIndo(d: Date) {
  return `${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function hariIniWib() {
  const d = new Date(Date.now() + 7 * 3600 * 1000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

async function bacaFoto(url: string | null) {
  if (!url || !url.startsWith('/uploads/')) return null;
  const path = normalize(join(process.cwd(), url));
  if (!path.startsWith(UPLOADS_ROOT)) return null;
  try {
    const buf = await fs.readFile(path);
    return await sharp(buf).rotate().resize(300, 400, { fit: 'cover', position: 'attention' }).flatten({ background: '#FFFFFF' }).jpeg({ quality: 85 }).toBuffer();
  } catch {
    return null;
  }
}

@Injectable()
export class SertifikatPklPdfService {
  async build(data: SertifikatPklPdfData): Promise<Buffer> {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, autoFirstPage: false, info: { Title: `Sertifikat PKL ${data.nama}` } });
    doc.registerFont('Isi', FONT('Poppins-Regular.ttf'));
    doc.registerFont('IsiSemi', FONT('Poppins-SemiBold.ttf'));
    doc.registerFont('IsiTebal', FONT('Poppins-Bold.ttf'));
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    const foto = await bacaFoto(data.foto);
    this.halamanSertifikat(doc, data, foto);
    this.halamanNilai(doc, data);
    doc.end();
    return done;
  }

  private teksMuat(doc: PDFKit.PDFDocument, font: string, teks: string, ukuran: number, minimal: number, lebar: number) {
    doc.font(font);
    let u = ukuran;
    while (u > minimal && doc.fontSize(u).widthOfString(teks) > lebar) u -= 0.5;
    doc.fontSize(u);
    return u;
  }

  private halamanSertifikat(doc: PDFKit.PDFDocument, data: SertifikatPklPdfData, foto: Buffer | null) {
    doc.addPage({ size: 'A4', layout: 'landscape', margin: 0 });
    const W = doc.page.width;
    const H = doc.page.height;
    const bg = backgroundAktifPkl('sertifikat');
    if (bg) doc.image(bg, 0, 0, { width: W, height: H });

    doc.font('IsiTebal').fontSize(12).fillColor(TEKS).text(data.nomor, 0, 198, { width: W, align: 'center' });

    doc.font('IsiSemi').fontSize(11).text('Diberikan Kepada :', 0, 246, { width: W, align: 'center' });

    const xLabel = 222;
    const xTitik = 352;
    const xNilai = 364;
    const lebarNilai = W - xNilai - 190;
    const isian: [string, string][] = [
      ['Nama', data.nama.trim().replace(/\s+/g, ' ').toUpperCase()],
      ['Kelas', data.kelas.toUpperCase()],
      ['Program Keahlian', PROGRAM_KEAHLIAN],
    ];
    isian.forEach(([label, nilai], i) => {
      const y = 272 + i * 21;
      doc.font('IsiSemi').fontSize(11).fillColor(TEKS).text(label, xLabel, y, { lineBreak: false });
      doc.text(':', xTitik, y, { lineBreak: false });
      const u = this.teksMuat(doc, 'IsiTebal', nilai, 11, 8, lebarNilai);
      doc.text(nilai, xNilai, y + (11 - u) / 2, { width: lebarNilai, lineBreak: false });
    });

    const mulai = tanggalIndo(data.tanggalMulai);
    const selesai = data.tanggalSelesai ? tanggalIndo(data.tanggalSelesai) : '-';
    doc.font('IsiSemi').fontSize(11.5).fillColor(TEKS);
    doc.text(`Telah mengikuti Praktik Kerja Lapangan (PKL) Tahun Ajaran ${data.tahunAjaran.replace('/', ' / ')}`, 0, 348, { width: W, align: 'center' });
    doc.text(`mulai tanggal ${mulai} s/d ${selesai} di`, 0, 368, { width: W, align: 'center' });
    const lebarInstansi = W - 300;
    const ui = this.teksMuat(doc, 'IsiTebal', data.instansi, 13, 9, lebarInstansi);
    doc.text(data.instansi, 150, 390 + (13 - ui) / 2, { width: lebarInstansi, align: 'center', lineBreak: false });

    const yTtd = 440;
    const xKiri = 196;
    const lebarKiri = 170;
    doc.font('Isi').fontSize(9).fillColor(TEKS);
    doc.text('Mengetahui,', xKiri, yTtd + 12, { width: lebarKiri });
    doc.text("Kepala SMK Ma'arif NU 01 Limpung", xKiri, yTtd + 25, { width: lebarKiri });
    doc.font('IsiTebal').fontSize(9.5).text(KEPALA_SEKOLAH, xKiri, yTtd + 88, { width: lebarKiri });

    const lebarFoto = 85;
    const tinggiFoto = 113;
    const xFoto = (W - lebarFoto) / 2;
    const yFoto = yTtd - 8;
    if (foto) {
      doc.image(foto, xFoto, yFoto, { width: lebarFoto, height: tinggiFoto });
    } else {
      doc.rect(xFoto, yFoto, lebarFoto, tinggiFoto).fill('#FFFFFF');
      doc.font('Isi').fontSize(9).fillColor('#6B7280').text('foto 3x4', xFoto, yFoto + tinggiFoto / 2 - 6, { width: lebarFoto, align: 'center' });
    }
    doc.lineWidth(0.6).rect(xFoto, yFoto, lebarFoto, tinggiFoto).stroke('#6B7280');

    const xKanan = 518;
    const lebarKanan = 210;
    const tanggal = tanggalIndo(data.tanggalSelesai ? new Date(data.tanggalSelesai.getTime() + 7 * 86400000) : hariIniWib());
    doc.font('Isi').fontSize(9).fillColor(TEKS);
    doc.text(`${TEMPAT}, ${tanggal}`, xKanan, yTtd, { width: lebarKanan });
    doc.text(data.jabatanPimpinan || 'Pimpinan', xKanan, yTtd + 13, { width: lebarKanan, lineBreak: false, ellipsis: true });
    doc.font('IsiSemi').fontSize(9).text(data.instansi, xKanan, yTtd + 26, { width: lebarKanan, height: 26, ellipsis: true });
    if (data.pimpinan) {
      this.teksMuat(doc, 'IsiTebal', data.pimpinan, 9.5, 7, lebarKanan);
      doc.text(data.pimpinan, xKanan, yTtd + 88, { width: lebarKanan, lineBreak: false });
    } else {
      doc.lineWidth(0.6).moveTo(xKanan, yTtd + 100).lineTo(xKanan + 160, yTtd + 100).stroke(TEKS);
    }
  }

  private halamanNilai(doc: PDFKit.PDFDocument, data: SertifikatPklPdfData) {
    doc.addPage({ size: 'A4', layout: 'landscape', margin: 0 });
    const W = doc.page.width;
    const H = doc.page.height;
    const bg = backgroundAktifPkl('nilai');
    if (bg) doc.image(bg, 0, 0, { width: W, height: H });
    else doc.rect(0, 0, W, H).fill('#F3F4F6');

    const xTabel = 110;
    const lebarTabel = W - xTabel * 2;
    const lebarNilai = 86;
    const baris = [
      ...data.baris.map((b) => ({ label: b.label, nilai: b.nilai })),
      { label: 'Jumlah', nilai: data.jumlah },
      { label: 'Nilai Rata - Rata', nilai: data.rataRata },
    ];
    const tinggiBaris = Math.min(51, (H - 150) / (baris.length + 1));
    const yTabel = Math.max(60, (H - tinggiBaris * (baris.length + 1)) / 2 - 20);
    const xGaris = xTabel + lebarTabel - lebarNilai;

    doc.font('IsiSemi').fontSize(9.5).fillColor(TEKS);
    doc.text(`Nama  :  ${data.nama.toUpperCase()}`, xTabel, yTabel - 34, { width: lebarTabel, lineBreak: false, ellipsis: true });

    doc.rect(xTabel, yTabel, lebarTabel, tinggiBaris).fill('#000000');
    doc.font('IsiSemi').fontSize(11).fillColor('#FFFFFF');
    doc.text('Keterangan', xTabel, yTabel + tinggiBaris / 2 - 7.5, { width: lebarTabel - lebarNilai, align: 'center' });
    doc.text('Nilai', xGaris, yTabel + tinggiBaris / 2 - 7.5, { width: lebarNilai, align: 'center' });
    doc.lineWidth(0.8).moveTo(xGaris, yTabel).lineTo(xGaris, yTabel + tinggiBaris).stroke('#FFFFFF');

    doc.lineWidth(0.8).strokeColor(TEKS);
    baris.forEach((b, i) => {
      const y = yTabel + (i + 1) * tinggiBaris;
      doc.rect(xTabel, y, lebarTabel, tinggiBaris).fillAndStroke(i % 2 ? '#F4F4F4' : '#FFFFFF', TEKS);
      doc.moveTo(xGaris, y).lineTo(xGaris, y + tinggiBaris).stroke();
      const lebarLabel = lebarTabel - lebarNilai - 50;
      doc.font('IsiSemi').fontSize(11).fillColor(TEKS);
      const tinggiTeks = doc.heightOfString(b.label, { width: lebarLabel });
      doc.text(b.label, xTabel + 30, y + (tinggiBaris - tinggiTeks) / 2 + 1, { width: lebarLabel });
      doc.font('IsiSemi').fontSize(11.5).text(String(b.nilai), xGaris, y + tinggiBaris / 2 - 7, { width: lebarNilai, align: 'center' });
    });
  }
}
