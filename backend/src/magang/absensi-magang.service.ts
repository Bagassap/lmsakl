import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { NotificationType } from '../../generated/prisma/client';
import { jakartaParts, todayJakarta as todayStr, semuaHariDalamRentang, monthToDateRange, addDaysUTC } from '../common/utils/jakarta-date.util';
import { isValidGpsLokasi } from '../common/utils/gps.util';
import { tglDMY } from '../common/utils/tanggal-dmy.util';
import { HARI_POLA, bacaPola, bacaShiftList, jadwalHari, entriPola, geserHari, jadwalDariShift, labelEntriPola, labelMenit, ringkasJadwal, seninDari, shiftBuka, snapshotShift, statusJendelaPkl } from './jadwal-pkl.util';
import { muatJadwalSiswa } from './jadwal-pkl.loader';
import { aturanAlpaPkl } from './mulai-absen-pkl.util';

type BimbinganPenempatan = { id: string; siswaId: string; tempatMagangId: string };

export type RangeSiswaSummary = { HADIR: number; IZIN: number; SAKIT: number; ALPA: number; LIBUR?: number; totalHariEfektif: number; persentaseKehadiran: number };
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
  tempatMagang: { namaTempat: string } | null;
  tanggalMulai: string;
  tanggalSelesai: string;
  tanggalList: string[];
  siswa: RangeSiswaRow[];
};

@Injectable()
export class AbsensiMagangService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  private async getBimbinganAktif(userId: string): Promise<BimbinganPenempatan[]> {
    const guru = await this.prisma.guru.findUnique({ where: { userId } });
    if (!guru) return [];
    return this.prisma.penempatanMagang.findMany({
      where: { guruPembimbingId: guru.id, status: 'AKTIF' },
      select: { id: true, siswaId: true, tempatMagangId: true },
    });
  }

  private async getRekapTempat(tempatMagangId: string, tanggal: string, onlySiswaIds?: string[]) {
    const tempat = await this.prisma.tempatMagang.findUnique({ where: { id: tempatMagangId } });
    if (!tempat) throw new NotFoundException('Tempat magang tidak ditemukan');

    const penempatanList = await this.prisma.penempatanMagang.findMany({
      where: {
        tempatMagangId,
        status: 'AKTIF',
        ...(onlySiswaIds ? { siswaId: { in: onlySiswaIds } } : {}),
      },
      include: {
        siswa: { include: { user: { select: { id: true, nama: true, fotoProfil: true } } } },
        guruPembimbing: { select: { id: true, user: { select: { id: true, nama: true } } } },
      },
      orderBy: { siswa: { nama: 'asc' } },
    });

    const existing = penempatanList.length
      ? await this.prisma.absensiMagang.findMany({
          where: { penempatanId: { in: penempatanList.map((p) => p.id) }, tanggal },
        })
      : [];
    const docMap = new Map(existing.map((a) => [a.penempatanId, a]));

    const rekap = { HADIR: 0, IZIN: 0, SAKIT: 0, ALPA: 0, LIBUR: 0 };
    let pulangCount = 0;
    const siswa = penempatanList.map((p) => {
      const doc = docMap.get(p.id) ?? null;
      const status = doc?.status ?? null;
      if (status && status in rekap) rekap[status as keyof typeof rekap]++;
      if (doc?.waktuPulang) pulangCount++;
      return {
        penempatanId: p.id,
        siswaId: p.siswaId,
        userId: p.siswa.userId,
        nama: p.siswa.user?.nama ?? p.siswa.nama,
        nis: p.siswa.nis,
        fotoProfil: p.siswa.user?.fotoProfil ?? null,
        guruPembimbing: p.guruPembimbing ? { id: p.guruPembimbing.id, nama: p.guruPembimbing.user?.nama ?? null } : null,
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

    return { tempatMagangId, tempatMagang: tempat, tanggal, rekap, pulangCount, siswa };
  }

  private async getAllRekapAdmin(tanggal: string) {
    const tempatList = await this.prisma.tempatMagang.findMany({ select: { id: true }, orderBy: { namaTempat: 'asc' } });
    return Promise.all(tempatList.map((t) => this.getRekapTempat(t.id, tanggal)));
  }

  async getForActor(userId: string, role: string, tanggal: string, tempatMagangId?: string) {
    if (role === 'GURU') {
      const bimbingan = await this.getBimbinganAktif(userId);
      const byTempat = new Map<string, string[]>();
      for (const b of bimbingan) {
        const list = byTempat.get(b.tempatMagangId) ?? [];
        list.push(b.siswaId);
        byTempat.set(b.tempatMagangId, list);
      }
      if (tempatMagangId) {
        const siswaIds = byTempat.get(tempatMagangId);
        if (!siswaIds) throw new ForbiddenException('Anda bukan pembimbing PKL untuk siswa di tempat ini');
        return [await this.getRekapTempat(tempatMagangId, tanggal, siswaIds)];
      }
      return Promise.all(
        Array.from(byTempat.entries()).map(([tId, siswaIds]) => this.getRekapTempat(tId, tanggal, siswaIds)),
      );
    }

    if (tempatMagangId) return [await this.getRekapTempat(tempatMagangId, tanggal)];
    return this.getAllRekapAdmin(tanggal);
  }

  async getStatusSaya(userId: string, tanggal?: string) {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId } });
    if (!siswa) return { hasPenempatan: false, sudahAbsen: false, sudahPulang: false, status: null };

    const penempatan = await this.prisma.penempatanMagang.findFirst({
      where: { siswaId: siswa.id, status: 'AKTIF' },
      include: { tempatMagang: true },
    });
    if (!penempatan) return { hasPenempatan: false, sudahAbsen: false, sudahPulang: false, status: null };

    const muat = await muatJadwalSiswa(this.prisma, penempatan);
    const jendela = statusJendelaPkl(muat.hariIni, muat.kemarin);
    const hariIniStr = todayStr();
    let tgl = tanggal || hariIniStr;
    if (tgl === hariIniStr && jendela.tanggalAktif !== tgl) {
      const shiftKemarin = await this.prisma.absensiMagang.findUnique({
        where: { penempatanId_tanggal: { penempatanId: penempatan.id, tanggal: jendela.tanggalAktif } },
      });
      if (shiftKemarin?.waktuAbsen && !shiftKemarin.waktuPulang) tgl = jendela.tanggalAktif;
    }
    const record = await this.prisma.absensiMagang.findUnique({
      where: { penempatanId_tanggal: { penempatanId: penempatan.id, tanggal: tgl } },
    });
    const jadwalTampil = tgl === hariIniStr ? muat.hariIni : muat.kemarin;
    const pilihanShift = penempatan.bolehPilihShift && tgl === hariIniStr && !record?.status
      ? muat.shiftList.map((sh) => ({
          id: sh.id,
          nama: sh.nama,
          labelHadir: `${labelMenit(sh.hadirMulai)}–${labelMenit(sh.hadirSelesai)}`,
          labelPulang: `${labelMenit(sh.pulangMulai)}–${labelMenit(sh.pulangSelesai)}${sh.pulangMulai < sh.hadirMulai ? ' (besok)' : ''}`,
          hadirMulai: sh.hadirMulai,
          hadirSelesai: sh.hadirSelesai,
          buka: shiftBuka(sh, jendela.sekarang),
        }))
      : [];
    const pola = penempatan.jadwalMode === 'POLA' ? bacaPola(penempatan.polaShift) : null;
    const senin = seninDari(hariIniStr);
    const polaMinggu = pola
      ? HARI_POLA.map((hari, i) => {
          const t = geserHari(senin, i);
          return { tanggal: t, hari, label: labelEntriPola(entriPola(pola, t).entri, muat.shiftList), hariIni: t === hariIniStr };
        })
      : null;
    return {
      hasPenempatan: true,
      tempatMagang: penempatan.tempatMagang,
      jadwal: {
        ...ringkasJadwal(jadwalTampil),
        hadirBuka: jendela.hadirBuka,
        pulangBuka: jendela.pulangBuka,
        bolehPilihShift: penempatan.bolehPilihShift,
        pilihanShift,
        polaMinggu,
      },
      sudahAbsen: !!record?.waktuAbsen,
      sudahPulang: !!record?.waktuPulang,
      libur: record?.status === 'LIBUR',
      status: record?.status ?? null,
      tanggal: tgl,
      record,
    };
  }

  async susulanSaya(userId: string) {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId }, select: { id: true } });
    if (!siswa) return [];
    const izin = await this.prisma.absenSusulanPkl.findMany({ where: { siswaId: siswa.id, dipakaiAt: null }, orderBy: { tanggal: 'asc' } });
    if (!izin.length) return [];
    const penempatan = await this.prisma.penempatanMagang.findFirst({ where: { siswaId: siswa.id, status: 'AKTIF' }, select: { id: true } });
    if (!penempatan) return [];
    const ada = await this.prisma.absensiMagang.findMany({
      where: { penempatanId: penempatan.id, tanggal: { in: izin.map((i) => i.tanggal) } },
      select: { tanggal: true, status: true },
    });
    const terisi = new Set(ada.filter((a) => a.status).map((a) => a.tanggal));
    return izin.filter((i) => !terisi.has(i.tanggal)).map((i) => ({ id: i.id, tanggal: i.tanggal }));
  }

  async absenSusulan(
    userId: string,
    susulanId: string,
    tipe: 'HADIR' | 'IZIN' | 'SAKIT',
    extras: { lokasi?: string; ttd?: string; fotoUrl?: string; catatan?: string },
  ) {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId }, select: { id: true } });
    if (!siswa) throw new NotFoundException('Profil siswa tidak ditemukan');
    const izin = await this.prisma.absenSusulanPkl.findUnique({ where: { id: susulanId } });
    if (!izin || izin.siswaId !== siswa.id) throw new NotFoundException('Izin absen susulan tidak ditemukan');
    if (izin.dipakaiAt) throw new BadRequestException('Absen susulan untuk tanggal ini sudah dikirim');
    if (izin.tanggal >= todayStr()) throw new BadRequestException('Absen susulan hanya untuk hari yang sudah lewat');
    const penempatan = await this.prisma.penempatanMagang.findFirst({ where: { siswaId: siswa.id, status: 'AKTIF' } });
    if (!penempatan) throw new BadRequestException('Anda tidak memiliki penempatan PKL yang aktif saat ini');
    const kunci = { penempatanId_tanggal: { penempatanId: penempatan.id, tanggal: izin.tanggal } };
    const existing = await this.prisma.absensiMagang.findUnique({ where: kunci });
    if (existing?.status) throw new BadRequestException('Absensi tanggal ini sudah terisi');
    const label = tipe === 'HADIR' ? 'absen hadir' : 'Izin/Sakit';
    if (!extras.fotoUrl) throw new BadRequestException(`Foto wajib diisi untuk ${label}`);
    if (!isValidGpsLokasi(extras.lokasi)) throw new BadRequestException(`Lokasi (GPS) wajib diisi dan harus berupa koordinat valid untuk ${label}`);
    if (!extras.ttd) throw new BadRequestException(`Tanda tangan wajib diisi untuk ${label}`);
    if (!extras.catatan?.trim()) throw new BadRequestException(`Keterangan wajib diisi untuk ${label}`);
    const jam = jakartaParts();
    const data = {
      status: tipe,
      lokasi: extras.lokasi,
      waktuAbsen: `${String(jam.hour).padStart(2, '0')}.${String(jam.minute).padStart(2, '0')}`,
      ttd: extras.ttd,
      foto: extras.fotoUrl,
      catatan: `[Absen susulan, diisi ${tglDMY(new Date(), { jam: true, wib: true })}] ${extras.catatan.trim()}`,
    };
    const [hasil] = await this.prisma.$transaction([
      this.prisma.absensiMagang.upsert({
        where: kunci,
        update: data,
        create: { siswaId: siswa.id, penempatanId: penempatan.id, tempatMagangId: penempatan.tempatMagangId, tanggal: izin.tanggal, ...data },
      }),
      this.prisma.absenSusulanPkl.update({ where: { id: izin.id }, data: { dipakaiAt: new Date() } }),
    ]);
    return hasil;
  }

  async absenSendiri(
    userId: string,
    tipe: 'HADIR' | 'PULANG' | 'IZIN' | 'SAKIT' | 'LIBUR',
    extras: { lokasi?: string; waktuAbsen?: string; ttd?: string; fotoUrl?: string; catatan?: string; shiftId?: string } = {},
  ) {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId } });
    if (!siswa) throw new NotFoundException('Profil siswa tidak ditemukan');

    const penempatan = await this.prisma.penempatanMagang.findFirst({
      where: { siswaId: siswa.id, status: 'AKTIF' },
    });
    if (!penempatan) throw new BadRequestException('Anda tidak memiliki penempatan PKL yang aktif saat ini');

    const muat = await muatJadwalSiswa(this.prisma, penempatan);
    let hariIni = muat.hariIni;
    let shiftDipilihId: string | undefined;
    if (tipe !== 'PULANG' && extras.shiftId) {
      if (!penempatan.bolehPilihShift) throw new BadRequestException('Anda tidak diizinkan memilih shift sendiri. Hubungi guru pembimbing.');
      const dipilih = muat.shiftList.find((x) => x.id === extras.shiftId);
      if (!dipilih) throw new BadRequestException('Shift yang dipilih tidak ditemukan. Muat ulang halaman lalu coba lagi.');
      hariIni = jadwalDariShift(dipilih, 'PILIHAN', hariIni.catatan);
      shiftDipilihId = dipilih.id;
    }
    const jendela = statusJendelaPkl(hariIni, muat.kemarin);
    const tanggal = tipe === 'PULANG' ? jendela.tanggalAktif : todayStr();
    const existing = await this.prisma.absensiMagang.findUnique({
      where: { penempatanId_tanggal: { penempatanId: penempatan.id, tanggal } },
    });

    if (tipe === 'PULANG' && existing?.status !== 'HADIR') {
      const st = existing?.status;
      throw new BadRequestException(st === 'LIBUR' || st === 'IZIN' || st === 'SAKIT' || st === 'ALPA'
        ? `Hari ini Anda tercatat ${st === 'LIBUR' ? 'libur' : st === 'IZIN' ? 'izin' : st === 'SAKIT' ? 'sakit' : 'alpa'}, tidak ada absen pulang.`
        : 'Anda belum absen datang (Hadir) hari ini. Absen pulang hanya bisa setelah absen datang.');
    }
    if (tipe === 'PULANG' && !jendela.pulangBuka) {
      const j = ringkasJadwal(jendela.jadwalPulang);
      throw new BadRequestException(jendela.jadwalPulang.libur
        ? 'Hari ini jadwal Anda libur, tidak ada absen pulang.'
        : `Absen pulang hanya bisa pukul ${j.labelPulang}. Hubungi guru pembimbing jika jadwal shift Anda berbeda.`);
    }
    if (tipe === 'HADIR' && !jendela.hadirBuka) {
      const j = ringkasJadwal(hariIni);
      throw new BadRequestException(hariIni.libur
        ? `Hari ini jadwal Anda libur.${penempatan.bolehPilihShift && muat.shiftList.length ? ' Jika tetap masuk, pilih shift yang Anda jalani.' : ' Hubungi guru pembimbing jika Anda tetap masuk.'}`
        : `Absen hadir${hariIni.namaShift ? ` ${hariIni.namaShift}` : ''} hanya bisa pukul ${j.labelHadir}. Hubungi guru pembimbing jika jadwal shift Anda berbeda.`);
    }
    const shiftSnapshot = snapshotShift(hariIni, shiftDipilihId);
    const jam = jakartaParts();
    const waktuServer = `${String(jam.hour).padStart(2, '0')}.${String(jam.minute).padStart(2, '0')}`;

    if (tipe === 'PULANG') {
      if (existing?.waktuPulang) throw new BadRequestException('Anda sudah absen pulang dan tidak bisa mengulang');
      if (!extras.fotoUrl) throw new BadRequestException('Foto wajib diisi untuk absen pulang');
      if (!isValidGpsLokasi(extras.lokasi)) throw new BadRequestException('Lokasi (GPS) wajib diisi dan harus berupa koordinat valid untuk absen pulang');
      if (!extras.ttd) throw new BadRequestException('Tanda tangan wajib diisi untuk absen pulang');
      if (!extras.catatan?.trim()) throw new BadRequestException('Keterangan wajib diisi untuk absen pulang');

      const pulangData = {
        lokasiPulang: extras.lokasi,
        waktuPulang: waktuServer,
        ttdPulang: extras.ttd,
        fotoPulang: extras.fotoUrl,
        catatanPulang: extras.catatan,
      };
      return this.prisma.absensiMagang.upsert({
        where: { penempatanId_tanggal: { penempatanId: penempatan.id, tanggal } },
        update: pulangData,
        create: { siswaId: siswa.id, penempatanId: penempatan.id, tempatMagangId: penempatan.tempatMagangId, tanggal, ...pulangData },
      });
    }

    if (existing?.status) {
      throw new BadRequestException('Anda sudah mengisi absensi hari ini dan tidak bisa mengulang');
    }
    if (tipe === 'HADIR') {
      if (!extras.fotoUrl) throw new BadRequestException('Foto wajib diisi untuk absen hadir');
      if (!isValidGpsLokasi(extras.lokasi)) throw new BadRequestException('Lokasi (GPS) wajib diisi dan harus berupa koordinat valid untuk absen hadir');
      if (!extras.ttd) throw new BadRequestException('Tanda tangan wajib diisi untuk absen hadir');
      if (!extras.catatan?.trim()) throw new BadRequestException('Keterangan wajib diisi untuk absen hadir');
    }
    if (tipe === 'LIBUR') {
      if (!extras.fotoUrl) throw new BadRequestException('Foto wajib diisi untuk Libur');
      if (!extras.catatan?.trim()) throw new BadRequestException('Keterangan wajib diisi untuk Libur');
      if (!extras.ttd) throw new BadRequestException('Tanda tangan wajib diisi untuk Libur');
    }
    if (tipe === 'IZIN' || tipe === 'SAKIT') {
      if (!extras.catatan?.trim()) throw new BadRequestException('Keterangan wajib diisi untuk Izin/Sakit');
      if (!extras.fotoUrl) throw new BadRequestException('Foto surat izin/sakit wajib diisi');
      if (!isValidGpsLokasi(extras.lokasi)) throw new BadRequestException('Lokasi (GPS) wajib diisi dan harus berupa koordinat valid untuk Izin/Sakit');
      if (!extras.ttd) throw new BadRequestException('Tanda tangan wajib diisi untuk Izin/Sakit');
    }

    const data = {
      status: tipe,
      ...(shiftSnapshot && tipe !== 'LIBUR' ? { shift: shiftSnapshot } : {}),
      lokasi: tipe === 'LIBUR' && !isValidGpsLokasi(extras.lokasi) ? null : extras.lokasi,
      waktuAbsen: waktuServer,
      ttd: extras.ttd,
      foto: extras.fotoUrl,
      catatan: extras.catatan,
    };

    return this.prisma.absensiMagang.upsert({
      where: { penempatanId_tanggal: { penempatanId: penempatan.id, tanggal } },
      update: data,
      create: { siswaId: siswa.id, penempatanId: penempatan.id, tempatMagangId: penempatan.tempatMagangId, tanggal, ...data },
    });
  }

  async upsertAbsensi(
    tempatMagangId: string,
    tanggal: string,
    absensi: { siswaId: string; status: string }[],
    actorUserId: string,
    actorRole: string,
  ) {
    const penempatanList = await this.prisma.penempatanMagang.findMany({
      where: { tempatMagangId, status: 'AKTIF' },
      select: { id: true, siswaId: true, guruPembimbingId: true },
    });
    const penempatanBySiswa = new Map(penempatanList.map((p) => [p.siswaId, p]));

    const invalid = absensi.find((a) => !penempatanBySiswa.has(a.siswaId));
    if (invalid) {
      throw new ForbiddenException('Terdapat siswa yang bukan bagian dari penempatan aktif di tempat ini');
    }

    if (actorRole === 'GURU') {
      const guru = await this.prisma.guru.findUnique({ where: { userId: actorUserId } });
      const bukanBimbingan = absensi.find((a) => penempatanBySiswa.get(a.siswaId)!.guruPembimbingId !== guru?.id);
      if (bukanBimbingan) {
        throw new ForbiddenException('Anda hanya bisa mengisi absensi siswa yang Anda bimbing');
      }
    }

    const ops = absensi.map((item) => {
      const penempatan = penempatanBySiswa.get(item.siswaId)!;
      return this.prisma.absensiMagang.upsert({
        where: { penempatanId_tanggal: { penempatanId: penempatan.id, tanggal } },
        update: { status: item.status },
        create: { siswaId: item.siswaId, penempatanId: penempatan.id, tempatMagangId, tanggal, status: item.status },
      });
    });
    const result = await this.prisma.$transaction(ops);

    const tempat = await this.prisma.tempatMagang.findUnique({ where: { id: tempatMagangId }, select: { namaTempat: true } });
    const siswaUsers = await this.prisma.siswa.findMany({
      where: { id: { in: absensi.map((a) => a.siswaId) }, userId: { not: null } },
      select: { userId: true },
    });
    await this.notificationService.createMany(
      siswaUsers.map((s) => s.userId!),
      {
        title:   'Absensi PKL diperbarui',
        message: `Absensi PKL di ${tempat?.namaTempat ?? ''} tanggal ${tanggal} telah diisi`,
        type:    NotificationType.ABSENSI,
        link:    '/magang/absensi',
      },
    );

    return result;
  }

  private async assertTempatAccessible(tempatMagangId: string, userId: string, role: string): Promise<string[] | undefined> {
    if (role !== 'GURU') return undefined;
    const bimbingan = await this.getBimbinganAktif(userId);
    const siswaIds = bimbingan.filter((b) => b.tempatMagangId === tempatMagangId).map((b) => b.siswaId);
    if (siswaIds.length === 0) throw new ForbiddenException('Anda bukan pembimbing PKL untuk siswa di tempat ini');
    return siswaIds;
  }

  async getRekapTempatForExport(tempatMagangId: string, tanggal: string, userId: string, role: string) {
    const onlySiswaIds = await this.assertTempatAccessible(tempatMagangId, userId, role);
    return this.getRekapTempat(tempatMagangId, tanggal, onlySiswaIds);
  }

  async kirimPengingatBelumAbsen(
    tempatMagangId: string | undefined,
    tanggal: string,
    actorUserId: string,
    actorRole: string,
  ) {
    const isAdmin = actorRole === 'ADMIN';
    let message: string;
    let penempatanList: { id: string; siswa: { userId: string | null } }[];

    if (isAdmin) {
      penempatanList = await this.prisma.penempatanMagang.findMany({
        where: { status: 'AKTIF' },
        select: { id: true, siswa: { select: { userId: true } } },
      });
      message = 'Kamu belum tercatat absen magang hari ini. Segera lakukan presensi.';
    } else {
      if (!tempatMagangId) throw new BadRequestException('tempatMagangId wajib diisi');
      const onlySiswaIds = await this.assertTempatAccessible(tempatMagangId, actorUserId, actorRole);

      const tempat = await this.prisma.tempatMagang.findUnique({
        where: { id: tempatMagangId },
        select: { namaTempat: true },
      });
      if (!tempat) throw new NotFoundException('Tempat magang tidak ditemukan');

      penempatanList = await this.prisma.penempatanMagang.findMany({
        where: {
          tempatMagangId,
          status: 'AKTIF',
          ...(onlySiswaIds ? { siswaId: { in: onlySiswaIds } } : {}),
        },
        select: { id: true, siswa: { select: { userId: true } } },
      });
      message = `Kamu belum tercatat absen magang hari ini di ${tempat.namaTempat}. Segera lakukan presensi.`;
    }

    const existing = penempatanList.length
      ? await this.prisma.absensiMagang.findMany({
          where: { penempatanId: { in: penempatanList.map((p) => p.id) }, tanggal },
          select: { penempatanId: true, status: true },
        })
      : [];
    const statusMap = new Map(existing.map((a) => [a.penempatanId, a.status]));
    const belumAbsenUserIds = penempatanList
      .filter((p) => {
        const status = statusMap.get(p.id) ?? null;
        return status === null || status === 'ALPA';
      })
      .map((p) => p.siswa.userId)
      .filter((id): id is string => !!id);

    if (belumAbsenUserIds.length === 0) return { count: 0 };

    await this.notificationService.createMany(belumAbsenUserIds, {
      title: 'Pengingat Absen Magang',
      message,
      type: NotificationType.ABSENSI,
      link: '/magang/absensi',
    });

    return { count: belumAbsenUserIds.length };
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

  private async penentuLibur(
    daftar: Array<{ siswaId: string; tempatMagangId: string; jadwalMode: string; hadirMulai: number | null; hadirSelesai: number | null; pulangMulai: number | null; pulangSelesai: number | null; catatanJadwal: string | null; polaShift: unknown }>,
    records: Array<{ siswaId: string; tanggal: string; shift: unknown }>,
  ) {
    const idTempat = [...new Set(daftar.map((p) => p.tempatMagangId))];
    const tempat = idTempat.length
      ? await this.prisma.tempatMagang.findMany({ where: { id: { in: idTempat } }, select: { id: true, shiftPkl: true } })
      : [];
    const shiftPer = new Map(tempat.map((t) => [t.id, bacaShiftList(t.shiftPkl)]));
    const snap = new Map(records.map((r) => [`${r.siswaId}|${r.tanggal}`, r.shift]));
    return (p: (typeof daftar)[number]) => (tgl: string) =>
      jadwalHari(p, shiftPer.get(p.tempatMagangId) ?? [], tgl, snap.get(`${p.siswaId}|${tgl}`)).libur;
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
    libur: (tanggal: string) => boolean = () => false,
    bolehAlpa: (tanggal: string) => boolean = () => true,
  ): RangeSiswaRow {
    const byTanggal: RangeSiswaRow['byTanggal'] = {};
    const tally = { HADIR: 0, IZIN: 0, SAKIT: 0, ALPA: 0 };
    let hariEfektif = 0;
    let jumlahLibur = 0;
    for (const tgl of tanggalList) {
      const rec = recMap.get(`${siswaId}|${tgl}`);
      const liburHari = rec?.status === 'LIBUR' || (!rec?.status && libur(tgl));
      const status = liburHari ? 'LIBUR' : rec?.status ?? null;
      byTanggal[tgl] = {
        status, waktuAbsen: rec?.waktuAbsen ?? null, waktuPulang: rec?.waktuPulang ?? null,
        foto: rec?.foto ?? null, ttd: rec?.ttd ?? null, lokasi: rec?.lokasi ?? null,
        fotoPulang: rec?.fotoPulang ?? null, ttdPulang: rec?.ttdPulang ?? null, lokasiPulang: rec?.lokasiPulang ?? null,
      };
      if (liburHari) { jumlahLibur++; continue; }
      if (!status && !bolehAlpa(tgl)) continue;
      hariEfektif++;
      const tallyKey = (status ?? 'ALPA') as keyof typeof tally;
      if (tallyKey in tally) tally[tallyKey]++;
    }
    const totalHariEfektif = hariEfektif;
    const persentaseKehadiran = totalHariEfektif > 0 ? Math.round((tally.HADIR / totalHariEfektif) * 1000) / 10 : 0;
    return { siswaId, nama, nis, byTanggal, summary: { ...tally, LIBUR: jumlahLibur, totalHariEfektif, persentaseKehadiran } };
  }

  async getRekapTempatRangeForExport(
    tempatMagangId: string,
    mode: 'mingguan' | 'bulanan',
    userId: string,
    role: string,
    opts: { tanggalMulai?: string; tanggalSelesai?: string; bulan?: string; tahun?: string },
  ): Promise<RekapRangeData> {
    const onlySiswaIds = await this.assertTempatAccessible(tempatMagangId, userId, role);
    const tempat = await this.prisma.tempatMagang.findUnique({ where: { id: tempatMagangId } });
    if (!tempat) throw new NotFoundException('Tempat magang tidak ditemukan');

    const { start, end } = this.resolveRange(mode, opts.tanggalMulai, opts.tanggalSelesai, opts.bulan, opts.tahun);
    const tanggalList = semuaHariDalamRentang(start, end);

    const penempatanList = await this.prisma.penempatanMagang.findMany({
      where: { tempatMagangId, status: 'AKTIF', ...(onlySiswaIds ? { siswaId: { in: onlySiswaIds } } : {}) },
      include: { siswa: { include: { user: { select: { nama: true } } } } },
      orderBy: { siswa: { nama: 'asc' } },
    });
    const records = tanggalList.length && penempatanList.length
      ? await this.prisma.absensiMagang.findMany({ where: { penempatanId: { in: penempatanList.map((p) => p.id) }, tanggal: { in: tanggalList } } })
      : [];
    const recMap = new Map(records.map((r) => [`${r.siswaId}|${r.tanggal}`, r]));
    const libur = await this.penentuLibur(penempatanList, records);
    const bolehAlpa = await aturanAlpaPkl(this.prisma, penempatanList);

    const siswa = penempatanList.map((p) =>
      this.buildRangeSiswaRow(p.siswaId, p.siswa.user?.nama ?? p.siswa.nama, p.siswa.nis, tanggalList, recMap, libur(p), bolehAlpa(p)),
    );

    return { tempatMagang: { namaTempat: tempat.namaTempat }, tanggalMulai: start, tanggalSelesai: end, tanggalList, siswa };
  }

  private async assertSiswaAccessible(siswaId: string, userId: string, role: string) {
    const siswa = await this.prisma.siswa.findUnique({
      where: { id: siswaId },
      include: { user: { select: { nama: true } } },
    });
    if (!siswa) throw new NotFoundException('Siswa tidak ditemukan');
    if (role === 'GURU') {
      const bimbingan = await this.getBimbinganAktif(userId);
      if (!bimbingan.some((b) => b.siswaId === siswaId)) {
        throw new ForbiddenException('Anda bukan pembimbing PKL untuk siswa ini');
      }
    }
    if (role === 'SISWA' && siswa.userId !== userId) {
      throw new ForbiddenException('Anda hanya bisa mengakses data absensi milik sendiri');
    }
    return siswa;
  }

  async getLaporanSeringTidakHadir(userId: string, role: string, periode: 'mingguan' | 'bulanan', tempatMagangId?: string) {
    const end = todayStr();
    const start = addDaysUTC(end, periode === 'bulanan' ? -29 : -6);
    const tanggalList = semuaHariDalamRentang(start, end);

    let onlySiswaIds: string[] | undefined;
    if (role === 'GURU') {
      const bimbingan = await this.getBimbinganAktif(userId);
      onlySiswaIds = bimbingan.filter((b) => !tempatMagangId || b.tempatMagangId === tempatMagangId).map((b) => b.siswaId);
      if (onlySiswaIds.length === 0) return { periode, tanggalMulai: start, tanggalSelesai: end, tanggalList, siswa: [] };
    }

    const penempatanList = await this.prisma.penempatanMagang.findMany({
      where: {
        status: 'AKTIF',
        ...(tempatMagangId ? { tempatMagangId } : {}),
        ...(onlySiswaIds ? { siswaId: { in: onlySiswaIds } } : {}),
      },
      include: { siswa: { include: { user: { select: { nama: true, fotoProfil: true } }, kelas: { select: { nama: true } } } } },
    });
    if (penempatanList.length === 0 || tanggalList.length === 0) {
      return { periode, tanggalMulai: start, tanggalSelesai: end, tanggalList, siswa: [] };
    }

    const records = await this.prisma.absensiMagang.findMany({
      where: { penempatanId: { in: penempatanList.map((p) => p.id) }, tanggal: { in: tanggalList } },
    });
    const recMap = new Map(records.map((r) => [`${r.siswaId}|${r.tanggal}`, r]));
    const libur = await this.penentuLibur(penempatanList, records);
    const bolehAlpa = await aturanAlpaPkl(this.prisma, penempatanList);

    const siswa = penempatanList
      .map((p) => {
        const mulai = p.tanggalMulai.toISOString().slice(0, 10);
        const hari = tanggalList.filter((t) => t >= mulai);
        const row = this.buildRangeSiswaRow(p.siswaId, p.siswa.user?.nama ?? p.siswa.nama, p.siswa.nis, hari, recMap, libur(p), bolehAlpa(p));
        return {
          siswaId: row.siswaId,
          nama: row.nama,
          nis: row.nis,
          fotoProfil: p.siswa.user?.fotoProfil ?? null,
          kelasId: p.siswa.kelasId,
          kelasNama: p.siswa.kelas?.nama ?? '-',
          summary: row.summary,
        };
      })
      .filter((r) => r.summary.ALPA > 0)
      .sort((a, b) => b.summary.ALPA - a.summary.ALPA || a.summary.persentaseKehadiran - b.summary.persentaseKehadiran);

    return { periode, tanggalMulai: start, tanggalSelesai: end, tanggalList, siswa };
  }

  async getRiwayatSaya(userId: string, tipe: 'HADIR' | 'PULANG') {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId }, select: { id: true } });
    if (!siswa) return [];
    return this.prisma.absensiMagang.findMany({
      where: {
        siswaId: siswa.id,
        ...(tipe === 'HADIR' ? { waktuAbsen: { not: null } } : { waktuPulang: { not: null } }),
      },
      orderBy: { tanggal: 'desc' },
      take: 30,
      select: {
        tanggal: true, status: true,
        waktuAbsen: true, lokasi: true, foto: true, ttd: true, catatan: true,
        waktuPulang: true, lokasiPulang: true, fotoPulang: true, ttdPulang: true, catatanPulang: true,
      },
    });
  }

  async resolveOwnSiswaId(userId: string): Promise<string> {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId }, select: { id: true } });
    if (!siswa) throw new NotFoundException('Profil siswa tidak ditemukan');
    return siswa.id;
  }

  async getSiswaAbsensiForExport(siswaId: string, tanggal: string, userId: string, role: string) {
    const siswa = await this.assertSiswaAccessible(siswaId, userId, role);
    const penempatan = await this.prisma.penempatanMagang.findFirst({
      where: { siswaId, status: 'AKTIF' },
      include: { tempatMagang: true },
    });
    const doc = penempatan
      ? await this.prisma.absensiMagang.findUnique({ where: { penempatanId_tanggal: { penempatanId: penempatan.id, tanggal } } })
      : null;
    return {
      tempatMagang: penempatan ? { namaTempat: penempatan.tempatMagang.namaTempat } : null,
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

  async getSiswaAbsensiRangeForExport(
    siswaId: string,
    mode: 'mingguan' | 'bulanan',
    userId: string,
    role: string,
    opts: { tanggalMulai?: string; tanggalSelesai?: string; bulan?: string; tahun?: string },
  ): Promise<RekapRangeData> {
    const siswa = await this.assertSiswaAccessible(siswaId, userId, role);
    const { start, end } = this.resolveRange(mode, opts.tanggalMulai, opts.tanggalSelesai, opts.bulan, opts.tahun);
    const tanggalList = semuaHariDalamRentang(start, end);

    const penempatan = await this.prisma.penempatanMagang.findFirst({
      where: { siswaId, status: 'AKTIF' },
      include: { tempatMagang: true },
    });
    const records = tanggalList.length && penempatan
      ? await this.prisma.absensiMagang.findMany({ where: { penempatanId: penempatan.id, tanggal: { in: tanggalList } } })
      : [];
    const recMap = new Map(records.map((r) => [`${r.siswaId}|${r.tanggal}`, r]));
    const libur = penempatan ? (await this.penentuLibur([penempatan], records))(penempatan) : undefined;
    const bolehAlpa = penempatan ? (await aturanAlpaPkl(this.prisma, [penempatan]))(penempatan) : () => false;
    const row = this.buildRangeSiswaRow(siswa.id, siswa.user?.nama ?? siswa.nama, siswa.nis, tanggalList, recMap, libur, bolehAlpa);

    return {
      tempatMagang: penempatan ? { namaTempat: penempatan.tempatMagang.namaTempat } : null,
      tanggalMulai: start,
      tanggalSelesai: end,
      tanggalList,
      siswa: [row],
    };
  }
}
