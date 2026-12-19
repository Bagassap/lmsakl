import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { existsSync } from 'fs';
import { join } from 'path';
import { ELEMEN_PKL, PenilaianPklService, type ElemenPkl, type Pengguna } from './penilaian-pkl.service';

type Detail = Awaited<ReturnType<PenilaianPklService['detailInstansi']>>;
type SiswaDetail = Detail['siswa'][number];

const LOGO_KIRI = join(process.cwd(), 'src', 'assets', 'kop', 'lp-maarif-nu.jpg');
const LOGO_KANAN = join(process.cwd(), 'src', 'assets', 'kop', 'smk-maarif-nu-01-limpung.png');

const R = 'Times-Roman';
const B = 'Times-Bold';
const HITAM = '#000000';
const ABU = '#D9D9D9';

const KIRI = 45;
const LEBAR = 595.28 - KIRI * 2;
/** Lebar kolom tabel: No, Elemen, Kelompok kompetensi, Aspek, Skor, Rata-rata. */
const KOLOM = [26, 92, 100, 187, 44, LEBAR - 26 - 92 - 100 - 187 - 44];
const UKURAN = 9.5;
const PAD = 3;

function angka(n: number | null | undefined) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '';
  return Number.isInteger(n) ? String(n) : n.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

function namaFile(v: string) {
  return v.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Siswa';
}

/** Huruf besar di awal kalimat — label aspek di sistem disimpan huruf kecil. */
const kapital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

@Injectable()
export class PenilaianPklPdfService {
  constructor(private readonly penilaian: PenilaianPklService) {}

  /** Lembar Penilaian PKL per siswa (satu halaman per siswa) untuk satu instansi. */
  async lembar(u: Pengguna, tempatMagangId: string, tp: string, penempatanId?: string) {
    const detail = await this.penilaian.detailInstansi(u, tempatMagangId, tp);
    const siswa = penempatanId ? detail.siswa.filter((s) => s.penempatanId === penempatanId) : detail.siswa;
    const buffer = await this.bangun(detail, siswa, tp);
    const nama = siswa.length === 1
      ? `Lembar_Penilaian_PKL_${namaFile(siswa[0].nama)}.pdf`
      : `Lembar_Penilaian_PKL_${namaFile(detail.instansi.namaTempat)}.pdf`;
    return { buffer, nama, jumlah: siswa.length };
  }

  /** Lembar Penilaian milik siswa yang login (hanya penempatannya sendiri). */
  async lembarSaya(userId: string, penempatanId: string) {
    const { detail, siswa, tp } = await this.penilaian.detailMilikSiswa(userId, penempatanId);
    const buffer = await this.bangun(detail, [siswa], tp);
    return { buffer, nama: `Lembar_Penilaian_PKL_${namaFile(siswa.nama)}.pdf` };
  }

  private bangun(detail: Detail, siswa: SiswaDetail[], tp: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margins: { top: 28, bottom: 28, left: KIRI, right: KIRI }, autoFirstPage: false, info: { Title: 'Lembar Penilaian Praktik Kerja Lapangan' } });
      const bagian: Buffer[] = [];
      doc.on('data', (c: Buffer) => bagian.push(c));
      doc.on('end', () => resolve(Buffer.concat(bagian)));
      doc.on('error', reject);
      if (siswa.length === 0) {
        doc.addPage();
        doc.font(R).fontSize(12).text('Belum ada siswa PKL di instansi ini.', KIRI, 80);
      }
      for (const s of siswa) {
        doc.addPage();
        this.halaman(doc, detail, s, tp);
      }
      doc.end();
    });
  }

  private kop(doc: PDFKit.PDFDocument) {
    const atas = 28;
    if (existsSync(LOGO_KIRI)) doc.image(LOGO_KIRI, KIRI + 8, atas + 4, { width: 78 });
    if (existsSync(LOGO_KANAN)) doc.image(LOGO_KANAN, KIRI + LEBAR - 62, atas, { width: 54 });
    const t = (teks: string, font: string, size: number, y: number) =>
      doc.font(font).fontSize(size).fillColor(HITAM).text(teks, KIRI, y, { width: LEBAR, align: 'center', lineBreak: false });
    t('LEMBAGA PENDIDIKAN MA\u2019ARIF NU', B, 11.5, atas + 2);
    t('SMK MA\u2019ARIF NU 01 LIMPUNG', B, 17, atas + 16);
    t('KABUPATEN BATANG', B, 11.5, atas + 36);
    t('PROGRAM KEAHLIAN:', B, 9, atas + 50);
    doc.font('Helvetica-Bold').fontSize(7.3).text('Akuntansi dan Keuangan Lembaga \u2013 Pemasaran \u2013 Teknik Otomotif \u2013 Pengembangan Perangkat Lunak dan Gim', KIRI, atas + 61, { width: LEBAR, align: 'center', lineBreak: false });
    doc.font('Helvetica').fontSize(6.8).text('Alamat: Jl. KH. Wahid Hasyim No. 1 Limpung 51271 Tlp. 0285 4468655 Web: smklimpung.sch.id', KIRI, atas + 71, { width: LEBAR, align: 'center', lineBreak: false });
    const g = atas + 82;
    doc.lineWidth(1.6).moveTo(KIRI, g).lineTo(KIRI + LEBAR, g).stroke(HITAM);
    doc.lineWidth(0.6).moveTo(KIRI, g + 2.6).lineTo(KIRI + LEBAR, g + 2.6).stroke(HITAM);
    return g + 8;
  }

  private halaman(doc: PDFKit.PDFDocument, detail: Detail, s: SiswaDetail, tp: string) {
    let y = this.kop(doc);
    doc.font(B).fontSize(12).fillColor(HITAM);
    doc.text('LEMBAR PENILAIAN PRAKTIK KERJA LAPANGAN', KIRI, y, { width: LEBAR, align: 'center' });
    doc.text(`TAHUN PELAJARAN ${tp}`, KIRI, y + 14, { width: LEBAR, align: 'center' });
    y += 34;

    // Identitas
    const ins = detail.instruktur;
    const identitas: [string, string][] = [
      ['Nama Peserta', s.nama.toUpperCase()],
      ['Program Keahlian', 'Akuntansi dan Keuangan Lembaga'],
      ['Nama DU/DI', detail.instansi.namaTempat],
      ['Divisi/ Pekerjaan Peserta PKL', s.divisi ?? ''],
      ['Nama Pembimbing DU/DI/Instansi', ins.nama ?? ''],
    ];
    const xNilai = KIRI + 178;
    for (const [label, nilai] of identitas) {
      doc.font(R).fontSize(11).text(label, KIRI, y, { lineBreak: false });
      doc.text(':', xNilai, y, { lineBreak: false });
      if (nilai) {
        doc.text(nilai, xNilai + 8, y, { width: LEBAR - 186 - 2, lineBreak: false, ellipsis: true });
      } else {
        doc.save().lineWidth(0.5).dash(1, { space: 1.5 }).moveTo(xNilai + 8, y + 9.5).lineTo(KIRI + LEBAR - 50, y + 9.5).stroke(HITAM).undash().restore();
      }
      y += 13.5;
    }
    y += 2;
    doc.font(B).fontSize(11).text('Kompetensi yang telah dipraktikkan peserta PKL', KIRI, y);
    y += 14;

    y = this.tabel(doc, ELEMEN_PKL, s, y);

    // Catatan guru pembimbing
    y += 8;
    const catatan = (s.catatan ?? '').trim();
    doc.font(R).fontSize(10.5);
    const teksCatatan = `Catatan Guru pembimbing : ${catatan}`;
    const tinggiCatatan = Math.max(30, doc.heightOfString(teksCatatan, { width: LEBAR - 12 }) + 10);
    doc.lineWidth(0.6).rect(KIRI, y, LEBAR, tinggiCatatan).stroke(HITAM);
    doc.text(teksCatatan, KIRI + 6, y + 5, { width: LEBAR - 12 });
    y += tinggiCatatan + 8;

    // Kehadiran
    const hadir = {
      sakit: s.kehadiran.sakit ?? s.kehadiranOtomatis.sakit,
      izin: s.kehadiran.izin ?? s.kehadiranOtomatis.izin,
      alpa: s.kehadiran.alpa ?? s.kehadiranOtomatis.alpa,
    };
    const lebarHadir = 250;
    const baris: [string, string][] = [['Kehadiran :', ''], ['Sakit', String(hadir.sakit)], ['Ijin', String(hadir.izin)], ['Tanpa keterangan', String(hadir.alpa)]];
    baris.forEach(([label, n], i) => {
      const yy = y + i * 15;
      doc.lineWidth(0.6).rect(KIRI, yy, lebarHadir, 15).stroke(HITAM);
      doc.font(R).fontSize(10.5).text(label, KIRI + 4, yy + 3, { lineBreak: false });
      if (i > 0) {
        doc.text(':', KIRI + 105, yy + 3, { lineBreak: false });
        doc.text(n, KIRI + 120, yy + 3, { width: 60, align: 'center', lineBreak: false });
        doc.text('hari', KIRI + 195, yy + 3, { lineBreak: false });
      }
    });

    // Ringkasan nilai di samping tabel kehadiran
    const xR = KIRI + lebarHadir + 20;
    const lR = LEBAR - lebarHadir - 20;
    doc.lineWidth(0.6).rect(xR, y, lR, 30).stroke(HITAM);
    doc.rect(xR, y + 30, lR, 30).stroke(HITAM);
    doc.font(R).fontSize(10.5).text('Nilai Akhir', xR + 6, y + 10, { lineBreak: false });
    doc.font(B).fontSize(13).text(angka(s.rataRata) || '-', xR + 6, y + 8, { width: lR - 12, align: 'right', lineBreak: false });
    doc.font(R).fontSize(10.5).text('Predikat', xR + 6, y + 40, { lineBreak: false });
    doc.font(B).fontSize(11).text(s.predikat ?? '-', xR + 6, y + 40, { width: lR - 12, align: 'right', lineBreak: false });
    y += 60 + 14;

    // Tanda tangan
    const kolomTtd = LEBAR / 2;
    const xKanan = KIRI + kolomTtd + 40;
    doc.font(R).fontSize(11);
    doc.text('Guru Pembimbing PKL', KIRI + 10, y, { width: kolomTtd - 20, lineBreak: false });
    doc.text('Pembimbing DU/DI/Instansi', xKanan, y, { width: kolomTtd - 40, lineBreak: false });
    const ySign = Math.min(y + 62, doc.page.height - 28 - 30);
    const guru = s.pembimbing ? `(${s.pembimbing})` : '(......................................)';
    const dudi = ins.nama ? `(${ins.nama})` : '(...........................................)';
    doc.font(B).fontSize(11);
    doc.text(guru, KIRI + 10, ySign, { width: kolomTtd - 20, lineBreak: false, ellipsis: true });
    doc.text(dudi, xKanan, ySign, { width: kolomTtd - 40, lineBreak: false, ellipsis: true });
    const keterangan = [ins.jabatan, ins.nip ? `NIP. ${ins.nip}` : null].filter(Boolean).join(' \u2013 ');
    if (keterangan) doc.font(R).fontSize(9.5).text(keterangan, xKanan, ySign + 13, { width: kolomTtd - 40, lineBreak: false, ellipsis: true });
  }

  /** Tabel elemen/aspek mengikuti susunan lembar penilaian sekolah (sel elemen, kelompok, dan rata-rata digabung). */
  private tabel(doc: PDFKit.PDFDocument, elemen: ElemenPkl[], s: SiswaDetail, y0: number) {
    const x = KOLOM.reduce<number[]>((acc, w, i) => [...acc, acc[i] + w], [KIRI]);
    const tinggi = (teks: string, kol: number, font = R) => {
      doc.font(font).fontSize(UKURAN);
      return doc.heightOfString(teks, { width: KOLOM[kol] - PAD * 2 }) + PAD * 2;
    };
    const tulis = (teks: string, kol: number, y: number, h: number, opsi: { font?: string; align?: 'left' | 'center'; tengah?: boolean } = {}) => {
      doc.font(opsi.font ?? R).fontSize(UKURAN).fillColor(HITAM);
      const th = doc.heightOfString(teks, { width: KOLOM[kol] - PAD * 2 });
      const yy = opsi.tengah ? y + (h - th) / 2 : y + PAD;
      doc.text(teks, x[kol] + PAD, yy, { width: KOLOM[kol] - PAD * 2, align: opsi.align ?? 'left' });
    };
    const kotak = (kolDari: number, kolSampai: number, y: number, h: number, isi?: string) => {
      if (isi) doc.rect(x[kolDari], y, x[kolSampai + 1] - x[kolDari], h).fill(isi);
      doc.lineWidth(0.6).rect(x[kolDari], y, x[kolSampai + 1] - x[kolDari], h).stroke(HITAM);
    };

    // Kepala tabel
    const hKepala = 24;
    kotak(0, 5, y0, hKepala, ABU);
    ['NO', 'Elemen', 'Aspek Penilaian', '', 'Skor', 'Rata-rata Nilai'].forEach((_, i) => {
      if (i === 2 || i === 3) return;
      kotak(i, i, y0, hKepala);
    });
    kotak(2, 3, y0, hKepala);
    tulis('NO', 0, y0, hKepala, { font: B, align: 'center', tengah: true });
    tulis('Elemen', 1, y0, hKepala, { font: B, align: 'center', tengah: true });
    doc.font(B).fontSize(UKURAN).text('Aspek Penilaian', x[2], y0 + (hKepala - 10) / 2, { width: KOLOM[2] + KOLOM[3], align: 'center' });
    tulis('Skor', 4, y0, hKepala, { font: B, align: 'center', tengah: true });
    doc.font(B).fontSize(8).text('Rata-rata\nNilai', x[5], y0 + 4, { width: KOLOM[5], align: 'center' });
    let y = y0 + hKepala;

    elemen.forEach((e, ei) => {
      // Tinggi tiap baris aspek; kelompok dan elemen yang lebih tinggi menambah tinggi baris terakhirnya.
      const tinggiKelompok = e.kelompok.map((k) => {
        const tb = k.aspek.map((a) => Math.max(15, tinggi(kapital(a.label), 3)));
        const kurang = tinggi(kapital(k.nama), 2) - tb.reduce((a, b) => a + b, 0);
        if (kurang > 0) tb[tb.length - 1] += kurang;
        return tb;
      });
      const total = tinggiKelompok.flat().reduce((a, b) => a + b, 0);
      const kurangElemen = tinggi(kapital(e.nama), 1) - total;
      if (kurangElemen > 0) {
        const akhir = tinggiKelompok[tinggiKelompok.length - 1];
        akhir[akhir.length - 1] += kurangElemen;
      }
      const hElemen = tinggiKelompok.flat().reduce((a, b) => a + b, 0);

      kotak(0, 0, y, hElemen);
      kotak(1, 1, y, hElemen);
      kotak(5, 5, y, hElemen);
      tulis(String(ei + 1), 0, y, hElemen);
      tulis(kapital(e.nama), 1, y, hElemen);
      const rata = s.elemen[e.id as keyof typeof s.elemen] as number | null | undefined;
      doc.font(B).fontSize(11).text(angka(rata ?? null), x[5], y + hElemen / 2 - 6, { width: KOLOM[5], align: 'center' });

      let yk = y;
      e.kelompok.forEach((k, ki) => {
        const tb = tinggiKelompok[ki];
        const hK = tb.reduce((a, b) => a + b, 0);
        kotak(2, 2, yk, hK);
        tulis(kapital(k.nama), 2, yk, hK);
        let ya = yk;
        k.aspek.forEach((a, ai) => {
          kotak(3, 3, ya, tb[ai]);
          kotak(4, 4, ya, tb[ai]);
          tulis(kapital(a.label), 3, ya, tb[ai]);
          tulis(angka(s.skor[a.id]), 4, ya, tb[ai], { align: 'center', tengah: true });
          ya += tb[ai];
        });
        yk += hK;
      });
      y += hElemen;
    });
    return y;
  }
}
