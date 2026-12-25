import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';

type Actor = { id: string; role: string };
type MasukSoal = { pertanyaan?: unknown; pilihanA?: unknown; pilihanB?: unknown; pilihanC?: unknown; pilihanD?: unknown; jawabanBenar?: unknown };

function teks(v: unknown, maks: number) {
  const t = typeof v === 'string' ? v.trim() : '';
  return t ? t.slice(0, maks) : null;
}

function bersihkan(s: MasukSoal) {
  const pertanyaan = teks(s.pertanyaan, 5000);
  if (!pertanyaan) throw new BadRequestException('Pertanyaan wajib diisi');
  const jawaban = typeof s.jawabanBenar === 'string' && ['A', 'B', 'C', 'D'].includes(s.jawabanBenar) ? s.jawabanBenar : null;
  return {
    pertanyaan,
    pilihanA: teks(s.pilihanA, 1000),
    pilihanB: teks(s.pilihanB, 1000),
    pilihanC: teks(s.pilihanC, 1000),
    pilihanD: teks(s.pilihanD, 1000),
    jawabanBenar: jawaban,
  };
}

@Injectable()
export class BankSoalService {
  constructor(private readonly prisma: PrismaService) {}

  private async mapelGuru(userId: string) {
    const guru = await this.prisma.guru.findUnique({ where: { userId }, select: { mapelDiampu: { select: { nama: true } } } });
    return (guru?.mapelDiampu ?? []).map((m) => m.nama);
  }

  private async cekMapel(actor: Actor, mapel: string) {
    if (actor.role !== 'GURU') return;
    if (!(await this.mapelGuru(actor.id)).includes(mapel)) throw new ForbiddenException('Anda tidak mengampu mata pelajaran ini');
  }

  async mapel(actor: Actor) {
    const where: Prisma.BankSoalWhereInput = actor.role === 'GURU' ? { mapel: { in: await this.mapelGuru(actor.id) } } : {};
    const grup = await this.prisma.bankSoal.groupBy({ by: ['mapel'], where, _count: { _all: true } });
    const ampu = actor.role === 'GURU' ? await this.mapelGuru(actor.id) : [];
    const peta = new Map(grup.map((g) => [g.mapel, g._count._all]));
    for (const m of ampu) if (!peta.has(m)) peta.set(m, 0);
    return [...peta.entries()].map(([nama, jumlah]) => ({ nama, jumlah })).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  }

  async daftar(actor: Actor, mapel?: string, cari?: string, jenis?: string) {
    if (!mapel) throw new BadRequestException('Pilih mata pelajaran');
    await this.cekMapel(actor, mapel);
    const q = cari?.trim();
    const data = await this.prisma.bankSoal.findMany({
      where: {
        mapel,
        ...(q ? { pertanyaan: { contains: q, mode: 'insensitive' } } : {}),
        ...(jenis === 'PG' ? { pilihanA: { not: null } } : jenis === 'ESSAY' ? { pilihanA: null } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: { pembuat: { select: { id: true, nama: true } } },
      take: 500,
    });
    return data.map((d) => ({ ...d, milikSaya: d.pembuatId === actor.id }));
  }

  async tambah(actor: Actor, mapel: unknown, soal: unknown) {
    const m = teks(mapel, 120);
    if (!m) throw new BadRequestException('Mata pelajaran wajib diisi');
    await this.cekMapel(actor, m);
    if (!Array.isArray(soal) || !soal.length) throw new BadRequestException('Tidak ada soal');
    if (soal.length > 200) throw new BadRequestException('Maksimal 200 soal sekali simpan');
    const data = (soal as MasukSoal[]).map((s) => ({ ...bersihkan(s), mapel: m, pembuatId: actor.id }));
    const ada = await this.prisma.bankSoal.findMany({ where: { mapel: m, pertanyaan: { in: data.map((d) => d.pertanyaan) } }, select: { pertanyaan: true } });
    const sudah = new Set(ada.map((a) => a.pertanyaan));
    const baru = data.filter((d, i) => !sudah.has(d.pertanyaan) && data.findIndex((x) => x.pertanyaan === d.pertanyaan) === i);
    if (baru.length) await this.prisma.bankSoal.createMany({ data: baru });
    return { ditambah: baru.length, dilewati: data.length - baru.length };
  }

  private async milik(actor: Actor, id: string) {
    const s = await this.prisma.bankSoal.findUnique({ where: { id } });
    if (!s) throw new NotFoundException('Soal tidak ditemukan');
    if (actor.role === 'GURU' && s.pembuatId !== actor.id) throw new ForbiddenException('Hanya pembuat soal yang dapat mengubahnya');
    return s;
  }

  async ubah(actor: Actor, id: string, masuk: MasukSoal) {
    await this.milik(actor, id);
    return this.prisma.bankSoal.update({ where: { id }, data: bersihkan(masuk) });
  }

  async hapus(actor: Actor, id: string) {
    await this.milik(actor, id);
    await this.prisma.bankSoal.delete({ where: { id } });
    return { id };
  }
}
