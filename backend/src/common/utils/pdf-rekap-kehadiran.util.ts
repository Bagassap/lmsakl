import PDFDocument from 'pdfkit';
import sharp from 'sharp';
import { promises as fs } from 'fs';
import { join, normalize } from 'path';
import { tglDMY } from './tanggal-dmy.util';
import type { BarisDetailAbsensi } from './excel-detail-absensi.util';

export type RingkasanSiswaPdf = {
  siswaId: string;
  nis: string | null;
  nama: string;
  HADIR: number;
  IZIN: number;
  SAKIT: number;
  LIBUR?: number;
  ALPA: number;
  hariEfektif: number;
  persen: number | null;
};

const UNGU = '#D7263D';
const UNGU_MUDA = '#FDECEE';
const ABU = '#64748B';
const TEKS = '#1E293B';
const LABEL: Record<string, string> = { HADIR: 'Hadir', IZIN: 'Izin', SAKIT: 'Sakit', ALPA: 'Alpa', LIBUR: 'Libur' };
const WARNA: Record<string, string> = { HADIR: '#059669', IZIN: '#6334F4', SAKIT: '#D97706', ALPA: '#DC2626', LIBUR: '#64748B' };
const UPLOADS = join(process.cwd(), 'uploads');
const FONT = join(process.cwd(), 'src', 'assets', 'fonts', 'Satoshi-Regular.ttf');
const FONT_TEBAL = join(process.cwd(), 'src', 'assets', 'fonts', 'Satoshi-Bold.ttf');

async function fotoKecil(url?: string | null): Promise<Buffer | null> {
  if (!url || !url.startsWith('/uploads/')) return null;
  const path = normalize(join(process.cwd(), url));
  if (!path.startsWith(UPLOADS)) return null;
  try {
    return await sharp(await fs.readFile(path)).rotate().resize(160, 160, { fit: 'cover' }).jpeg({ quality: 70 }).toBuffer();
  } catch {
    return null;
  }
}

async function ttdKecil(ttd?: string | null): Promise<Buffer | null> {
  if (!ttd) return null;
  const m = /^data:image\/(png|jpe?g);base64,([a-zA-Z0-9+/=]+)$/.exec(ttd.trim());
  if (!m) return null;
  try {
    return await sharp(Buffer.from(m[2], 'base64')).resize(240, 120, { fit: 'inside' }).flatten({ background: '#ffffff' }).png().toBuffer();
  } catch {
    return null;
  }
}

function urlMaps(lokasi?: string | null): string | null {
  if (!lokasi) return null;
  const [lat, lng] = lokasi.split(',').map((x) => x?.trim());
  if (!lat || !lng || Number.isNaN(Number(lat)) || Number.isNaN(Number(lng))) return null;
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

export async function buatPdfRekapKehadiran(opts: {
  judul: string;
  periode: string;
  batas: number;
  ringkasan: RingkasanSiswaPdf[];
  detail: BarisDetailAbsensi[];
  denganLibur?: boolean;
}): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 32, bufferPages: true, autoFirstPage: false });
  doc.registerFont('R', FONT);
  doc.registerFont('B', FONT_TEBAL);
  const potongan: Buffer[] = [];
  doc.on('data', (c: Buffer) => potongan.push(c));
  const selesai = new Promise<Buffer>((ok, gagal) => {
    doc.on('end', () => ok(Buffer.concat(potongan)));
    doc.on('error', gagal);
  });

  const M = 32;
  const halaman = () => {
    doc.addPage();
    return M;
  };
  const lebar = () => doc.page.width - M * 2;
  const bawah = () => doc.page.height - M - 14;

  let y = halaman();
  doc.font('B').fontSize(16).fillColor(UNGU).text(opts.judul, M, y, { width: lebar() });
  y += 22;
  doc.font('R').fontSize(9.5).fillColor(ABU).text(`${opts.periode} · batas kehadiran ${opts.batas}%`, M, y, { width: lebar() });
  y += 22;

  const kolomR: { j: string; w: number; a: string }[] = [
    { j: 'No', w: 0.04, a: 'center' }, { j: 'NIS', w: 0.1, a: 'left' }, { j: 'Nama', w: 0.27, a: 'left' },
    { j: 'Hadir', w: 0.06, a: 'center' }, { j: 'Izin', w: 0.06, a: 'center' }, { j: 'Sakit', w: 0.06, a: 'center' },
    ...(opts.denganLibur ? [{ j: 'Libur', w: 0.06, a: 'center' }] : []),
    { j: 'Alpa', w: 0.06, a: 'center' }, { j: 'Efektif', w: 0.07, a: 'center' }, { j: '% Hadir', w: 0.07, a: 'center' },
    { j: 'Keterangan', w: opts.denganLibur ? 0.15 : 0.21, a: 'center' },
  ];
  const kepalaR = () => {
    doc.rect(M, y, lebar(), 20).fill(UNGU);
    let x = M;
    for (const k of kolomR) {
      doc.font('B').fontSize(8.5).fillColor('#FFFFFF').text(k.j, x + 4, y + 6, { width: k.w * lebar() - 8, align: k.a as 'left' | 'center' });
      x += k.w * lebar();
    }
    y += 20;
  };
  kepalaR();
  opts.ringkasan.forEach((s, i) => {
    if (y + 18 > bawah()) { y = halaman(); kepalaR(); }
    if (i % 2 === 1) doc.rect(M, y, lebar(), 18).fill(UNGU_MUDA);
    const ket = s.persen === null ? '-' : s.persen < opts.batas ? 'Perlu perhatian' : s.ALPA >= 3 ? 'Sering alpa' : 'Baik';
    const nilai = [String(i + 1), s.nis ?? '-', s.nama, String(s.HADIR), String(s.IZIN), String(s.SAKIT),
      ...(opts.denganLibur ? [String(s.LIBUR ?? 0)] : []), String(s.ALPA), String(s.hariEfektif), s.persen === null ? '-' : `${s.persen}%`, ket];
    let x = M;
    kolomR.forEach((k, c) => {
      const tebal = c === kolomR.length - 1 && ket !== 'Baik' && ket !== '-';
      doc.font(tebal ? 'B' : 'R').fontSize(8.5).fillColor(tebal ? '#C2410C' : TEKS).text(nilai[c], x + 4, y + 5, { width: k.w * lebar() - 8, align: k.a as 'left' | 'center', lineBreak: false, ellipsis: true });
      x += k.w * lebar();
    });
    y += 18;
  });

  const kolomD = [
    { j: 'Tanggal', w: 0.11 }, { j: 'Status', w: 0.06 }, { j: 'Waktu', w: 0.07 }, { j: 'Keterangan', w: 0.2 },
    { j: 'Foto', w: 0.08 }, { j: 'TTD', w: 0.1 }, { j: 'Foto Pulang', w: 0.08 }, { j: 'TTD Pulang', w: 0.1 }, { j: 'Lokasi', w: 0.2 },
  ];
  const TINGGI = 50;
  const kepalaD = () => {
    doc.rect(M, y, lebar(), 18).fill(UNGU);
    let x = M;
    for (const k of kolomD) {
      doc.font('B').fontSize(8).fillColor('#FFFFFF').text(k.j, x + 4, y + 5, { width: k.w * lebar() - 8, align: 'center' });
      x += k.w * lebar();
    }
    y += 18;
  };

  const perSiswa = new Map<string, BarisDetailAbsensi[]>();
  for (const b of opts.detail) {
    const kunci = `${b.nama}|${b.nis ?? ''}`;
    perSiswa.set(kunci, [...(perSiswa.get(kunci) ?? []), b]);
  }

  for (const s of opts.ringkasan) {
    const baris = perSiswa.get(`${s.nama}|${s.nis ?? ''}`) ?? [];
    y = halaman();
    doc.font('B').fontSize(13).fillColor(TEKS).text(s.nama, M, y, { width: lebar() });
    y += 18;
    const info = [`NIS ${s.nis ?? '-'}`, `Hadir ${s.HADIR}`, `Izin ${s.IZIN}`, `Sakit ${s.SAKIT}`, ...(opts.denganLibur ? [`Libur ${s.LIBUR ?? 0}`] : []), `Alpa ${s.ALPA}`, `Kehadiran ${s.persen === null ? '-' : `${s.persen}%`}`];
    doc.font('R').fontSize(9).fillColor(ABU).text(info.join('  ·  '), M, y, { width: lebar() });
    y += 18;
    kepalaD();
    if (baris.length === 0) {
      doc.font('R').fontSize(9).fillColor(ABU).text('Tidak ada data absensi pada periode ini.', M + 4, y + 8);
      continue;
    }
    for (const [i, b] of baris.entries()) {
      if (y + TINGGI > bawah()) { y = halaman(); kepalaD(); }
      const [foto, ttd, fotoP, ttdP] = await Promise.all([fotoKecil(b.foto), ttdKecil(b.ttd), fotoKecil(b.fotoPulang), ttdKecil(b.ttdPulang)]);
      if (i % 2 === 1) doc.rect(M, y, lebar(), TINGGI).fill(UNGU_MUDA);
      const tengah = y + TINGGI / 2 - 5;
      let x = M;
      const sel = (n: number) => { const w = kolomD[n].w * lebar(); const x0 = x; x += w; return { x0, w }; };
      let c = sel(0);
      doc.font('R').fontSize(8).fillColor(TEKS).text(tglDMY(b.tanggal, { hari: 'short' }), c.x0 + 4, tengah, { width: c.w - 8 });
      c = sel(1);
      doc.font('B').fontSize(8).fillColor(b.status ? WARNA[b.status] ?? TEKS : ABU).text(b.status ? LABEL[b.status] ?? b.status : '-', c.x0, tengah, { width: c.w, align: 'center' });
      c = sel(2);
      const pulang = b.status === 'LIBUR' ? 'Libur' : b.waktuPulang || '-';
      doc.font('R').fontSize(8).fillColor(TEKS).text(`${b.waktuAbsen || '-'}\n${pulang}`, c.x0, y + TINGGI / 2 - 10, { width: c.w, align: 'center' });
      c = sel(3);
      const ket = [b.catatan, b.catatanPulang ? `Pulang: ${b.catatanPulang}` : null].filter(Boolean).join('\n') || '-';
      doc.font('R').fontSize(7.5).fillColor(TEKS).text(ket, c.x0 + 4, y + 5, { width: c.w - 8, height: TINGGI - 8, ellipsis: true });
      for (const [n, buf, bulat] of [[4, foto, true], [5, ttd, false], [6, fotoP, true], [7, ttdP, false]] as const) {
        c = sel(n);
        if (!buf) {
          doc.font('R').fontSize(8).fillColor('#CBD5E1').text('-', c.x0, tengah, { width: c.w, align: 'center' });
          continue;
        }
        try {
          const t = TINGGI - 8;
          if (bulat) doc.image(buf, c.x0 + (c.w - t) / 2, y + 4, { width: t, height: t });
          else doc.image(buf, c.x0 + 4, y + 4, { fit: [c.w - 8, t], align: 'center', valign: 'center' });
        } catch {
          doc.font('R').fontSize(8).fillColor('#CBD5E1').text('-', c.x0, tengah, { width: c.w, align: 'center' });
        }
      }
      c = sel(8);
      const lokasi = b.lokasi || b.lokasiPulang;
      const url = urlMaps(lokasi);
      doc.font('R').fontSize(7.5).fillColor(url ? '#2563EB' : ABU).text(lokasi || '-', c.x0 + 4, tengah, { width: c.w - 8, link: url ?? undefined, underline: !!url, lineBreak: false, ellipsis: true });
      y += TINGGI;
    }
  }

  const jumlah = doc.bufferedPageRange().count;
  for (let i = 0; i < jumlah; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0;
    doc.font('R').fontSize(7.5).fillColor(ABU).text(`Halaman ${i + 1} dari ${jumlah}`, M, doc.page.height - M - 6, { width: lebar(), align: 'right', lineBreak: false });
  }
  doc.end();
  return selesai;
}
