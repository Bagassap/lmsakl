import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { PrismaService } from '../prisma/prisma.service';

const LABEL_LAPORAN: Record<string, string> = { TERKIRIM: 'Menunggu Review', DITERIMA: 'Diterima', REVISI: 'Perlu Revisi' };
const WARNA: Record<string, string> = {
  Sudah: 'FF16A34A',
  Belum: 'FFEA580C',
  Diterima: 'FF16A34A',
  'Menunggu Review': 'FF7C3AED',
  'Perlu Revisi': 'FFEA580C',
  'Belum Ada': 'FF94A3B8',
};


@Injectable()
export class RekapLaporanPklService {
  constructor(private readonly prisma: PrismaService) {}

  async excel(userId: string, role: string) {
    const daftar = await this.prisma.penempatanMagang.findMany({
      where: { status: { in: ['AKTIF', 'SELESAI'] }, ...(role === 'GURU' ? { guruPembimbing: { userId } } : {}) },
      include: {
        siswa: { select: { nis: true, nama: true, user: { select: { nama: true } }, kelas: { select: { nama: true } } } },
        tempatMagang: { select: { namaTempat: true } },
        guruPembimbing: { select: { user: { select: { nama: true } } } },
        laporanAkhir: { select: { status: true } },
      },
    });
    const ids = daftar.map((p) => p.id);
    const [absen, dok, lapor] = ids.length
      ? await Promise.all([
          this.prisma.absensiMagang.groupBy({ by: ['penempatanId', 'status'], where: { penempatanId: { in: ids } }, _count: { _all: true } }),
          this.prisma.dokumentasiMagang.groupBy({ by: ['penempatanId'], where: { penempatanId: { in: ids } }, _count: { _all: true } }),
          this.prisma.laporDiriMagang.groupBy({ by: ['penempatanId'], where: { penempatanId: { in: ids } }, _count: { _all: true } }),
        ])
      : [[], [], []];
    const hitung = new Map<string, Record<string, number>>();
    absen.forEach((a) => {
      const m = hitung.get(a.penempatanId) ?? {};
      m[a.status ?? '-'] = a._count._all;
      hitung.set(a.penempatanId, m);
    });
    const jumlahDok = new Map(dok.map((d) => [d.penempatanId, d._count._all]));
    const jumlahLapor = new Map(lapor.map((l) => [l.penempatanId, l._count._all]));

    const baris = daftar
      .map((p) => {
        const h = hitung.get(p.id) ?? {};
        const hadir = h.HADIR ?? 0;
        const total = hadir + (h.IZIN ?? 0) + (h.SAKIT ?? 0) + (h.ALPA ?? 0);
        return {
          nama: p.siswa.user?.nama ?? p.siswa.nama ?? '-',
          nis: p.siswa.nis,
          kelas: p.siswa.kelas?.nama ?? '-',
          instansi: p.tempatMagang.namaTempat,
          pembimbing: p.guruPembimbing?.user.nama ?? '-',
          statusPkl: p.status === 'AKTIF' ? 'Aktif' : 'Selesai',
          hadir,
          izin: h.IZIN ?? 0,
          sakit: h.SAKIT ?? 0,
          alpa: h.ALPA ?? 0,
          persen: total > 0 ? Math.round((hadir / total) * 100) : 0,
          laporDiri: jumlahLapor.get(p.id) ?? 0,
          laporan: p.laporanAkhir ? LABEL_LAPORAN[p.laporanAkhir.status] ?? p.laporanAkhir.status : 'Belum Ada',
          dokumentasi: jumlahDok.get(p.id) ?? 0,
        };
      })
      .sort((a, b) => a.instansi.localeCompare(b.instansi, 'id') || a.nama.localeCompare(b.nama, 'id'));

    const wb = new ExcelJS.Workbook();
    wb.creator = 'LMS AKL';
    wb.created = new Date();
    const ws = wb.addWorksheet('Rekap PKL', { views: [{ state: 'frozen', ySplit: 3 }] });
    const kolom = [
      { header: 'No', key: 'no', width: 5 },
      { header: 'Nama Siswa', key: 'nama', width: 28 },
      { header: 'NIS', key: 'nis', width: 12 },
      { header: 'Kelas', key: 'kelas', width: 14 },
      { header: 'Tempat PKL', key: 'instansi', width: 28 },
      { header: 'Guru Pembimbing', key: 'pembimbing', width: 24 },
      { header: 'Status PKL', key: 'statusPkl', width: 11 },
      { header: 'Hadir', key: 'hadir', width: 8 },
      { header: 'Izin', key: 'izin', width: 7 },
      { header: 'Sakit', key: 'sakit', width: 7 },
      { header: 'Alpa', key: 'alpa', width: 7 },
      { header: '% Hadir', key: 'persen', width: 9 },
      { header: 'Lapor Diri (kali)', key: 'laporDiri', width: 14 },
      { header: 'Laporan Akhir', key: 'laporan', width: 17 },
      { header: 'Dokumentasi (hari)', key: 'dokumentasi', width: 13 },
    ];
    ws.columns = kolom.map(({ key, width }) => ({ key, width }));
    ws.mergeCells(1, 1, 1, kolom.length);
    ws.getCell(1, 1).value = 'REKAP & LAPORAN PKL';
    ws.getCell(1, 1).font = { bold: true, size: 14, color: { argb: 'FFD7263D' } };
    ws.mergeCells(2, 1, 2, kolom.length);
    ws.getCell(2, 1).value = `Dicetak ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })} · ${baris.length} siswa`;
    ws.getCell(2, 1).font = { size: 10, color: { argb: 'FF64748B' } };
    const head = ws.getRow(3);
    head.values = kolom.map((k) => k.header);
    head.height = 30;
    head.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD7263D' } };
      c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    });
    baris.forEach((b, i) => {
      const row = ws.addRow({ no: i + 1, ...b });
      row.alignment = { vertical: 'middle', wrapText: true };
      ['no', 'hadir', 'izin', 'sakit', 'alpa', 'persen', 'dokumentasi', 'statusPkl', 'laporDiri', 'laporan'].forEach((k) => {
        row.getCell(k).alignment = { vertical: 'middle', horizontal: 'center' };
      });
      row.getCell('persen').value = `${b.persen}%`;
      if (i % 2 === 1) row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDECEE' } };
      const w = WARNA[b.laporan];
      if (w) row.getCell('laporan').font = { bold: true, color: { argb: w } };
      row.getCell('laporDiri').font = { bold: true, color: { argb: b.laporDiri > 0 ? 'FFD7263D' : 'FF94A3B8' } };
    });
    if (baris.length > 0) ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: kolom.length } };
    const buf = await wb.xlsx.writeBuffer();
    return Buffer.from(buf as ArrayBuffer);
  }
}
