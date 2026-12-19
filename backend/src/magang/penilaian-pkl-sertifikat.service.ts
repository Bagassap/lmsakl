import { BadRequestException, Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { existsSync } from 'fs';
import { join } from 'path';
import { ELEMEN_PKL, PenilaianPklService, predikat, type Pengguna } from './penilaian-pkl.service';

type Detail = Awaited<ReturnType<PenilaianPklService['detailInstansi']>>;
type SiswaDetail = Detail['siswa'][number];

const LOGO_KIRI = join(process.cwd(), 'src', 'assets', 'kop', 'lp-maarif-nu.jpg');
const LOGO_KANAN = join(process.cwd(), 'src', 'assets', 'kop', 'smk-maarif-nu-01-limpung.png');

const R = 'Times-Roman';
const B = 'Times-Bold';
const I = 'Times-Italic';
const HIJAU = '#0B5D33';
const EMAS = '#B8902F';
const TINTA = '#1A1A1A';
const KERTAS = '#FFFDF6';

const W = 841.89;
const H = 595.28;

function angka(n: number | null | undefined) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '-';
  return Number.isInteger(n) ? String(n) : n.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

function tanggal(d: Date | string | null | undefined) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
}

function namaFile(v: string) {
  return v.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Siswa';
}

/** "KAB. BATANG" / "Kabupaten Batang" → "Batang". */
function kota(v: string | null | undefined) {
  const t = (v ?? '').replace(/^\s*(kabupaten|kab\.?|kota)\s+/i, '').trim();
  if (!t) return 'Batang';
  return t.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}

const kapital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Ukuran huruf terbesar (<= size) agar teks muat dalam lebar. */
function pas(doc: PDFKit.PDFDocument, teks: string, font: string, size: number, lebar: number, min = 7) {
  let n = size;
  doc.font(font);
  while (n > min && doc.fontSize(n).widthOfString(teks) > lebar) n -= 0.5;
  return n;
}

type Segmen = { teks: string; font: string };

/** Sertifikat PKL: halaman 1 sertifikat, halaman 2 daftar nilai. Hanya untuk siswa yang penilaiannya lengkap. */
@Injectable()
export class PenilaianPklSertifikatService {
  constructor(private readonly penilaian: PenilaianPklService) {}

  async instansi(u: Pengguna, tempatMagangId: string, tp: string, penempatanId?: string) {
    const detail = await this.penilaian.detailInstansi(u, tempatMagangId, tp);
    const dipilih = penempatanId ? detail.siswa.filter((s) => s.penempatanId === penempatanId) : detail.siswa;
    const siswa = dipilih.filter((s) => s.rataRata !== null);
    if (penempatanId && siswa.length === 0) throw new BadRequestException('Penilaian siswa ini belum lengkap, sertifikat belum bisa dicetak');
    if (siswa.length === 0) throw new BadRequestException('Belum ada siswa dengan penilaian lengkap di instansi ini');
    const buffer = await this.bangun(detail, siswa);
    const nama = siswa.length === 1
      ? `Sertifikat_PKL_${namaFile(siswa[0].nama)}.pdf`
      : `Sertifikat_PKL_${namaFile(detail.instansi.namaTempat)}.pdf`;
    return { buffer, nama, jumlah: siswa.length, dilewati: dipilih.length - siswa.length };
  }

  async saya(userId: string, penempatanId: string) {
    const { detail, siswa } = await this.penilaian.detailMilikSiswa(userId, penempatanId);
    if (siswa.rataRata === null) throw new BadRequestException('Penilaian PKL Anda belum lengkap, sertifikat belum tersedia');
    const buffer = await this.bangun(detail, [siswa]);
    return { buffer, nama: `Sertifikat_PKL_${namaFile(siswa.nama)}.pdf` };
  }

  private bangun(detail: Detail, siswa: SiswaDetail[]): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, autoFirstPage: false, info: { Title: 'Sertifikat Praktik Kerja Lapangan' } });
      const bagian: Buffer[] = [];
      doc.on('data', (c: Buffer) => bagian.push(c));
      doc.on('end', () => resolve(Buffer.concat(bagian)));
      doc.on('error', reject);
      for (const s of siswa) {
        doc.addPage();
        this.sertifikat(doc, detail, s);
        doc.addPage();
        this.daftarNilai(doc, detail, s);
      }
      doc.end();
    });
  }

  private bingkai(doc: PDFKit.PDFDocument) {
    doc.rect(0, 0, W, H).fill(KERTAS);
    doc.lineWidth(12).rect(20, 20, W - 40, H - 40).stroke(HIJAU);
    doc.lineWidth(1.6).rect(34, 34, W - 68, H - 68).stroke(EMAS);
    doc.lineWidth(0.6).rect(39, 39, W - 78, H - 78).stroke(EMAS);
    // Ornamen belah ketupat di keempat sudut bingkai emas.
    for (const [x, y] of [[36.5, 36.5], [W - 36.5, 36.5], [36.5, H - 36.5], [W - 36.5, H - 36.5]]) {
      doc.save().translate(x, y).rotate(45).rect(-6, -6, 12, 12).fill(EMAS).restore();
    }
  }

  private tengah(doc: PDFKit.PDFDocument, teks: string, y: number, font: string, size: number, warna = TINTA, spasi = 0) {
    doc.font(font).fontSize(size).fillColor(warna).text(teks, 60, y, { width: W - 120, align: 'center', characterSpacing: spasi, lineBreak: false });
  }

  /** Satu baris rata tengah dengan campuran huruf biasa/tebal. */
  private segmen(doc: PDFKit.PDFDocument, bagian: Segmen[], y: number, size: number) {
    const lebar = bagian.reduce((a, s) => a + doc.font(s.font).fontSize(size).widthOfString(s.teks), 0);
    let x = (W - lebar) / 2;
    for (const s of bagian) {
      doc.font(s.font).fontSize(size).fillColor(TINTA).text(s.teks, x, y, { lineBreak: false });
      x += doc.widthOfString(s.teks);
    }
  }

  private garisEmas(doc: PDFKit.PDFDocument, y: number, lebar: number) {
    const x = (W - lebar) / 2;
    doc.lineWidth(1.2).moveTo(x, y).lineTo(x + lebar, y).stroke(EMAS);
    doc.save().translate(W / 2, y).rotate(45).rect(-3.5, -3.5, 7, 7).fill(EMAS).restore();
  }

  /** Blok tanda tangan: judul (boleh 2 baris), ruang tanda tangan, nama bergaris bawah, NIP. */
  private ttd(doc: PDFKit.PDFDocument, cx: number, y: number, judul: string[], nama: string | null, nip: string | null, lebar = 250) {
    const x = cx - lebar / 2;
    judul.forEach((j, i) => {
      doc.font(R).fontSize(pas(doc, j, R, 12, lebar)).fillColor(TINTA).text(j, x, y + i * 15, { width: lebar, align: 'center', lineBreak: false });
    });
    const yNama = y + judul.length * 15 + 52;
    if (nama) {
      doc.font(B).fontSize(pas(doc, nama, B, 12.5, lebar)).text(nama, x, yNama, { width: lebar, align: 'center', lineBreak: false, underline: true });
    } else {
      doc.font(R).fontSize(12).text('( ........................................ )', x, yNama, { width: lebar, align: 'center', lineBreak: false });
    }
    if (nip) doc.font(R).fontSize(11).text(`NIP. ${nip}`, x, yNama + 16, { width: lebar, align: 'center', lineBreak: false, ellipsis: true });
  }

  private sertifikat(doc: PDFKit.PDFDocument, detail: Detail, s: SiswaDetail) {
    this.bingkai(doc);
    if (existsSync(LOGO_KIRI)) doc.image(LOGO_KIRI, 72, 62, { width: 72 });
    if (existsSync(LOGO_KANAN)) doc.image(LOGO_KANAN, W - 72 - 52, 56, { width: 52 });

    this.tengah(doc, 'LEMBAGA PENDIDIKAN MA\u2019ARIF NU', 62, B, 11, HIJAU, 1);
    this.tengah(doc, 'SMK MA\u2019ARIF NU 01 LIMPUNG', 76, B, 15, HIJAU, 1.5);
    this.tengah(doc, 'Program Keahlian Akuntansi dan Keuangan Lembaga', 95, I, 11.5);

    this.tengah(doc, 'SERTIFIKAT', 124, B, 48, HIJAU, 9);
    this.tengah(doc, 'PRAKTIK KERJA LAPANGAN', 178, B, 15, EMAS, 4);
    this.garisEmas(doc, 202, 230);

    this.tengah(doc, 'Diberikan kepada:', 214, I, 13);
    let ukuran = 30;
    const nama = s.nama.toUpperCase();
    doc.font(B);
    while (ukuran > 18 && doc.fontSize(ukuran).widthOfString(nama) > W - 260) ukuran -= 1;
    this.tengah(doc, nama, 234, B, ukuran, TINTA);
    const lebarNama = Math.min(W - 220, doc.font(B).fontSize(ukuran).widthOfString(nama) + 50);
    doc.lineWidth(0.8).moveTo((W - lebarNama) / 2, 270).lineTo((W + lebarNama) / 2, 270).stroke(TINTA);
    this.tengah(doc, `NIS ${s.nis}   \u2022   Kelas ${s.kelas}`, 278, R, 12);

    const mulai = tanggal(s.tanggalMulai);
    const selesai = s.tanggalSelesai ? tanggal(s.tanggalSelesai) : null;
    this.tengah(doc, 'Telah melaksanakan Praktik Kerja Lapangan (PKL) di', 302, R, 13);
    const instansi = detail.instansi.namaTempat;
    this.tengah(doc, instansi, 320, B, pas(doc, instansi, B, 15, W - 200), TINTA);
    this.segmen(doc, selesai
      ? [{ teks: 'pada tanggal ', font: R }, { teks: mulai, font: B }, { teks: ' sampai dengan ', font: R }, { teks: selesai, font: B }]
      : [{ teks: 'sejak tanggal ', font: R }, { teks: mulai, font: B }], 341, 13);
    const yPredikat = 362;
    this.tengah(doc, 'dengan predikat', yPredikat, I, 12.5);
    this.tengah(doc, `\u201C${(s.predikat ?? '-').toUpperCase()}\u201D`, yPredikat + 17, B, 22, HIJAU, 2);

    // Tanda tangan: pembimbing DU/DI (kiri) dan pimpinan instansi (kanan).
    const ins = detail.instruktur;
    const yTtd = 420;
    const tglTtd = `${kota(detail.instansi.kabupaten)}, ${tanggal(s.tanggalSelesai ?? new Date())}`;
    doc.font(R).fontSize(12).fillColor(TINTA).text(tglTtd, W * 0.72 - 125, yTtd - 16, { width: 250, align: 'center', lineBreak: false });
    this.ttd(doc, W * 0.28, yTtd, ['Pembimbing DU/DI', ins.jabatan ?? ''].filter(Boolean), ins.nama, ins.nip);
    this.ttd(doc, W * 0.72, yTtd, [ins.jabatanPimpinan || 'Pimpinan', detail.instansi.namaTempat], ins.namaPimpinan ?? detail.instansi.namaPimpinan ?? null, ins.nipPimpinan);
  }

  private daftarNilai(doc: PDFKit.PDFDocument, detail: Detail, s: SiswaDetail) {
    this.bingkai(doc);
    this.tengah(doc, 'DAFTAR NILAI PRAKTIK KERJA LAPANGAN', 58, B, 16, HIJAU, 2);
    this.garisEmas(doc, 82, 200);

    // Identitas dua kolom
    const kiri = 72;
    const kanan = W / 2 - 20;
    const baris = (x: number, y: number, label: string, nilai: string, batas: number) => {
      doc.font(R).fontSize(11).fillColor(TINTA).text(label, x, y, { lineBreak: false });
      doc.text(':', x + 74, y, { lineBreak: false });
      const lebar = batas - (x + 84);
      doc.font(B).fontSize(pas(doc, nilai, B, 11, lebar)).text(nilai, x + 84, y, { lineBreak: false });
    };
    const periode = s.tanggalSelesai ? `${tanggal(s.tanggalMulai)} \u2013 ${tanggal(s.tanggalSelesai)}` : `Sejak ${tanggal(s.tanggalMulai)}`;
    baris(kiri, 96, 'Nama Peserta', s.nama.toUpperCase(), kanan - 12);
    baris(kiri, 112, 'NIS / Kelas', `${s.nis} / ${s.kelas}`, kanan - 12);
    baris(kanan, 96, 'Instansi', detail.instansi.namaTempat, W - 72);
    baris(kanan, 112, 'Periode', periode, W - 72);

    // Tabel nilai
    const x0 = 70;
    const kol = [32, W - 140 - 32 - 80 - 120, 80, 120];
    const xs = kol.reduce<number[]>((a, w, i) => [...a, a[i] + w], [x0]);
    const lebar = xs[4] - x0;
    let y = 134;
    const sel = (teks: string, k: number, yy: number, h: number, font = R, align: 'left' | 'center' = 'left', size = 10, warna = TINTA) => {
      doc.font(font).fontSize(size).fillColor(warna).text(teks, xs[k] + 5, yy + (h - size) / 2 + 1, { width: kol[k] - 10, align, lineBreak: false, ellipsis: true });
    };
    const garis = (yy: number, h: number, isi?: string) => {
      if (isi) doc.rect(x0, yy, lebar, h).fill(isi);
      doc.lineWidth(0.6).rect(x0, yy, lebar, h).stroke('#7A7A7A');
      for (let k = 1; k < 4; k++) doc.moveTo(xs[k], yy).lineTo(xs[k], yy + h).stroke('#7A7A7A');
    };

    const hKepala = 20;
    garis(y, hKepala, HIJAU);
    ['NO', 'ELEMEN / ASPEK PENILAIAN', 'NILAI', 'PREDIKAT'].forEach((t, k) => sel(t, k, y, hKepala, B, 'center', 10, '#FFFFFF'));
    y += hKepala;

    const hBaris = 15.5;
    ELEMEN_PKL.forEach((e, ei) => {
      const rata = s.elemen[e.id as keyof typeof s.elemen] as number | null | undefined;
      garis(y, hBaris + 1, '#EEF5EF');
      sel(String(ei + 1), 0, y, hBaris + 1, B, 'center');
      sel(kapital(e.nama), 1, y, hBaris + 1, B);
      sel(angka(rata ?? null), 2, y, hBaris + 1, B, 'center');
      sel(predikat(rata ?? null) ?? '-', 3, y, hBaris + 1, B, 'center');
      y += hBaris + 1;
      for (const a of e.kelompok.flatMap((k) => k.aspek)) {
        garis(y, hBaris);
        doc.font(R).fontSize(9.5).fillColor(TINTA).text(`\u2022  ${kapital(a.label)}`, xs[1] + 16, y + 3.5, { width: kol[1] - 22, lineBreak: false, ellipsis: true });
        sel(angka(s.skor[a.id]), 2, y, hBaris, R, 'center', 9.5);
        y += hBaris;
      }
    });
    const hAkhir = 20;
    garis(y, hAkhir, HIJAU);
    doc.font(B).fontSize(10.5).fillColor('#FFFFFF').text('NILAI AKHIR', x0 + 5, y + 5, { width: xs[2] - x0 - 10, align: 'right', lineBreak: false });
    sel(angka(s.rataRata), 2, y, hAkhir, B, 'center', 11, '#FFFFFF');
    sel(s.predikat ?? '-', 3, y, hAkhir, B, 'center', 11, '#FFFFFF');
    y += hAkhir + 8;

    const hadir = {
      sakit: s.kehadiran.sakit ?? s.kehadiranOtomatis.sakit,
      izin: s.kehadiran.izin ?? s.kehadiranOtomatis.izin,
      alpa: s.kehadiran.alpa ?? s.kehadiranOtomatis.alpa,
    };
    doc.font(R).fontSize(10.5).fillColor(TINTA)
      .text(`Kehadiran: Sakit ${hadir.sakit} hari  \u2022  Ijin ${hadir.izin} hari  \u2022  Tanpa keterangan ${hadir.alpa} hari`, x0, y, { lineBreak: false });
    doc.font(I).fontSize(9.5).fillColor('#555555')
      .text('Rubrik: 91\u2013100 Sangat Baik \u2022 81\u201390 Baik \u2022 71\u201380 Cukup Baik \u2022 0\u201370 Kurang Baik', x0, y + 15, { lineBreak: false });

    // Pengesahan pembimbing DU/DI (kanan bawah)
    const ins = detail.instruktur;
    const cx = W - 70 - 125;
    const yT = Math.min(y - 2, H - 39 - 118);
    doc.font(R).fontSize(11).fillColor(TINTA).text(`${kota(detail.instansi.kabupaten)}, ${tanggal(s.tanggalSelesai ?? new Date())}`, cx - 125, yT, { width: 250, align: 'center', lineBreak: false });
    doc.text('Pembimbing DU/DI', cx - 125, yT + 14, { width: 250, align: 'center', lineBreak: false });
    const yNama = yT + 70;
    if (ins.nama) doc.font(B).fontSize(11.5).text(ins.nama, cx - 125, yNama, { width: 250, align: 'center', lineBreak: false, ellipsis: true, underline: true });
    else doc.font(R).fontSize(11).text('( ........................................ )', cx - 125, yNama, { width: 250, align: 'center', lineBreak: false });
    if (ins.nip) doc.font(R).fontSize(10).text(`NIP. ${ins.nip}`, cx - 125, yNama + 14, { width: 250, align: 'center', lineBreak: false });
  }
}
