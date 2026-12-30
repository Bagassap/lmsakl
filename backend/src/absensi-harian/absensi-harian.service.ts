import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { KelasService } from '../kelas/kelas.service';
import { NotificationService } from '../notification/notification.service';
import { NotificationType } from '../../generated/prisma/client';
import { jakartaParts, todayJakarta as todayStr, effectiveWeekdaysInRange, monthToDateRange, addDaysUTC } from '../common/utils/jakarta-date.util';
import { aturanAlpaHarian } from './aturan-alpa-harian.util';

export type RangeSiswaSummary = { HADIR: number; IZIN: number; SAKIT: number; ALPA: number; totalHariEfektif: number; persentaseKehadiran: number };
export type RangeSiswaRow = {
  siswaId: string;
  nama: string | null;
  nis: string | null;
  byTanggal: Record<string, {
    status: string | null; waktuAbsen: string | null; waktuPulang: string | null;
    foto: string | null; ttd: string | null; lokasi: string | null;
    fotoPulang: string | null; ttdPulang: string | null; lokasiPulang: string | null;
  }>;
  summary: RangeSiswaSummary;
};
export type RekapRangeData = {
  kelas: { nama: string } | null;
  tanggalMulai: string;
  tanggalSelesai: string;
  tanggalList: string[];
  siswa: RangeSiswaRow[];
};

export type AbsenWindow = 'HADIR' | 'PULANG' | 'BOTH' | 'CLOSED';

export type LaporanSeringTidakHadirRow = {
  siswaId: string;
  nama: string | null;
  nis: string | null;
  fotoProfil: string | null;
  kelasId: string;
  kelasNama: string;
  summary: RangeSiswaSummary;
};
export type LaporanSeringTidakHadir = {
  periode: 'mingguan' | 'bulanan';
  tanggalMulai: string;
  tanggalSelesai: string;
  tanggalList: string[];
  siswa: LaporanSeringTidakHadirRow[];
};

export type JadwalOverrideRow = {
  hadirStartMinutes: number | null;
  hadirEndMinutes: number | null;
  pulangStartMinutes: number | null;
  pulangEndMinutes: number | null;
  keterangan: string | null;
} | null;

function defaultHadirStart(): number { return 6 * 60; }
function defaultHadirEnd(): number { return 9 * 60; }
function defaultPulangStart(isFriday: boolean): number { return isFriday ? 11 * 60 : 14 * 60; }
function defaultPulangEnd(isFriday: boolean): number { return isFriday ? 12 * 60 : 17 * 60; }

function minutesLabel(minutes: number): string {
  const h = Math.floor(minutes / 60).toString().padStart(2, '0');
  const m = (minutes % 60).toString().padStart(2, '0');
  return `${h}.${m}`;
}

function currentWindow(override: JadwalOverrideRow): AbsenWindow {
  const { hour, minute, dayOfWeek } = jakartaParts();
  const isMonFri = dayOfWeek >= 1 && dayOfWeek <= 5;
  if (!isMonFri) return 'CLOSED';

  const minutesNow = hour * 60 + minute;
  const isFriday = dayOfWeek === 5;
  const hadirStart = override?.hadirStartMinutes ?? defaultHadirStart();
  const hadirEnd = override?.hadirEndMinutes ?? defaultHadirEnd();
  const pulangStart = override?.pulangStartMinutes ?? defaultPulangStart(isFriday);
  const pulangEnd = override?.pulangEndMinutes ?? defaultPulangEnd(isFriday);

  const hadirOpen = minutesNow >= hadirStart && minutesNow < hadirEnd;
  const pulangOpen = minutesNow >= pulangStart && minutesNow < pulangEnd;

  if (hadirOpen && pulangOpen) return 'BOTH';
  if (hadirOpen) return 'HADIR';
  if (pulangOpen) return 'PULANG';
  return 'CLOSED';
}

function pulangWindowLabel(override: JadwalOverrideRow): string {
  const { dayOfWeek } = jakartaParts();
  const isFriday = dayOfWeek === 5;
  const pulangStart = override?.pulangStartMinutes ?? defaultPulangStart(isFriday);
  const pulangEnd = override?.pulangEndMinutes ?? defaultPulangEnd(isFriday);
  const isOverridden = override != null && (override.pulangStartMinutes != null || override.pulangEndMinutes != null);
  const note = isOverridden ? `, hari ini disesuaikan${override?.keterangan ? ` (${override.keterangan})` : ''}` : '';
  return `${minutesLabel(pulangStart)}-${minutesLabel(pulangEnd)} WIB (${isFriday ? 'Jumat' : 'Senin-Kamis'}${note})`;
}

function isValidGpsLokasi(lokasi?: string): boolean {
  if (!lokasi) return false;
  const parts = lokasi.split(',');
  if (parts.length !== 2) return false;
  const lat = Number(parts[0].trim());
  const lng = Number(parts[1].trim());
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  return true;
}

@Injectable()
export class AbsensiHarianService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly kelasService: KelasService,
    private readonly notificationService: NotificationService,
  ) {}

  async getRekapKelas(kelasId: string, tanggal: string) {
    const kelas = await this.prisma.kelas.findUnique({
      where: { id: kelasId },
      include: { waliKelasGuru: { include: { user: { select: { nama: true } } } } },
    });
    if (!kelas) throw new NotFoundException('Kelas tidak ditemukan');

    const siswaList = await this.prisma.siswa.findMany({
      where: { kelasId },
      include: { user: { select: { id: true, nama: true, fotoProfil: true } } },
      orderBy: { nama: 'asc' },
    });

    const existing = await this.prisma.absensiHarian.findMany({
      where: { kelasId, tanggal },
    });
    const docMap = new Map(existing.map((a) => [a.siswaId, a]));

    const rekap = { HADIR: 0, IZIN: 0, SAKIT: 0, ALPA: 0 };
    let pulangCount = 0;
    const siswa = siswaList.map((s) => {
      const doc = docMap.get(s.id) ?? null;
      const status = doc?.status ?? null;
      if (status && status in rekap) rekap[status as keyof typeof rekap]++;
      if (doc?.waktuPulang) pulangCount++;
      return {
        siswaId: s.id,
        userId: s.userId,
        nama: s.user?.nama ?? s.nama,
        nis: s.nis,
        fotoProfil: s.user?.fotoProfil ?? null,
        status,
        waktuAbsen: doc?.waktuAbsen ?? null,
        lokasi: doc?.lokasi ?? null,
        foto: doc?.foto ?? null,
        ttd: doc?.ttd ?? null,
        catatan: doc?.catatan ?? null,
        waktuPulang: doc?.waktuPulang ?? null,
        lokasiPulang: doc?.lokasiPulang ?? null,
        fotoPulang: doc?.fotoPulang ?? null,
        ttdPulang: doc?.ttdPulang ?? null,
        catatanPulang: doc?.catatanPulang ?? null,
      };
    });

    return { kelasId, kelas, tanggal, rekap, pulangCount, siswa };
  }

  async getAllRekap(tanggal: string, userId: string, role: string) {
    let kelasList: { id: string }[];
    if (role === 'GURU') {
      const ids = await this.kelasService.getGuruKelasIds(userId);
      kelasList = ids.map((id) => ({ id }));
    } else {
      kelasList = await this.prisma.kelas.findMany({ select: { id: true } });
    }
    return Promise.all(kelasList.map((k) => this.getRekapKelas(k.id, tanggal)));
  }

  async getForActor(userId: string, role: string, tanggal: string, kelasId?: string) {
    if (role === 'GURU') {
      const myKelasIds = await this.kelasService.getGuruKelasIds(userId);
      if (kelasId) {
        if (!myKelasIds.includes(kelasId)) {
          throw new ForbiddenException('Anda bukan wali kelas untuk kelas ini');
        }
        return [await this.getRekapKelas(kelasId, tanggal)];
      }
      return Promise.all(myKelasIds.map((id) => this.getRekapKelas(id, tanggal)));
    }

    if (kelasId) return [await this.getRekapKelas(kelasId, tanggal)];
    return this.getAllRekap(tanggal, userId, role);
  }

  async kirimPengingatBelumAbsen(
    kelasId: string | undefined,
    tanggal: string,
    actorUserId: string,
    actorRole: string,
  ) {
    const isAdmin = actorRole === 'ADMIN';

    let kelasNama: string | null = null;
    if (!isAdmin) {
      if (!kelasId) throw new BadRequestException('kelasId wajib diisi');
      const myKelasIds = await this.kelasService.getGuruKelasIds(actorUserId);
      if (!myKelasIds.includes(kelasId)) {
        throw new ForbiddenException('Anda bukan wali kelas untuk kelas ini');
      }
      const kelas = await this.prisma.kelas.findUnique({ where: { id: kelasId }, select: { nama: true } });
      if (!kelas) throw new NotFoundException('Kelas tidak ditemukan');
      kelasNama = kelas.nama;
    }

    const siswaList = await this.prisma.siswa.findMany({
      where: isAdmin ? { userId: { not: null } } : { kelasId, userId: { not: null } },
      select: { id: true, userId: true },
    });
    const existing = await this.prisma.absensiHarian.findMany({
      where: isAdmin ? { tanggal } : { kelasId, tanggal },
      select: { siswaId: true, status: true },
    });
    const statusMap = new Map(existing.map((a) => [a.siswaId, a.status]));
    const belumAbsenUserIds = siswaList
      .filter((s) => {
        const status = statusMap.get(s.id) ?? null;
        return status === null || status === 'ALPA';
      })
      .map((s) => s.userId!);

    if (belumAbsenUserIds.length === 0) return { count: 0 };

    await this.notificationService.createMany(belumAbsenUserIds, {
      title:   'Pengingat Absen',
      message: isAdmin
        ? 'Kamu belum tercatat absen hari ini. Segera lakukan presensi.'
        : `Kamu belum tercatat absen hari ini di kelas ${kelasNama}. Segera lakukan presensi.`,
      type:    NotificationType.ABSENSI,
      link:    '/absensi-harian',
    });

    return { count: belumAbsenUserIds.length };
  }

  async kirimPengingatAbsen(kelasId: string, tanggal: string, userId: string, role: string) {
    if (role === 'GURU') {
      const myKelasIds = await this.kelasService.getGuruKelasIds(userId);
      if (!myKelasIds.includes(kelasId)) {
        throw new ForbiddenException('Anda bukan wali kelas untuk kelas ini');
      }
    }

    const rekap = await this.getRekapKelas(kelasId, tanggal);
    const belumAbsen = rekap.siswa.filter((s) => s.status === null && s.userId != null);
    if (belumAbsen.length === 0) {
      return { count: 0 };
    }

    await this.notificationService.createMany(
      belumAbsen.map((s) => s.userId as string),
      {
        title: 'Pengingat Absensi',
        message: `Anda belum melakukan absensi hari ini di kelas ${rekap.kelas?.nama ?? ''}. Segera lakukan absensi sebelum jendela absen ditutup.`,
        type: NotificationType.ABSENSI,
        link: '/siswa/absensi-harian',
      },
    );

    return { count: belumAbsen.length };
  }

  async getLaporanSeringTidakHadir(
    userId: string,
    role: string,
    periode: 'mingguan' | 'bulanan',
    kelasId?: string,
  ): Promise<LaporanSeringTidakHadir> {
    const end = todayStr();
    const start = addDaysUTC(end, periode === 'bulanan' ? -29 : -6);
    const tanggalList = effectiveWeekdaysInRange(start, end);

    let kelasIds: string[];
    if (role === 'GURU') {
      const myKelasIds = await this.kelasService.getGuruKelasIds(userId);
      if (kelasId) {
        if (!myKelasIds.includes(kelasId)) {
          throw new ForbiddenException('Anda bukan wali kelas untuk kelas ini');
        }
        kelasIds = [kelasId];
      } else {
        kelasIds = myKelasIds;
      }
    } else if (kelasId) {
      kelasIds = [kelasId];
    } else {
      kelasIds = (await this.prisma.kelas.findMany({ select: { id: true } })).map((k) => k.id);
    }

    if (kelasIds.length === 0) {
      return { periode, tanggalMulai: start, tanggalSelesai: end, tanggalList, siswa: [] };
    }

    const siswaList = await this.prisma.siswa.findMany({
      where: { kelasId: { in: kelasIds } },
      include: { user: { select: { nama: true, fotoProfil: true } }, kelas: { select: { nama: true } } },
      orderBy: { nama: 'asc' },
    });
    const records = tanggalList.length > 0
      ? await this.prisma.absensiHarian.findMany({ where: { kelasId: { in: kelasIds }, tanggal: { in: tanggalList } } })
      : [];
    const recMap = new Map(records.map((r) => [`${r.siswaId}|${r.tanggal}`, r]));
    const bolehAlpa = await aturanAlpaHarian(this.prisma, tanggalList, siswaList.map((s) => s.id));

    const siswa = siswaList
      .map((s) => {
        const row = this.buildRangeSiswaRow(s.id, s.user?.nama ?? s.nama, s.nis, tanggalList, recMap, bolehAlpa(s.id));
        return {
          siswaId: row.siswaId,
          nama: row.nama,
          nis: row.nis,
          fotoProfil: s.user?.fotoProfil ?? null,
          kelasId: s.kelasId,
          kelasNama: s.kelas?.nama ?? '-',
          summary: row.summary,
        };
      })
      .filter((r) => r.summary.ALPA > 0)
      .sort((a, b) => b.summary.ALPA - a.summary.ALPA || a.summary.persentaseKehadiran - b.summary.persentaseKehadiran);

    return { periode, tanggalMulai: start, tanggalSelesai: end, tanggalList, siswa };
  }

  async getRekapKelasForExport(kelasId: string, tanggal: string, userId: string, role: string) {
    if (role === 'GURU') {
      const myKelasIds = await this.kelasService.getGuruKelasIds(userId);
      if (!myKelasIds.includes(kelasId)) {
        throw new ForbiddenException('Anda bukan wali kelas untuk kelas ini');
      }
    }
    return this.getRekapKelas(kelasId, tanggal);
  }

  private buildRangeSiswaRow(
    siswaId: string,
    nama: string | null,
    nis: string | null,
    tanggalList: string[],
    recMap: Map<string, {
      status: string | null; waktuAbsen: string | null; waktuPulang: string | null;
      foto?: string | null; ttd?: string | null; lokasi?: string | null;
      fotoPulang?: string | null; ttdPulang?: string | null; lokasiPulang?: string | null;
    }>,
    bolehAlpa: (tanggal: string) => boolean = () => true,
  ): RangeSiswaRow {
    const byTanggal: RangeSiswaRow['byTanggal'] = {};
    const tally = { HADIR: 0, IZIN: 0, SAKIT: 0, ALPA: 0 };
    let hariEfektif = 0;
    for (const tgl of tanggalList) {
      const rec = recMap.get(`${siswaId}|${tgl}`);
      const status = rec?.status ?? null;
      byTanggal[tgl] = {
        status, waktuAbsen: rec?.waktuAbsen ?? null, waktuPulang: rec?.waktuPulang ?? null,
        foto: rec?.foto ?? null, ttd: rec?.ttd ?? null, lokasi: rec?.lokasi ?? null,
        fotoPulang: rec?.fotoPulang ?? null, ttdPulang: rec?.ttdPulang ?? null, lokasiPulang: rec?.lokasiPulang ?? null,
      };
      if (!status && !bolehAlpa(tgl)) continue;
      hariEfektif++;
      const tallyKey = (status ?? 'ALPA') as keyof typeof tally;
      if (tallyKey in tally) tally[tallyKey]++;
    }
    const totalHariEfektif = hariEfektif;
    const persentaseKehadiran = totalHariEfektif > 0 ? Math.round((tally.HADIR / totalHariEfektif) * 1000) / 10 : 0;
    return { siswaId, nama, nis, byTanggal, summary: { ...tally, totalHariEfektif, persentaseKehadiran } };
  }

  private resolveRange(
    mode: 'mingguan' | 'bulanan',
    tanggalMulai?: string,
    tanggalSelesai?: string,
    bulan?: string,
    tahun?: string,
  ): { start: string; end: string } {
    if (mode === 'bulanan') {
      const b = Number(bulan);
      const t = Number(tahun);
      if (!Number.isInteger(b) || b < 1 || b > 12 || !Number.isInteger(t)) {
        throw new BadRequestException('bulan/tahun tidak valid');
      }
      return monthToDateRange(b, t);
    }
    if (!tanggalMulai || !tanggalSelesai) {
      throw new BadRequestException('tanggalMulai/tanggalSelesai wajib diisi untuk mode mingguan');
    }
    if (tanggalMulai > tanggalSelesai) {
      throw new BadRequestException('tanggalMulai harus sebelum atau sama dengan tanggalSelesai');
    }
    return { start: tanggalMulai, end: tanggalSelesai };
  }

  async getRekapKelasRangeForExport(
    kelasId: string,
    mode: 'mingguan' | 'bulanan',
    userId: string,
    role: string,
    opts: { tanggalMulai?: string; tanggalSelesai?: string; bulan?: string; tahun?: string },
  ): Promise<RekapRangeData> {
    if (role === 'GURU') {
      const myKelasIds = await this.kelasService.getGuruKelasIds(userId);
      if (!myKelasIds.includes(kelasId)) {
        throw new ForbiddenException('Anda bukan wali kelas untuk kelas ini');
      }
    }
    const kelas = await this.prisma.kelas.findUnique({ where: { id: kelasId } });
    if (!kelas) throw new NotFoundException('Kelas tidak ditemukan');

    const { start, end } = this.resolveRange(mode, opts.tanggalMulai, opts.tanggalSelesai, opts.bulan, opts.tahun);
    const tanggalList = effectiveWeekdaysInRange(start, end);

    const siswaList = await this.prisma.siswa.findMany({
      where: { kelasId },
      include: { user: { select: { nama: true } } },
      orderBy: { nama: 'asc' },
    });
    const records = tanggalList.length > 0
      ? await this.prisma.absensiHarian.findMany({ where: { kelasId, tanggal: { in: tanggalList } } })
      : [];
    const recMap = new Map(records.map((r) => [`${r.siswaId}|${r.tanggal}`, r]));
    const bolehAlpa = await aturanAlpaHarian(this.prisma, tanggalList, siswaList.map((s) => s.id));

    const siswa = siswaList.map((s) =>
      this.buildRangeSiswaRow(s.id, s.user?.nama ?? s.nama, s.nis, tanggalList, recMap, bolehAlpa(s.id)),
    );

    return { kelas: { nama: kelas.nama }, tanggalMulai: start, tanggalSelesai: end, tanggalList, siswa };
  }

  async getSiswaAbsensiRangeForExport(
    siswaId: string,
    mode: 'mingguan' | 'bulanan',
    userId: string,
    role: string,
    opts: { tanggalMulai?: string; tanggalSelesai?: string; bulan?: string; tahun?: string },
  ): Promise<RekapRangeData> {
    const siswa = await this.assertSiswaAccessible(siswaId, userId, role);
    const { start, end } = this.resolveRange(mode, opts.tanggalMulai, opts.tanggalSelesai, opts.bulan, opts.tahun);
    const tanggalList = effectiveWeekdaysInRange(start, end);

    const records = tanggalList.length > 0
      ? await this.prisma.absensiHarian.findMany({ where: { siswaId, tanggal: { in: tanggalList } } })
      : [];
    const recMap = new Map(records.map((r) => [`${r.siswaId}|${r.tanggal}`, r]));
    const bolehAlpa = await aturanAlpaHarian(this.prisma, tanggalList, [siswa.id]);
    const row = this.buildRangeSiswaRow(siswa.id, siswa.user?.nama ?? siswa.nama, siswa.nis, tanggalList, recMap, bolehAlpa(siswa.id));

    return {
      kelas: siswa.kelas ? { nama: siswa.kelas.nama } : null,
      tanggalMulai: start,
      tanggalSelesai: end,
      tanggalList,
      siswa: [row],
    };
  }

  private async assertSiswaAccessible(siswaId: string, userId: string, role: string) {
    const siswa = await this.prisma.siswa.findUnique({
      where: { id: siswaId },
      include: { kelas: true, user: { select: { nama: true } } },
    });
    if (!siswa) throw new NotFoundException('Siswa tidak ditemukan');
    if (role === 'GURU') {
      const myKelasIds = await this.kelasService.getGuruKelasIds(userId);
      if (!myKelasIds.includes(siswa.kelasId)) {
        throw new ForbiddenException('Anda bukan wali kelas untuk siswa ini');
      }
    }
    return siswa;
  }

  async getSiswaAbsensiForExport(siswaId: string, tanggal: string, userId: string, role: string) {
    const siswa = await this.assertSiswaAccessible(siswaId, userId, role);
    const doc = await this.prisma.absensiHarian.findUnique({
      where: { siswaId_tanggal: { siswaId, tanggal } },
    });
    return {
      kelas: siswa.kelas ? { nama: siswa.kelas.nama } : null,
      tanggal,
      siswa: [
        {
          siswaId: siswa.id,
          nama: siswa.user?.nama ?? siswa.nama,
          nis: siswa.nis,
          status: doc?.status ?? null,
          waktuAbsen: doc?.waktuAbsen ?? null,
          lokasi: doc?.lokasi ?? null,
          foto: doc?.foto ?? null,
          ttd: doc?.ttd ?? null,
          catatan: doc?.catatan ?? null,
          waktuPulang: doc?.waktuPulang ?? null,
          lokasiPulang: doc?.lokasiPulang ?? null,
          fotoPulang: doc?.fotoPulang ?? null,
          ttdPulang: doc?.ttdPulang ?? null,
          catatanPulang: doc?.catatanPulang ?? null,
        },
      ],
    };
  }

  async getTtdImage(siswaId: string, tanggal: string, tipe: 'hadir' | 'pulang', userId: string, role: string) {
    await this.assertSiswaAccessible(siswaId, userId, role);
    const doc = await this.prisma.absensiHarian.findUnique({
      where: { siswaId_tanggal: { siswaId, tanggal } },
    });
    const raw = tipe === 'pulang' ? doc?.ttdPulang : doc?.ttd;
    if (!raw) return null;
    const match = /^data:image\/(png|jpe?g);base64,([a-zA-Z0-9+/=]+)$/.exec(raw.trim());
    if (!match) return null;
    return {
      buffer: Buffer.from(match[2], 'base64'),
      mime: `image/${match[1] === 'jpg' ? 'jpeg' : match[1]}`,
    };
  }

  private async ditutupUntukSiswa(kelasId: string | null | undefined) {
    if (!kelasId) return false;
    const [p, kelas] = await Promise.all([
      this.prisma.pengaturanSistem.findUnique({ where: { id: 'singleton' }, select: { absensiHarianXIIAktif: true } }),
      this.prisma.kelas.findUnique({ where: { id: kelasId }, select: { nama: true } }),
    ]);
    if (!p || p.absensiHarianXIIAktif) return false;
    const nama = kelas?.nama?.trim().toUpperCase() ?? '';
    return nama.startsWith('XII') || /^12(?!\d)/.test(nama);
  }

  async getStatusSaya(userId: string, tanggal?: string) {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId } });
    const override = await this.getOverrideForDate(todayStr());
    const window = currentWindow(override);
    const pulangLabel = pulangWindowLabel(override);
    if (!siswa) return { sudahAbsen: false, sudahPulang: false, status: null, window, pulangLabel };
    const ditutup = await this.ditutupUntukSiswa(siswa.kelasId);
    const tgl = tanggal || todayStr();
    const record = await this.prisma.absensiHarian.findUnique({
      where: { siswaId_tanggal: { siswaId: siswa.id, tanggal: tgl } },
    });
    return {
      sudahAbsen: !!record?.waktuAbsen,
      sudahPulang: !!record?.waktuPulang,
      status: record?.status ?? null,
      tanggal: tgl,
      window,
      pulangLabel,
      record,
      ditutup,
    };
  }

  async getRiwayatSaya(userId: string, tipe: 'HADIR' | 'PULANG') {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId } });
    if (!siswa) return [];
    const rows = await this.prisma.absensiHarian.findMany({
      where: {
        siswaId: siswa.id,
        tanggal: todayStr(),
        ...(tipe === 'HADIR' ? { waktuAbsen: { not: null } } : { waktuPulang: { not: null } }),
      },
      take: 1,
      select: {
        tanggal: true, status: true,
        waktuAbsen: true, lokasi: true, foto: true, ttd: true, catatan: true,
        waktuPulang: true, lokasiPulang: true, fotoPulang: true, ttdPulang: true, catatanPulang: true,
      },
    });
    return rows;
  }

  async absenSendiri(
    userId: string,
    tipe: 'HADIR' | 'PULANG' | 'IZIN' | 'SAKIT',
    extras: { lokasi?: string; waktuAbsen?: string; ttd?: string; fotoUrl?: string; catatan?: string } = {},
  ) {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId } });
    if (!siswa) throw new NotFoundException('Profil siswa tidak ditemukan');
    if (await this.ditutupUntukSiswa(siswa.kelasId)) {
      throw new ForbiddenException('Absensi harian kelas XII sedang dinonaktifkan selama PKL. Gunakan menu Absensi PKL.');
    }

    const tanggal = todayStr();
    const override = await this.getOverrideForDate(tanggal);
    const window = currentWindow(override);
    const existing = await this.prisma.absensiHarian.findUnique({
      where: { siswaId_tanggal: { siswaId: siswa.id, tanggal } },
    });
    const jam = jakartaParts();
    const waktuServer = `${String(jam.hour).padStart(2, '0')}.${String(jam.minute).padStart(2, '0')}`;

    if (tipe === 'PULANG') {
      if (window !== 'PULANG' && window !== 'BOTH') {
        throw new ForbiddenException(
          window === 'HADIR'
            ? `Absen pulang belum tersedia. Absen pulang dibuka jam ${pulangWindowLabel(override)}`
            : `Waktu absen pulang hari ini sudah berakhir atau belum dibuka. Jendela pulang: ${pulangWindowLabel(override)}`,
        );
      }
      if (existing?.waktuPulang) throw new BadRequestException('Anda sudah absen pulang dan tidak bisa mengulang');
      if (existing?.status !== 'HADIR') {
        const st = existing?.status;
        throw new BadRequestException(st === 'IZIN' || st === 'SAKIT' || st === 'ALPA'
          ? `Hari ini Anda tercatat ${st === 'IZIN' ? 'izin' : st === 'SAKIT' ? 'sakit' : 'alpa'}, tidak ada absen pulang.`
          : 'Anda belum absen datang (Hadir) hari ini. Absen pulang hanya bisa setelah absen datang.');
      }
      if (!extras.fotoUrl) throw new BadRequestException('Foto wajib diisi untuk absen pulang');
      if (!isValidGpsLokasi(extras.lokasi)) throw new BadRequestException('Lokasi (GPS) wajib diisi dan harus berupa koordinat valid untuk absen pulang');
      if (!extras.ttd) throw new BadRequestException('Tanda tangan wajib diisi untuk absen pulang');

      const pulangData = {
        lokasiPulang: extras.lokasi,
        waktuPulang: waktuServer,
        ttdPulang: extras.ttd,
        fotoPulang: extras.fotoUrl,
        catatanPulang: extras.catatan,
      };
      return this.prisma.absensiHarian.upsert({
        where: { siswaId_tanggal: { siswaId: siswa.id, tanggal } },
        update: pulangData,
        create: { siswaId: siswa.id, kelasId: siswa.kelasId, tanggal, ...pulangData },
      });
    }

    if (window !== 'HADIR' && window !== 'BOTH') {
      throw new ForbiddenException('Absen datang hanya tersedia jam 06.00-09.00 WIB (Senin-Jumat)');
    }
    if (existing?.status) {
      throw new BadRequestException('Anda sudah mengisi absensi hari ini dan tidak bisa mengulang');
    }
    if (tipe === 'HADIR') {
      if (!extras.fotoUrl) throw new BadRequestException('Foto wajib diisi untuk absen hadir');
      if (!isValidGpsLokasi(extras.lokasi)) throw new BadRequestException('Lokasi (GPS) wajib diisi dan harus berupa koordinat valid untuk absen hadir');
      if (!extras.ttd) throw new BadRequestException('Tanda tangan wajib diisi untuk absen hadir');
    }
    if (tipe === 'IZIN' || tipe === 'SAKIT') {
      if (!extras.catatan?.trim()) throw new BadRequestException('Keterangan wajib diisi untuk Izin/Sakit');
      if (!extras.fotoUrl) throw new BadRequestException('Foto surat izin/sakit wajib diisi');
      if (!isValidGpsLokasi(extras.lokasi)) throw new BadRequestException('Lokasi (GPS) wajib diisi dan harus berupa koordinat valid untuk Izin/Sakit');
      if (!extras.ttd) throw new BadRequestException('Tanda tangan wajib diisi untuk Izin/Sakit');
    }

    const data = {
      status: tipe,
      lokasi: extras.lokasi,
      waktuAbsen: waktuServer,
      ttd: extras.ttd,
      foto: extras.fotoUrl,
      catatan: extras.catatan,
    };

    return this.prisma.absensiHarian.upsert({
      where: { siswaId_tanggal: { siswaId: siswa.id, tanggal } },
      update: data,
      create: { siswaId: siswa.id, kelasId: siswa.kelasId, tanggal, ...data },
    });
  }

  async upsertAbsensi(
    kelasId: string,
    tanggal: string,
    absensi: { siswaId: string; status: string }[],
    actorUserId: string,
    actorRole: string,
  ) {
    if (actorRole === 'GURU') {
      const myKelasIds = await this.kelasService.getGuruKelasIds(actorUserId);
      if (!myKelasIds.includes(kelasId)) {
        throw new ForbiddenException('Anda bukan wali kelas untuk kelas ini');
      }
    }

    const anggotaKelas = await this.prisma.siswa.findMany({
      where: { kelasId },
      select: { id: true },
    });
    const anggotaSet = new Set(anggotaKelas.map((s) => s.id));
    const invalid = absensi.find((a) => !anggotaSet.has(a.siswaId));
    if (invalid) {
      throw new ForbiddenException('Terdapat siswa yang bukan anggota kelas ini');
    }

    const ops = absensi.map((item) =>
      this.prisma.absensiHarian.upsert({
        where: { siswaId_tanggal: { siswaId: item.siswaId, tanggal } },
        update: { status: item.status },
        create: { siswaId: item.siswaId, kelasId, tanggal, status: item.status },
      }),
    );
    const result = await this.prisma.$transaction(ops);

    const kelas = await this.prisma.kelas.findUnique({ where: { id: kelasId }, select: { nama: true } });
    const siswaUsers = await this.prisma.siswa.findMany({
      where: { id: { in: absensi.map((a) => a.siswaId) }, userId: { not: null } },
      select: { userId: true },
    });
    await this.notificationService.createMany(
      siswaUsers.map((s) => s.userId!),
      {
        title:   'Absensi diperbarui',
        message: `Absensi harian kelas ${kelas?.nama ?? ''} tanggal ${tanggal} telah diisi`,
        type:    NotificationType.ABSENSI,
        link:    '/absensi-harian',
      },
    );

    return result;
  }

  @Cron('* * * * *', { timeZone: 'Asia/Jakarta' })
  async pengingatJadwalAbsen() {
    const { hour, minute, dayOfWeek } = jakartaParts();
    if (dayOfWeek < 1 || dayOfWeek > 5) return;
    const now = hour * 60 + minute;
    const isFriday = dayOfWeek === 5;
    const tanggal = todayStr();
    const override = await this.getOverrideForDate(tanggal);
    const hadirStart = override?.hadirStartMinutes ?? defaultHadirStart();
    const hadirEnd = override?.hadirEndMinutes ?? defaultHadirEnd();
    const pulangStart = override?.pulangStartMinutes ?? defaultPulangStart(isFriday);
    const pulangEnd = override?.pulangEndMinutes ?? defaultPulangEnd(isFriday);

    const kirim = (userIds: string[], title: string, message: string) =>
      this.notificationService.createMany(userIds, { title, message, type: NotificationType.ABSENSI, link: '/absensi-harian' });

    try {
      if (now === hadirStart) {
        const semua = await this.prisma.siswa.findMany({ where: { userId: { not: null }, id: { notIn: await this.siswaPklAktifIds(tanggal) } }, select: { userId: true } });
        await kirim(
          semua.map((s) => s.userId!),
          'Absen datang sudah dibuka',
          `Silakan absen datang sekarang. Ditutup pukul ${minutesLabel(hadirEnd)} WIB.`,
        );
      } else if (hadirEnd - hadirStart > 15 && now === hadirEnd - 15) {
        const belum = await this.siswaBelumHadir(tanggal);
        await kirim(belum, 'Absen datang segera ditutup', `Kamu belum absen datang. Ditutup pukul ${minutesLabel(hadirEnd)} WIB.`);
      } else if (now === pulangStart) {
        const belum = await this.siswaBelumPulang(tanggal);
        await kirim(belum, 'Absen pulang sudah dibuka', `Jangan lupa absen pulang. Ditutup pukul ${minutesLabel(pulangEnd)} WIB.`);
      } else if (pulangEnd - pulangStart > 15 && now === pulangEnd - 15) {
        const belum = await this.siswaBelumPulang(tanggal);
        await kirim(belum, 'Absen pulang segera ditutup', `Kamu belum absen pulang. Ditutup pukul ${minutesLabel(pulangEnd)} WIB.`);
      }
    } catch {
    }
  }

  private async siswaPklAktifIds(tanggal: string): Promise<string[]> {
    const rows = await this.prisma.penempatanMagang.findMany({
      where: { status: 'AKTIF', tanggalMulai: { lte: new Date(`${tanggal}T00:00:00.000Z`) } },
      select: { siswaId: true },
    });
    return rows.map((r) => r.siswaId);
  }

  private async siswaBelumHadir(tanggal: string): Promise<string[]> {
    const pkl = await this.siswaPklAktifIds(tanggal);
    const siswa = await this.prisma.siswa.findMany({ where: { userId: { not: null }, id: { notIn: pkl } }, select: { id: true, userId: true } });
    const rows = await this.prisma.absensiHarian.findMany({ where: { tanggal }, select: { siswaId: true, status: true } });
    const map = new Map(rows.map((r) => [r.siswaId, r.status]));
    return siswa.filter((s) => { const st = map.get(s.id) ?? null; return st === null || st === 'ALPA'; }).map((s) => s.userId!);
  }

  private async siswaBelumPulang(tanggal: string): Promise<string[]> {
    const rows = await this.prisma.absensiHarian.findMany({
      where: { tanggal, status: 'HADIR', waktuPulang: null, siswa: { userId: { not: null }, id: { notIn: await this.siswaPklAktifIds(tanggal) } } },
      select: { siswa: { select: { userId: true } } },
    });
    return rows.map((r) => r.siswa.userId!).filter(Boolean);
  }

  private async getOverrideForDate(tanggal: string): Promise<JadwalOverrideRow> {
    return this.prisma.jadwalAbsenOverride.findUnique({
      where: { tanggal },
      select: { hadirStartMinutes: true, hadirEndMinutes: true, pulangStartMinutes: true, pulangEndMinutes: true, keterangan: true },
    });
  }

  async getJadwalHariIni() {
    const tanggal = todayStr();
    const { dayOfWeek } = jakartaParts();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const isFriday = dayOfWeek === 5;
    const override = await this.prisma.jadwalAbsenOverride.findUnique({ where: { tanggal } });
    return {
      tanggal,
      isWeekend,
      hadirStartMinutes: override?.hadirStartMinutes ?? defaultHadirStart(),
      hadirEndMinutes: override?.hadirEndMinutes ?? defaultHadirEnd(),
      pulangStartMinutes: override?.pulangStartMinutes ?? defaultPulangStart(isFriday),
      pulangEndMinutes: override?.pulangEndMinutes ?? defaultPulangEnd(isFriday),
      override,
      window: isWeekend ? 'CLOSED' : currentWindow(override),
    };
  }

  async listJadwalOverride() {
    const today = todayStr();
    return this.prisma.jadwalAbsenOverride.findMany({
      where: { tanggal: { gte: addDaysUTC(today, -14), lte: addDaysUTC(today, 60) } },
      orderBy: { tanggal: 'asc' },
      include: { createdBy: { select: { id: true, nama: true } } },
    });
  }

  async upsertJadwalOverride(
    tanggal: string,
    dto: { hadirStartMinutes?: number | null; hadirEndMinutes?: number | null; pulangStartMinutes?: number | null; pulangEndMinutes?: number | null; keterangan?: string | null },
    adminId: string,
  ) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) throw new BadRequestException('Format tanggal tidak valid');

    const checks: [string, number | null | undefined][] = [
      ['Jam mulai datang', dto.hadirStartMinutes],
      ['Jam selesai datang', dto.hadirEndMinutes],
      ['Jam mulai pulang', dto.pulangStartMinutes],
      ['Jam selesai pulang', dto.pulangEndMinutes],
    ];
    for (const [label, v] of checks) {
      if (v != null && (!Number.isInteger(v) || v < 0 || v > 1439)) {
        throw new BadRequestException(`${label} tidak valid`);
      }
    }
    if (dto.hadirStartMinutes != null && dto.hadirEndMinutes != null && dto.hadirStartMinutes >= dto.hadirEndMinutes) {
      throw new BadRequestException('Jam mulai datang harus lebih awal dari jam selesai datang');
    }
    if (dto.pulangStartMinutes != null && dto.pulangEndMinutes != null && dto.pulangStartMinutes >= dto.pulangEndMinutes) {
      throw new BadRequestException('Jam mulai pulang harus lebih awal dari jam selesai pulang');
    }

    const data = {
      hadirStartMinutes: dto.hadirStartMinutes ?? null,
      hadirEndMinutes: dto.hadirEndMinutes ?? null,
      pulangStartMinutes: dto.pulangStartMinutes ?? null,
      pulangEndMinutes: dto.pulangEndMinutes ?? null,
      keterangan: dto.keterangan?.trim() || null,
      createdById: adminId,
    };
    return this.prisma.jadwalAbsenOverride.upsert({
      where: { tanggal },
      create: { tanggal, ...data },
      update: data,
    });
  }

  async deleteJadwalOverride(tanggal: string) {
    const existing = await this.prisma.jadwalAbsenOverride.findUnique({ where: { tanggal } });
    if (!existing) throw new NotFoundException('Override jadwal tidak ditemukan untuk tanggal ini');
    await this.prisma.jadwalAbsenOverride.delete({ where: { tanggal } });
    return { message: 'Override jadwal dihapus, jadwal kembali normal untuk tanggal ini' };
  }
}
