import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { PrismaService } from '../prisma/prisma.service';
import { semuaHariDalamRentang, todayJakarta } from '../common/utils/jakarta-date.util';
import { tglDMY } from '../common/utils/tanggal-dmy.util';
import { bacaShiftList, jadwalHari } from './jadwal-pkl.util';
import { aturanAlpaPkl } from './mulai-absen-pkl.util';
import { tambahSheetDetailAbsensi, type BarisDetailAbsensi } from '../common/utils/excel-detail-absensi.util';
import { buatPdfRekapKehadiran } from '../common/utils/pdf-rekap-kehadiran.util';

type Actor = { id: string; role: string };
const POLA = /^\d{4}-\d{2}-\d{2}$/;
const STATUS = ['HADIR', 'IZIN', 'SAKIT', 'LIBUR', 'ALPA'] as const;
type Status = (typeof STATUS)[number];
const HURUF: Record<Status, string> = { HADIR: 'H', IZIN: 'I', SAKIT: 'S', LIBUR: 'L', ALPA: 'A' };

@Injectable()
export class RekapKehadiranPklService {
  constructor(private readonly prisma: PrismaService) {}

  private async guruId(actor: Actor) {
    if (actor.role !== 'GURU') return null;
    const g = await this.prisma.guru.findUnique({ where: { userId: actor.id }, select: { id: true } });
    return g?.id ?? '-';
  }

  async instansiTersedia(actor: Actor) {
    const guruId = await this.guruId(actor);
    const list = await this.prisma.penempatanMagang.findMany({
      where: { status: 'AKTIF', ...(guruId ? { guruPembimbingId: guruId } : {}) },
      select: { tempatMagang: { select: { id: true, namaTempat: true } } },
      distinct: ['tempatMagangId'],
    });
    return list
      .map((p) => ({ id: p.tempatMagang.id, nama: p.tempatMagang.namaTempat }))
      .sort((a, b) => a.nama.localeCompare(b.nama, 'id', { numeric: true }));
  }

  async rekap(actor: Actor, tempatMagangId?: string, dari?: string, sampai?: string) {
    if (!tempatMagangId) throw new BadRequestException('Pilih instansi');
    if (!dari || !sampai || !POLA.test(dari) || !POLA.test(sampai) || dari > sampai) throw new BadRequestException('Rentang tanggal tidak valid');
    const tempat = await this.prisma.tempatMagang.findUnique({ where: { id: tempatMagangId }, select: { id: true, namaTempat: true, shiftPkl: true } });
    if (!tempat) throw new BadRequestException('Instansi tidak ditemukan');
    const guruId = await this.guruId(actor);
    const penempatan = await this.prisma.penempatanMagang.findMany({
      where: { tempatMagangId, status: 'AKTIF', ...(guruId ? { guruPembimbingId: guruId } : {}) },
      include: { siswa: { select: { id: true, nis: true, nama: true, user: { select: { nama: true, fotoProfil: true } } } } },
    });
    if (guruId && penempatan.length === 0) throw new ForbiddenException('Anda bukan pembimbing di instansi ini');
    const hasil = await this.hitung(penempatan, tempat.shiftPkl, dari, sampai);
    const hariKerja = hasil.siswa.length ? Math.max(...hasil.siswa.map((x) => x.hariEfektif)) : 0;
    return {
      kelas: { id: tempat.id, nama: tempat.namaTempat },
      dari,
      sampai: hasil.akhir,
      hariEfektif: hariKerja,
      totalLibur: hasil.siswa.reduce((n, x) => n + x.LIBUR, 0),
      siswa: hasil.siswa,
    };
  }

  async rekapSaya(userId: string, dari?: string, sampai?: string) {
    if (!dari || !sampai || !POLA.test(dari) || !POLA.test(sampai) || dari > sampai) throw new BadRequestException('Rentang tanggal tidak valid');
    const penempatan = await this.prisma.penempatanMagang.findFirst({
      where: { status: 'AKTIF', siswa: { userId } },
      include: {
        siswa: { select: { id: true, nis: true, nama: true, user: { select: { nama: true, fotoProfil: true } } } },
        tempatMagang: { select: { id: true, namaTempat: true, shiftPkl: true } },
      },
    });
    if (!penempatan) return { hasPenempatan: false };
    const hasil = await this.hitung([penempatan], penempatan.tempatMagang.shiftPkl, dari, sampai);
    return {
      hasPenempatan: true,
      instansi: penempatan.tempatMagang.namaTempat,
      dari,
      sampai: hasil.akhir,
      rekap: hasil.siswa[0],
    };
  }

  private async hitung<P extends {
    id: string; tempatMagangId: string; tanggalMulai: Date; jadwalMode: string; hadirMulai: number | null; hadirSelesai: number | null; pulangMulai: number | null; pulangSelesai: number | null; catatanJadwal: string | null; polaShift: unknown;
    siswa: { id: string; nis: string; nama: string | null; user: { nama: string; fotoProfil: string | null } | null };
  }>(penempatan: P[], shiftPkl: unknown, dari: string, sampai: string) {
    const hariIni = todayJakarta();
    const akhir = sampai > hariIni ? hariIni : sampai;
    const kandidat = dari <= akhir ? semuaHariDalamRentang(dari, akhir) : [];
    const records = kandidat.length && penempatan.length
      ? await this.prisma.absensiMagang.findMany({
          where: { penempatanId: { in: penempatan.map((p) => p.id) }, tanggal: { in: kandidat } },
          select: { penempatanId: true, tanggal: true, status: true, shift: true },
        })
      : [];
    const peta = new Map(records.map((r) => [`${r.penempatanId}|${r.tanggal}`, r]));
    const shiftList = bacaShiftList(shiftPkl);
    const bolehAlpa = await aturanAlpaPkl(this.prisma, penempatan);

    const hasil = penempatan.map((p) => {
      const alpa = bolehAlpa(p);
      const jumlah: Record<Status, number> = { HADIR: 0, IZIN: 0, SAKIT: 0, LIBUR: 0, ALPA: 0 };
      const tidakHadir: { tanggal: string; status: Status }[] = [];
      for (const t of kandidat) {
        const rec = peta.get(`${p.id}|${t}`);
        let st: Status;
        if (rec?.status && (STATUS as readonly string[]).includes(rec.status)) st = rec.status as Status;
        else if (jadwalHari(p, shiftList, t, rec?.shift).libur) st = 'LIBUR';
        else if (!alpa(t)) continue;
        else st = 'ALPA';
        jumlah[st]++;
        if (st !== 'HADIR') tidakHadir.push({ tanggal: t, status: st });
      }
      const efektif = jumlah.HADIR + jumlah.IZIN + jumlah.SAKIT + jumlah.ALPA;
      const persen = efektif ? Math.round((jumlah.HADIR / efektif) * 1000) / 10 : null;
      const nama = p.siswa.user?.nama ?? p.siswa.nama ?? '-';
      return { siswaId: p.siswa.id, nis: p.siswa.nis, nama, fotoProfil: p.siswa.user?.fotoProfil ?? null, ...jumlah, hariEfektif: efektif, persen, tidakHadir };
    }).sort((a, b) => a.nama.localeCompare(b.nama, 'id', { sensitivity: 'base' }));
    return { akhir, siswa: hasil };
  }

  async excel(actor: Actor, tempatMagangId?: string, dari?: string, sampai?: string, batas = 80) {
    const d = await this.rekap(actor, tempatMagangId, dari, sampai);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Rekap Kehadiran PKL', { views: [{ state: 'frozen', ySplit: 4 }] });
    ws.mergeCells('A1:L1');
    ws.getCell('A1').value = `REKAP KEHADIRAN PKL ${d.kelas.nama}`;
    ws.getCell('A1').font = { bold: true, size: 14 };
    ws.mergeCells('A2:L2');
    ws.getCell('A2').value = `${tglDMY(d.dari)} s/d ${tglDMY(d.sampai)} · libur tidak dihitung hari efektif · batas kehadiran ${batas}%`;
    ws.getCell('A2').font = { color: { argb: 'FF64748B' } };
    const header = ws.getRow(4);
    header.values = ['No', 'NIS', 'Nama', 'Hadir', 'Izin', 'Sakit', 'Libur', 'Alpa', 'Hari efektif', '% Hadir', 'Keterangan', 'Tanggal tidak hadir / libur'];
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.alignment = { vertical: 'middle', horizontal: 'center' };
    header.height = 22;
    for (let c = 1; c <= 12; c++) header.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD7263D' } };
    [5, 14, 32, 8, 8, 8, 8, 8, 12, 10, 20, 60].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
    d.siswa.forEach((s, i) => {
      const ket = s.persen === null ? '-' : s.persen < batas ? 'Perlu perhatian' : s.ALPA >= 3 ? 'Sering alpa' : 'Baik';
      const row = ws.addRow([i + 1, s.nis, s.nama, s.HADIR, s.IZIN, s.SAKIT, s.LIBUR, s.ALPA, s.hariEfektif, s.persen ?? '-', ket,
        s.tidakHadir.map((t) => `${t.tanggal.slice(8)}/${t.tanggal.slice(5, 7)} ${HURUF[t.status]}`).join(', ')]);
      row.alignment = { vertical: 'middle', wrapText: true };
      for (let c = 4; c <= 11; c++) row.getCell(c).alignment = { horizontal: 'center', vertical: 'middle' };
      if (ket !== 'Baik' && ket !== '-') row.getCell(11).font = { bold: true, color: { argb: 'FFC2410C' } };
    });
    const detail = await this.detailBaris(d);
    await tambahSheetDetailAbsensi(wb, `DETAIL ABSENSI PKL ${d.kelas.nama} · ${tglDMY(d.dari)} s/d ${tglDMY(d.sampai)}`, detail);
    return { buffer: Buffer.from(await wb.xlsx.writeBuffer()), kelas: d.kelas.nama };
  }

  async pdf(actor: Actor, tempatMagangId?: string, dari?: string, sampai?: string, batas = 80) {
    const d = await this.rekap(actor, tempatMagangId, dari, sampai);
    const buffer = await buatPdfRekapKehadiran({
      judul: `REKAP KEHADIRAN PKL ${d.kelas.nama}`,
      periode: `${tglDMY(d.dari)} s/d ${tglDMY(d.sampai)} · libur tidak dihitung hari efektif`,
      batas,
      ringkasan: d.siswa,
      detail: await this.detailBaris(d),
      denganLibur: true,
    });
    return { buffer, kelas: d.kelas.nama };
  }

  private async detailBaris(d: Awaited<ReturnType<RekapKehadiranPklService['rekap']>>): Promise<BarisDetailAbsensi[]> {
    const ids = d.siswa.map((s) => s.siswaId);
    const records = ids.length
      ? await this.prisma.absensiMagang.findMany({ where: { tempatMagangId: d.kelas.id, siswaId: { in: ids }, tanggal: { gte: d.dari, lte: d.sampai } } })
      : [];
    const info = new Map(d.siswa.map((s) => [s.siswaId, s]));
    const tercatat = records.filter((r) => r.status || r.waktuPulang);
    const ada = new Set(tercatat.map((r) => `${r.siswaId}|${r.tanggal}`));
    const detail: BarisDetailAbsensi[] = [
      ...tercatat.map((r) => ({ ...r, nis: info.get(r.siswaId)?.nis ?? null, nama: info.get(r.siswaId)?.nama ?? '-' })),
      ...d.siswa.flatMap((s) => s.tidakHadir.filter((t) => !ada.has(`${s.siswaId}|${t.tanggal}`))
        .map((t) => ({ tanggal: t.tanggal, nis: s.nis, nama: s.nama, status: t.status }))),
    ].sort((a, b) => a.nama.localeCompare(b.nama, 'id', { sensitivity: 'base' }) || a.tanggal.localeCompare(b.tanggal));
    return detail;
  }
}
