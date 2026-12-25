import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { MODUL_LABEL } from './label-aksi';

export type CatatLog = {
  userId: string | null; nama: string; role: string; loginId: string | null; diwakiliOleh: string | null;
  aksi: string; modul: string; metode: string; path: string; status: number; ip: string | null; perangkat: string | null;
};

const POLA = /^\d{4}-\d{2}-\d{2}$/;
const SIMPAN_HARI = 180;

@Injectable()
export class LogAktivitasService {
  private readonly logger = new Logger(LogAktivitasService.name);

  constructor(private readonly prisma: PrismaService) {}

  catat(data: CatatLog) {
    this.prisma.logAktivitas.create({ data }).catch((e) => this.logger.warn(`Gagal mencatat log: ${e instanceof Error ? e.message : e}`));
  }

  async daftar(q: { cari?: string; role?: string; modul?: string; dari?: string; sampai?: string; gagal?: string; halaman?: string }) {
    const where: Prisma.LogAktivitasWhereInput = {};
    const cari = q.cari?.trim();
    if (cari) where.OR = [{ nama: { contains: cari, mode: 'insensitive' } }, { aksi: { contains: cari, mode: 'insensitive' } }, { loginId: { contains: cari } }];
    if (q.role && ['ADMIN', 'GURU', 'SISWA', 'TAMU'].includes(q.role)) where.role = q.role;
    if (q.modul) where.modul = q.modul;
    if (q.gagal === '1') where.status = { gte: 400 };
    if ((q.dari && POLA.test(q.dari)) || (q.sampai && POLA.test(q.sampai))) {
      where.createdAt = {
        ...(q.dari && POLA.test(q.dari) ? { gte: new Date(`${q.dari}T00:00:00+07:00`) } : {}),
        ...(q.sampai && POLA.test(q.sampai) ? { lt: new Date(new Date(`${q.sampai}T00:00:00+07:00`).getTime() + 86400000) } : {}),
      };
    }
    const ukuran = 50;
    const halaman = Math.max(1, Number(q.halaman) || 1);
    const [total, data, modul] = await Promise.all([
      this.prisma.logAktivitas.count({ where }),
      this.prisma.logAktivitas.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (halaman - 1) * ukuran, take: ukuran }),
      this.prisma.logAktivitas.findMany({ select: { modul: true }, distinct: ['modul'] }),
    ]);
    const idWakil = [...new Set(data.map((d) => d.diwakiliOleh).filter((x): x is string => !!x))];
    const wakil = idWakil.length ? await this.prisma.user.findMany({ where: { id: { in: idWakil } }, select: { id: true, nama: true } }) : [];
    const namaWakil = new Map(wakil.map((w) => [w.id, w.nama]));
    return {
      total,
      halaman,
      jumlahHalaman: Math.max(1, Math.ceil(total / ukuran)),
      modul: modul.map((m) => ({ key: m.modul, label: MODUL_LABEL[m.modul] ?? m.modul })).sort((a, b) => a.label.localeCompare(b.label, 'id')),
      data: data.map((d) => ({ ...d, diwakiliOleh: d.diwakiliOleh ? (namaWakil.get(d.diwakiliOleh) ?? 'Admin') : null })),
    };
  }

  @Cron('30 3 * * *', { timeZone: 'Asia/Jakarta' })
  async bersihkan() {
    const batas = new Date(Date.now() - SIMPAN_HARI * 86400000);
    await this.prisma.logAktivitas.deleteMany({ where: { createdAt: { lt: batas } } }).catch(() => {});
  }
}
