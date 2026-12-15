import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { Prisma } from '../../generated/prisma/client';

@Injectable()
export class LaporDiriMagangService {
  constructor(private readonly prisma: PrismaService) {}

  async getForActor(userId: string, role: string, tempatMagangId?: string) {
    const where: Prisma.PenempatanMagangWhereInput = { status: 'AKTIF' };

    if (role === 'GURU') {
      const guru = await this.prisma.guru.findUnique({ where: { userId } });
      if (!guru) return { summary: { total: 0, sudahLapor: 0, belumLapor: 0 }, rows: [] };
      where.guruPembimbingId = guru.id;
    }
    if (tempatMagangId) where.tempatMagangId = tempatMagangId;

    const penempatanList = await this.prisma.penempatanMagang.findMany({
      where,
      include: {
        siswa: { include: { user: { select: { nama: true, fotoProfil: true } } } },
        tempatMagang: { select: { id: true, namaTempat: true } },
        guruPembimbing: { select: { id: true, user: { select: { nama: true } } } },
      },
      orderBy: { siswa: { nama: 'asc' } },
    });

    const laporList = penempatanList.length
      ? await this.prisma.laporDiriMagang.findMany({
          where: { penempatanId: { in: penempatanList.map((x) => x.id) } },
          orderBy: { createdAt: 'desc' },
        })
      : [];
    const laporMap = new Map<string, (typeof laporList)[number]>();
    const jumlahMap = new Map<string, number>();
    for (const l of laporList) {
      if (!laporMap.has(l.penempatanId)) laporMap.set(l.penempatanId, l);
      jumlahMap.set(l.penempatanId, (jumlahMap.get(l.penempatanId) ?? 0) + 1);
    }

    const rows = penempatanList.map((pn) => {
      const lapor = laporMap.get(pn.id) ?? null;
      return {
        penempatanId: pn.id,
        siswa: {
          id: pn.siswa.id,
          nama: pn.siswa.user?.nama ?? pn.siswa.nama,
          nis: pn.siswa.nis,
          fotoProfil: pn.siswa.user?.fotoProfil ?? null,
        },
        tempatMagang: pn.tempatMagang,
        guruPembimbing: pn.guruPembimbing ? { id: pn.guruPembimbing.id, nama: pn.guruPembimbing.user?.nama ?? null } : null,
        sudahLapor: !!lapor,
        jumlah: jumlahMap.get(pn.id) ?? 0,
        laporDiri: lapor
          ? { id: lapor.id, fileUrl: lapor.fileUrl, fileName: lapor.fileName, catatan: lapor.catatan, createdAt: lapor.createdAt }
          : null,
      };
    });

    const summary = {
      total: rows.length,
      sudahLapor: rows.filter((r) => r.sudahLapor).length,
      belumLapor: rows.filter((r) => !r.sudahLapor).length,
    };

    return { summary, rows };
  }

  async getStatusSaya(userId: string) {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId } });
    if (!siswa) return { hasPenempatan: false as const };

    const penempatan = await this.prisma.penempatanMagang.findFirst({
      where: { siswaId: siswa.id, status: 'AKTIF' },
      include: { tempatMagang: true },
    });
    if (!penempatan) return { hasPenempatan: false as const };

    const history = await this.prisma.laporDiriMagang.findMany({ where: { penempatanId: penempatan.id }, orderBy: { createdAt: 'desc' } });

    return {
      hasPenempatan: true as const,
      tempatMagang: penempatan.tempatMagang,
      sudahLapor: history.length > 0,
      current: history[0] ?? null,
      history,
    };
  }

  async submit(userId: string, catatan: string | undefined, fileUrl: string, fileName: string) {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId } });
    if (!siswa) throw new NotFoundException('Profil siswa tidak ditemukan');

    const penempatan = await this.prisma.penempatanMagang.findFirst({
      where: { siswaId: siswa.id, status: 'AKTIF' },
    });
    if (!penempatan) throw new BadRequestException('Anda tidak memiliki penempatan PKL yang aktif saat ini');

    return this.prisma.laporDiriMagang.create({
      data: {
        siswaId: siswa.id,
        penempatanId: penempatan.id,
        tempatMagangId: penempatan.tempatMagangId,
        periode: new Date().toISOString(),
        fileUrl,
        fileName,
        catatan,
      },
    });
  }
}
