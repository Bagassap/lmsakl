import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { promises as fs } from 'fs';
import { join, normalize } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { jakartaParts, todayJakarta } from '../common/utils/jakarta-date.util';
import { ATURAN_DOKUMENTASI_BAWAAN, statusDokumentasi, type AturanDokumentasi } from './jadwal-pkl.util';
import { muatJadwalSiswa } from './jadwal-pkl.loader';

const LABEL_BEBAS: Record<string, string> = { LIBUR: 'Libur', IZIN: 'Izin', SAKIT: 'Sakit' };

function pad(n: number) {
  return String(n).padStart(2, '0');
}

export function tanggalMingguDari(tanggal: string): string[] {
  const [y, m, d] = tanggal.split('-').map(Number);
  const dasar = new Date(Date.UTC(y, m - 1, d));
  const hari = dasar.getUTCDay();
  dasar.setUTCDate(dasar.getUTCDate() + (hari === 0 ? -6 : 1 - hari));
  return Array.from({ length: 7 }, (_, i) => {
    const t = new Date(dasar);
    t.setUTCDate(dasar.getUTCDate() + i);
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
  });
}

function tanggalValid(t?: string) {
  return !!t && /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(`${t}T00:00:00Z`));
}

export type DataMingguDokumentasi = {
  siswa: { id: string; nama: string; nis: string; kelas: string | null };
  tempatMagang: { namaTempat: string; namaPimpinan: string | null } | null;
  guruPembimbing: { nama: string; nip: string | null } | null;
  tanggalList: string[];
  items: Record<string, { id: string; tanggal: string; waktuKirim: string; foto: string; deskripsi: string } | null>;
  libur: string[];
  keterangan?: Record<string, string>;
};

@Injectable()
export class DokumentasiMagangService {
  constructor(private readonly prisma: PrismaService) {}

  private async aturan(): Promise<AturanDokumentasi> {
    const p = await this.prisma.pengaturanSistem.findUnique({
      where: { id: 'singleton' },
      select: { dokumentasiBebas: true, dokumentasiMulai: true, dokumentasiSelesai: true },
    });
    if (!p || p.dokumentasiMulai === p.dokumentasiSelesai) return { ...ATURAN_DOKUMENTASI_BAWAAN, bebas: !!p?.dokumentasiBebas };
    return { bebas: p.dokumentasiBebas, mulai: p.dokumentasiMulai, selesai: p.dokumentasiSelesai };
  }

  private async penempatanAktifSiswa(userId: string) {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId } });
    if (!siswa) throw new NotFoundException('Profil siswa tidak ditemukan');
    const penempatan = await this.prisma.penempatanMagang.findFirst({ where: { siswaId: siswa.id, status: 'AKTIF' } });
    return { siswa, penempatan };
  }

  private async tutupKarenaAbsen(penempatanId: string, tanggal: string) {
    const a = await this.prisma.absensiMagang.findUnique({
      where: { penempatanId_tanggal: { penempatanId, tanggal } },
      select: { status: true },
    });
    const st = a?.status ?? null;
    if (st === 'HADIR') return null;
    if (st === 'LIBUR') return { label: 'Libur', bebas: true, pesan: 'Hari ini Anda tercatat libur, tidak ada dokumentasi project.' };
    if (st === 'IZIN') return { label: 'Izin', bebas: true, pesan: 'Hari ini Anda tercatat izin, tidak ada dokumentasi project.' };
    if (st === 'SAKIT') return { label: 'Sakit', bebas: true, pesan: 'Hari ini Anda tercatat sakit, tidak ada dokumentasi project.' };
    if (st === 'ALPA') return { label: 'Alpa', bebas: false, pesan: 'Hari ini Anda tercatat alpa, tidak ada dokumentasi project.' };
    return { label: 'Belum absen datang', bebas: false, pesan: 'Anda belum absen datang (Hadir) hari ini. Dokumentasi project hanya bisa dikirim setelah absen datang.' };
  }

  async getSaya(userId: string, tanggal?: string) {
    const { siswa, penempatan } = await this.penempatanAktifSiswa(userId);
    if (!penempatan) return { hasPenempatan: false };
    const muat = await muatJadwalSiswa(this.prisma, penempatan);
    const status = statusDokumentasi(muat.hariIni, muat.kemarin, await this.aturan());
    const tutup = await this.tutupKarenaAbsen(penempatan.id, status.tanggal);
    const libur = !!tutup?.bebas;
    const minggu = await this.getMinggu(siswa.id, tanggalValid(tanggal) ? tanggal! : status.tanggal, userId, 'SISWA');
    const hariIni = await this.prisma.dokumentasiMagang.findUnique({
      where: { penempatanId_tanggal: { penempatanId: penempatan.id, tanggal: status.tanggal } },
    });
    return {
      hasPenempatan: true,
      jendela: { buka: status.buka && !tutup, label: tutup ? tutup.label : status.label, tanggal: status.tanggal, bebas: status.bebas, mulai: status.mulai, selesai: status.selesai, libur, pesan: tutup?.pesan ?? null },
      hariIni,
      minggu,
    };
  }

  async kirim(userId: string, deskripsi: string | undefined, fotoUrl?: string) {
    const { siswa, penempatan } = await this.penempatanAktifSiswa(userId);
    if (!penempatan) throw new BadRequestException('Anda tidak memiliki penempatan PKL yang aktif saat ini');
    const muat = await muatJadwalSiswa(this.prisma, penempatan);
    const status = statusDokumentasi(muat.hariIni, muat.kemarin, await this.aturan());
    const tutup = await this.tutupKarenaAbsen(penempatan.id, status.tanggal);
    if (tutup) throw new BadRequestException(tutup.pesan);
    if (!status.buka) {
      throw new BadRequestException(`Dokumentasi project hanya bisa dikirim pukul ${status.label}`);
    }
    const isi = (deskripsi ?? '').trim();
    if (isi.length < 5) throw new BadRequestException('Deskripsi project wajib diisi (minimal 5 karakter)');
    if (isi.length > 1000) throw new BadRequestException('Deskripsi project maksimal 1000 karakter');

    const kunci = { penempatanId_tanggal: { penempatanId: penempatan.id, tanggal: status.tanggal } };
    const ada = await this.prisma.dokumentasiMagang.findUnique({ where: kunci });
    if (ada) throw new BadRequestException('Dokumentasi hari ini sudah dikirim dan tidak bisa diulang');
    if (!fotoUrl) throw new BadRequestException('Foto dokumentasi project wajib diunggah');

    const { hour, minute } = jakartaParts();
    const waktuKirim = `${pad(hour)}.${pad(minute)}`;
    return this.prisma.dokumentasiMagang.upsert({
      where: kunci,
      update: { deskripsi: isi, waktuKirim, ...(fotoUrl ? { foto: fotoUrl } : {}) },
      create: {
        siswaId: siswa.id,
        penempatanId: penempatan.id,
        tempatMagangId: penempatan.tempatMagangId,
        tanggal: status.tanggal,
        waktuKirim,
        foto: fotoUrl!,
        deskripsi: isi,
      },
    });
  }

  async hapus(id: string, userId: string, role: string) {
    const d = await this.prisma.dokumentasiMagang.findUnique({
      where: { id },
      select: { id: true, foto: true, penempatan: { select: { guruPembimbing: { select: { userId: true } } } } },
    });
    if (!d) throw new NotFoundException('Dokumentasi tidak ditemukan');
    if (role === 'GURU' && d.penempatan?.guruPembimbing?.userId !== userId) {
      throw new ForbiddenException('Anda bukan pembimbing PKL untuk siswa ini');
    }
    await this.prisma.dokumentasiMagang.delete({ where: { id } });
    if (d.foto?.startsWith('/uploads/dokumentasi-magang/')) {
      const akar = join(process.cwd(), 'uploads');
      const p = normalize(join(process.cwd(), d.foto));
      if (p.startsWith(akar)) await fs.unlink(p).catch(() => undefined);
    }
    return { id };
  }

  async resolveSiswaId(userId: string, role: string, siswaId?: string) {
    if (role === 'SISWA') {
      const s = await this.prisma.siswa.findUnique({ where: { userId }, select: { id: true } });
      if (!s) throw new NotFoundException('Profil siswa tidak ditemukan');
      return s.id;
    }
    if (!siswaId) throw new BadRequestException('siswaId wajib diisi');
    return siswaId;
  }

  async getMinggu(siswaId: string, tanggal: string | undefined, userId: string, role: string): Promise<DataMingguDokumentasi> {
    const siswa = await this.prisma.siswa.findUnique({
      where: { id: siswaId },
      include: { user: { select: { nama: true } }, kelas: { select: { nama: true } } },
    });
    if (!siswa) throw new NotFoundException('Siswa tidak ditemukan');
    if (role === 'SISWA' && siswa.userId !== userId) throw new ForbiddenException('Anda hanya bisa melihat dokumentasi milik sendiri');

    const daftar = await this.prisma.penempatanMagang.findMany({
      where: { siswaId, status: { in: ['AKTIF', 'SELESAI'] } },
      include: {
        tempatMagang: { select: { namaTempat: true, namaPimpinan: true } },
        guruPembimbing: { select: { userId: true, nip: true, user: { select: { nama: true } } } },
      },
      orderBy: { updatedAt: 'desc' },
    });
    if (role === 'GURU' && !daftar.some((p) => p.guruPembimbing?.userId === userId)) {
      throw new ForbiddenException('Anda bukan pembimbing PKL untuk siswa ini');
    }
    const penempatan = daftar.find((p) => p.status === 'AKTIF') ?? daftar[0] ?? null;

    const tanggalList = tanggalMingguDari(tanggalValid(tanggal) ? tanggal! : todayJakarta());
    const rows = await this.prisma.dokumentasiMagang.findMany({
      where: { siswaId, tanggal: { in: tanggalList } },
      select: { id: true, tanggal: true, waktuKirim: true, foto: true, deskripsi: true },
    });
    const peta = new Map(rows.map((r) => [r.tanggal, r]));
    const absenLibur = await this.prisma.absensiMagang.findMany({
      where: { siswaId, tanggal: { in: tanggalList }, status: { in: ['LIBUR', 'IZIN', 'SAKIT'] } },
      select: { tanggal: true, status: true },
    });
    return {
      siswa: { id: siswa.id, nama: siswa.user?.nama ?? siswa.nama ?? '-', nis: siswa.nis, kelas: siswa.kelas?.nama ?? null },
      tempatMagang: penempatan ? penempatan.tempatMagang : null,
      guruPembimbing: penempatan?.guruPembimbing ? { nama: penempatan.guruPembimbing.user.nama, nip: penempatan.guruPembimbing.nip } : null,
      tanggalList,
      items: Object.fromEntries(tanggalList.map((t) => [t, peta.get(t) ?? null])),
      libur: absenLibur.map((a) => a.tanggal).filter((t) => !peta.has(t)),
      keterangan: Object.fromEntries(absenLibur.filter((a) => !peta.has(a.tanggal)).map((a) => [a.tanggal, LABEL_BEBAS[a.status ?? ''] ?? 'Libur'])),
    };
  }

  async getRekap(userId: string, role: string, tanggal?: string) {
    const tanggalList = tanggalMingguDari(tanggalValid(tanggal) ? tanggal! : todayJakarta());
    const daftar = await this.prisma.penempatanMagang.findMany({
      where: { status: 'AKTIF', ...(role === 'GURU' ? { guruPembimbing: { userId } } : {}) },
      include: {
        siswa: { select: { id: true, nis: true, nama: true, user: { select: { nama: true, fotoProfil: true } }, kelas: { select: { nama: true } } } },
        tempatMagang: { select: { id: true, namaTempat: true } },
        guruPembimbing: { select: { user: { select: { nama: true } } } },
        dokumentasi: { where: { tanggal: { in: tanggalList } }, select: { tanggal: true, waktuKirim: true }, orderBy: { tanggal: 'desc' } },
        absensi: { where: { tanggal: { in: tanggalList }, status: { in: ['LIBUR', 'IZIN', 'SAKIT'] } }, select: { tanggal: true, status: true } },
      },
    });
    return {
      tanggalList,
      rows: daftar
        .map((p) => ({
          penempatanId: p.id,
          siswa: { id: p.siswa.id, nama: p.siswa.user?.nama ?? p.siswa.nama ?? null, nis: p.siswa.nis, fotoProfil: p.siswa.user?.fotoProfil ?? null, kelas: p.siswa.kelas?.nama ?? null },
          tempatMagang: p.tempatMagang,
          guruPembimbing: { nama: p.guruPembimbing?.user.nama ?? null },
          terisi: p.dokumentasi.map((d) => d.tanggal),
          libur: p.absensi.map((a) => a.tanggal).filter((t) => !p.dokumentasi.some((d) => d.tanggal === t)),
          keterangan: Object.fromEntries(p.absensi.filter((a) => !p.dokumentasi.some((d) => d.tanggal === a.tanggal)).map((a) => [a.tanggal, LABEL_BEBAS[a.status ?? ''] ?? 'Libur'])),
          terakhir: p.dokumentasi[0] ?? null,
        }))
        .sort((a, b) => (a.siswa.nama ?? '').localeCompare(b.siswa.nama ?? '', 'id')),
    };
  }
}
