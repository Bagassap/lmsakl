import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { PrismaService } from '../prisma/prisma.service';
import { KelasService } from '../kelas/kelas.service';
import { effectiveWeekdaysInRange, todayJakarta } from '../common/utils/jakarta-date.util';
import { tglDMY } from '../common/utils/tanggal-dmy.util';
import { aturanAlpaHarian } from './aturan-alpa-harian.util';
import { tambahSheetDetailAbsensi, type BarisDetailAbsensi } from '../common/utils/excel-detail-absensi.util';
import { buatPdfRekapKehadiran } from '../common/utils/pdf-rekap-kehadiran.util';

type Actor = { id: string; role: string };
const POLA = /^\d{4}-\d{2}-\d{2}$/;
const STATUS = ['HADIR', 'IZIN', 'SAKIT', 'ALPA'] as const;
type Status = (typeof STATUS)[number];

@Injectable()
export class RekapKehadiranService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly kelasService: KelasService,
  ) {}

  async kelasTersedia(actor: Actor) {
    const where = actor.role === 'GURU' ? { id: { in: await this.kelasService.getGuruKelasIds(actor.id) } } : {};
    const kelas = await this.prisma.kelas.findMany({ where, select: { id: true, nama: true } });
    return kelas.sort((a, b) => a.nama.localeCompare(b.nama, 'id', { numeric: true }));
  }

  async rekap(actor: Actor, kelasId?: string, dari?: string, sampai?: string) {
    if (!kelasId) throw new BadRequestException('Pilih kelas');
    if (!dari || !sampai || !POLA.test(dari) || !POLA.test(sampai) || dari > sampai) throw new BadRequestException('Rentang tanggal tidak valid');
    if (actor.role === 'GURU' && !(await this.kelasService.getGuruKelasIds(actor.id)).includes(kelasId)) {
      throw new ForbiddenException('Anda bukan wali kelas untuk kelas ini');
    }
    const kelas = await this.prisma.kelas.findUnique({ where: { id: kelasId }, select: { id: true, nama: true } });
    if (!kelas) throw new BadRequestException('Kelas tidak ditemukan');
    const hariIni = todayJakarta();
    const akhir = sampai > hariIni ? hariIni : sampai;
    const kandidat = dari <= akhir ? effectiveWeekdaysInRange(dari, akhir) : [];
    const tanggalList = kandidat;

    const [siswa, catatan] = await Promise.all([
      this.prisma.siswa.findMany({
        where: { kelasId, status: 'AKTIF' },
        select: { id: true, nis: true, nama: true, user: { select: { nama: true, fotoProfil: true } } },
      }),
      tanggalList.length
        ? this.prisma.absensiHarian.findMany({ where: { kelasId, tanggal: { in: tanggalList } }, select: { siswaId: true, tanggal: true, status: true } })
        : Promise.resolve([] as { siswaId: string; tanggal: string; status: string | null }[]),
    ]);
    const peta = new Map<string, string | null>(catatan.map((c) => [`${c.siswaId}|${c.tanggal}`, c.status]));
    const bolehAlpa = await aturanAlpaHarian(this.prisma, tanggalList, siswa.map((s) => s.id));
    const hasil = siswa.map((s) => {
      const alpa = bolehAlpa(s.id);
      const jumlah: Record<Status, number> = { HADIR: 0, IZIN: 0, SAKIT: 0, ALPA: 0 };
      const tidakHadir: { tanggal: string; status: Status }[] = [];
      for (const t of tanggalList) {
        const rec = peta.get(`${s.id}|${t}`);
        let k: Status;
        if (rec && (STATUS as readonly string[]).includes(rec)) k = rec as Status;
        else if (alpa(t)) k = 'ALPA';
        else continue;
        jumlah[k]++;
        if (k !== 'HADIR') tidakHadir.push({ tanggal: t, status: k });
      }
      const efektif = jumlah.HADIR + jumlah.IZIN + jumlah.SAKIT + jumlah.ALPA;
      const persen = efektif ? Math.round((jumlah.HADIR / efektif) * 1000) / 10 : null;
      return { siswaId: s.id, nis: s.nis, nama: s.user?.nama ?? s.nama ?? '-', fotoProfil: s.user?.fotoProfil ?? null, ...jumlah, hariEfektif: efektif, persen, tidakHadir };
    }).sort((a, b) => a.nama.localeCompare(b.nama, 'id', { sensitivity: 'base' }));
    const hariEfektif = hasil.length ? Math.max(...hasil.map((x) => x.hariEfektif)) : 0;
    return { kelas, dari, sampai: akhir, hariEfektif, siswa: hasil };
  }

  async excel(actor: Actor, kelasId?: string, dari?: string, sampai?: string, batas = 80) {
    const d = await this.rekap(actor, kelasId, dari, sampai);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Rekap Kehadiran', { views: [{ state: 'frozen', ySplit: 4 }] });
    ws.mergeCells('A1:J1');
    ws.getCell('A1').value = `REKAP KEHADIRAN KELAS ${d.kelas.nama}`;
    ws.getCell('A1').font = { bold: true, size: 14 };
    ws.mergeCells('A2:J2');
    ws.getCell('A2').value = `${tglDMY(d.dari)} s/d ${tglDMY(d.sampai)} · ${d.hariEfektif} hari efektif · batas kehadiran ${batas}%`;
    ws.getCell('A2').font = { color: { argb: 'FF64748B' } };
    const header = ws.getRow(4);
    header.values = ['No', 'NIS', 'Nama', 'Hadir', 'Izin', 'Sakit', 'Alpa', '% Hadir', 'Keterangan', 'Tanggal tidak hadir'];
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.alignment = { vertical: 'middle', horizontal: 'center' };
    header.height = 22;
    for (let c = 1; c <= 10; c++) header.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD7263D' } };
    [5, 14, 32, 8, 8, 8, 8, 10, 20, 50].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
    d.siswa.forEach((s, i) => {
      const ket = s.persen === null ? '-' : s.persen < batas ? 'Perlu perhatian' : s.ALPA >= 3 ? 'Sering alpa' : 'Baik';
      const row = ws.addRow([i + 1, s.nis, s.nama, s.HADIR, s.IZIN, s.SAKIT, s.ALPA, s.persen ?? '-', ket,
        s.tidakHadir.map((t) => `${t.tanggal.slice(8)}/${t.tanggal.slice(5, 7)} ${t.status[0]}`).join(', ')]);
      row.alignment = { vertical: 'middle', wrapText: true };
      for (let c = 4; c <= 9; c++) row.getCell(c).alignment = { horizontal: 'center', vertical: 'middle' };
      if (ket !== 'Baik' && ket !== '-') row.getCell(9).font = { bold: true, color: { argb: 'FFC2410C' } };
    });
    const detail = await this.detailBaris(d);
    await tambahSheetDetailAbsensi(wb, `DETAIL ABSENSI KELAS ${d.kelas.nama} · ${tglDMY(d.dari)} s/d ${tglDMY(d.sampai)}`, detail);
    return { buffer: Buffer.from(await wb.xlsx.writeBuffer()), kelas: d.kelas.nama };
  }

  async pdf(actor: Actor, kelasId?: string, dari?: string, sampai?: string, batas = 80) {
    const d = await this.rekap(actor, kelasId, dari, sampai);
    const buffer = await buatPdfRekapKehadiran({
      judul: `REKAP KEHADIRAN KELAS ${d.kelas.nama}`,
      periode: `${tglDMY(d.dari)} s/d ${tglDMY(d.sampai)}`,
      batas,
      ringkasan: d.siswa,
      detail: await this.detailBaris(d),
    });
    return { buffer, kelas: d.kelas.nama };
  }

  private async detailBaris(d: Awaited<ReturnType<RekapKehadiranService['rekap']>>): Promise<BarisDetailAbsensi[]> {
    const ids = d.siswa.map((s) => s.siswaId);
    const records = ids.length
      ? await this.prisma.absensiHarian.findMany({ where: { kelasId: d.kelas.id, siswaId: { in: ids }, tanggal: { gte: d.dari, lte: d.sampai } } })
      : [];
    const info = new Map(d.siswa.map((s) => [s.siswaId, s]));
    const tercatat = records.filter((r) => r.status || r.waktuPulang);
    const ada = new Set(tercatat.map((r) => `${r.siswaId}|${r.tanggal}`));
    const detail: BarisDetailAbsensi[] = [
      ...tercatat.map((r) => ({ ...r, nis: info.get(r.siswaId)?.nis ?? null, nama: info.get(r.siswaId)?.nama ?? '-' })),
      ...d.siswa.flatMap((s) => s.tidakHadir.filter((t) => !ada.has(`${s.siswaId}|${t.tanggal}`)).map((t) => ({ tanggal: t.tanggal, nis: s.nis, nama: s.nama, status: t.status }))),
    ].sort((a, b) => a.nama.localeCompare(b.nama, 'id', { sensitivity: 'base' }) || a.tanggal.localeCompare(b.tanggal));
    return detail;
  }
}
