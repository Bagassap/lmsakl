import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { promises as fs } from 'fs';
import { randomBytes } from 'crypto';
import { join, normalize } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { PenilaianPklService, Pengguna, STATUS_DINILAI } from './penilaian-pkl.service';
import { rentangTp } from './tahun-pelajaran-pkl';

export const JENIS_KUNJUNGAN = ['PENERJUNAN', 'MONITORING', 'PENJEMPUTAN', 'LAINNYA'] as const;
export const MAKS_FOTO = 6;
const SINGLETON_ID = 'singleton';
const ADMIN: Pengguna = { id: '', role: 'ADMIN' };
const POLA_TGL = /^\d{4}-\d{2}-\d{2}$/;
const urut = (a: string, b: string) => a.localeCompare(b, 'id', { sensitivity: 'base', numeric: true });

export type MasukKunjungan = { tempatMagangId?: string; tanggal?: string; jenis?: string; ditemui?: string; siswaIds?: string; temuan?: string; tindakLanjut?: string; fotoLama?: string };

function teks(v: unknown, nama: string, maks: number, wajib = false) {
  const t = typeof v === 'string' ? v.trim() : '';
  if (wajib && !t) throw new BadRequestException(`${nama} wajib diisi`);
  if (t.length > maks) throw new BadRequestException(`${nama} maksimal ${maks} karakter`);
  return t || null;
}

function daftarJson(v: unknown): string[] {
  if (typeof v !== 'string' || !v) return [];
  try {
    const a = JSON.parse(v);
    return Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function hapusFoto(urls: string[]) {
  const akar = join(process.cwd(), 'uploads');
  await Promise.all(urls.map(async (u) => {
    if (!u.startsWith('/uploads/kunjungan-pkl/')) return;
    const p = normalize(join(process.cwd(), u));
    if (p.startsWith(akar)) await fs.unlink(p).catch(() => undefined);
  }));
}

@Injectable()
export class KunjunganPklService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly penilaian: PenilaianPklService,
  ) {}

  private filterKunjungan(u: Pengguna, tp: string): Prisma.KunjunganPklWhereInput {
    return { tanggal: rentangTp(tp), ...(u.role === 'GURU' ? { pembuatId: u.id } : {}) };
  }

  async instansi(u: Pengguna, tpMasuk?: unknown) {
    const [tp, daftarTp] = await Promise.all([this.penilaian.tpAktif(u, tpMasuk), this.penilaian.daftarTp(u)]);
    const [penempatan, kunjungan] = await Promise.all([
      this.prisma.penempatanMagang.findMany({
        where: this.penilaian.filterPeran(u, tp),
        select: {
          siswa: { select: { id: true, nama: true, user: { select: { nama: true } }, kelas: { select: { nama: true } } } },
          tempatMagang: { select: { id: true, namaTempat: true, alamat: true, namaPimpinan: true } },
          guruPembimbing: { select: { user: { select: { nama: true } } } },
        },
      }),
      this.prisma.kunjunganPkl.groupBy({ by: ['tempatMagangId'], where: this.filterKunjungan(u, tp), _count: { _all: true }, _max: { tanggal: true } }),
    ]);
    const hitung = new Map(kunjungan.map((k) => [k.tempatMagangId, { jumlah: k._count._all, terakhir: k._max.tanggal }]));
    const peta = new Map<string, { tempatMagangId: string; namaTempat: string; alamat: string | null; pimpinan: string | null; pembimbing: Set<string>; siswa: { id: string; nama: string; kelas: string }[] }>();
    for (const p of penempatan) {
      const t = p.tempatMagang;
      let g = peta.get(t.id);
      if (!g) {
        g = { tempatMagangId: t.id, namaTempat: t.namaTempat, alamat: t.alamat, pimpinan: t.namaPimpinan, pembimbing: new Set(), siswa: [] };
        peta.set(t.id, g);
      }
      if (p.guruPembimbing?.user.nama) g.pembimbing.add(p.guruPembimbing.user.nama);
      g.siswa.push({ id: p.siswa.id, nama: p.siswa.user?.nama ?? p.siswa.nama ?? '-', kelas: p.siswa.kelas?.nama ?? '-' });
    }
    const instansi = [...peta.values()]
      .map((g) => ({
        ...g,
        pembimbing: [...g.pembimbing].sort(urut),
        siswa: g.siswa.sort((a, b) => urut(a.nama, b.nama)),
        jumlahKunjungan: hitung.get(g.tempatMagangId)?.jumlah ?? 0,
        terakhir: hitung.get(g.tempatMagangId)?.terakhir ?? null,
      }))
      .sort((a, b) => urut(a.namaTempat, b.namaTempat));
    return { tp, daftarTp: daftarTp.length ? daftarTp : [tp], instansi };
  }

  async daftar(u: Pengguna, tpMasuk?: unknown, tempatMagangId?: string) {
    const tp = await this.penilaian.tpAktif(u, tpMasuk);
    const rows = await this.prisma.kunjunganPkl.findMany({
      where: { ...this.filterKunjungan(u, tp), ...(tempatMagangId ? { tempatMagangId } : {}) },
      orderBy: [{ tanggal: 'desc' }, { createdAt: 'desc' }],
      include: { tempatMagang: { select: { namaTempat: true } }, pembuat: { select: { id: true, nama: true } } },
    });
    const ids = [...new Set(rows.flatMap((r) => daftarJson(JSON.stringify(r.siswaIds))))];
    const siswa = ids.length ? await this.prisma.siswa.findMany({ where: { id: { in: ids } }, select: { id: true, nama: true, user: { select: { nama: true } } } }) : [];
    const nama = new Map(siswa.map((s) => [s.id, s.user?.nama ?? s.nama ?? '-']));
    return rows.map((r) => {
      const sIds = daftarJson(JSON.stringify(r.siswaIds));
      return {
        id: r.id,
        tempatMagangId: r.tempatMagangId,
        namaTempat: r.tempatMagang.namaTempat,
        tanggal: r.tanggal.toISOString().slice(0, 10),
        jenis: r.jenis,
        ditemui: r.ditemui,
        temuan: r.temuan,
        tindakLanjut: r.tindakLanjut,
        foto: daftarJson(JSON.stringify(r.foto)),
        siswa: sIds.map((id) => ({ id, nama: nama.get(id) ?? '-' })),
        pembuat: r.pembuat,
        milikSaya: r.pembuatId === u.id,
        createdAt: r.createdAt,
      };
    });
  }

  private async cekInstansi(u: Pengguna, tempatMagangId: string) {
    const ada = await this.prisma.penempatanMagang.findFirst({
      where: { tempatMagangId, status: { in: [...STATUS_DINILAI] }, ...(u.role === 'GURU' ? { guruPembimbing: { userId: u.id } } : {}) },
      select: { id: true },
    });
    if (!ada) throw new ForbiddenException(u.role === 'GURU' ? 'Anda bukan pembimbing di instansi ini' : 'Instansi tidak memiliki siswa PKL');
  }

  private async data(u: Pengguna, m: MasukKunjungan, tempatMagangId: string) {
    const tanggal = typeof m.tanggal === 'string' && POLA_TGL.test(m.tanggal) ? m.tanggal : null;
    if (!tanggal) throw new BadRequestException('Tanggal kunjungan wajib diisi');
    const jenis = JENIS_KUNJUNGAN.includes(m.jenis as (typeof JENIS_KUNJUNGAN)[number]) ? (m.jenis as string) : 'MONITORING';
    const siswaIds = daftarJson(m.siswaIds);
    if (siswaIds.length) {
      const valid = await this.prisma.penempatanMagang.findMany({ where: { tempatMagangId, siswaId: { in: siswaIds } }, select: { siswaId: true } });
      const ok = new Set(valid.map((v) => v.siswaId));
      if (siswaIds.some((id) => !ok.has(id))) throw new BadRequestException('Ada siswa yang tidak PKL di instansi ini');
    }
    return {
      tanggal: new Date(`${tanggal}T00:00:00Z`),
      jenis,
      ditemui: teks(m.ditemui, 'Nama yang ditemui', 150),
      siswaIds,
      temuan: teks(m.temuan, 'Temuan', 5000, true)!,
      tindakLanjut: teks(m.tindakLanjut, 'Tindak lanjut', 5000),
    };
  }

  async buat(u: Pengguna, m: MasukKunjungan, foto: string[]) {
    const tempatMagangId = typeof m.tempatMagangId === 'string' ? m.tempatMagangId : '';
    if (!tempatMagangId) throw new BadRequestException('Pilih instansi');
    await this.cekInstansi(u, tempatMagangId);
    const isi = await this.data(u, m, tempatMagangId);
    if (foto.length > MAKS_FOTO) throw new BadRequestException(`Maksimal ${MAKS_FOTO} foto`);
    return this.prisma.kunjunganPkl.create({ data: { ...isi, tempatMagangId, pembuatId: u.id, foto } });
  }

  private async milik(u: Pengguna, id: string) {
    const k = await this.prisma.kunjunganPkl.findUnique({ where: { id } });
    if (!k) throw new NotFoundException('Catatan kunjungan tidak ditemukan');
    if (u.role === 'GURU' && k.pembuatId !== u.id) throw new ForbiddenException('Hanya pembuat catatan yang dapat mengubahnya');
    return k;
  }

  async ubah(u: Pengguna, id: string, m: MasukKunjungan, fotoBaru: string[]) {
    const k = await this.milik(u, id);
    const isi = await this.data(u, m, k.tempatMagangId);
    const sebelumnya = daftarJson(JSON.stringify(k.foto));
    const dipertahankan = daftarJson(m.fotoLama).filter((f) => sebelumnya.includes(f));
    const foto = [...dipertahankan, ...fotoBaru];
    if (foto.length > MAKS_FOTO) throw new BadRequestException(`Maksimal ${MAKS_FOTO} foto`);
    const hasil = await this.prisma.kunjunganPkl.update({ where: { id }, data: { ...isi, foto } });
    await hapusFoto(sebelumnya.filter((f) => !dipertahankan.includes(f)));
    return hasil;
  }

  async hapus(u: Pengguna, id: string) {
    const k = await this.milik(u, id);
    await this.prisma.kunjunganPkl.delete({ where: { id } });
    await hapusFoto(daftarJson(JSON.stringify(k.foto)));
    return { id };
  }

  async linkInfo() {
    const p = await this.prisma.pengaturanSistem.findUnique({ where: { id: SINGLETON_ID }, select: { tokenKunjunganPkl: true } });
    return { token: p?.tokenKunjunganPkl ?? null };
  }

  async buatLink(baru: boolean) {
    const ada = await this.linkInfo();
    if (ada.token && !baru) return ada;
    const token = randomBytes(24).toString('base64url');
    await this.prisma.pengaturanSistem.upsert({ where: { id: SINGLETON_ID }, create: { id: SINGLETON_ID, tokenKunjunganPkl: token }, update: { tokenKunjunganPkl: token } });
    return { token };
  }

  async hapusLink() {
    await this.prisma.pengaturanSistem.updateMany({ where: { id: SINGLETON_ID }, data: { tokenKunjunganPkl: null } });
    return { token: null };
  }

  private async cekToken(token: string) {
    const ok = typeof token === 'string' && token.length >= 20 && token.length <= 64
      && !!(await this.prisma.pengaturanSistem.findFirst({ where: { tokenKunjunganPkl: token }, select: { id: true } }));
    if (!ok) throw new NotFoundException('Link kunjungan tidak valid atau sudah dinonaktifkan');
  }

  private async guruDari(guruId: unknown): Promise<Pengguna> {
    const id = typeof guruId === 'string' ? guruId : '';
    const g = id ? await this.prisma.user.findFirst({ where: { id, role: { in: ['GURU', 'ADMIN'] }, isActive: true, guru: { isNot: null } }, select: { id: true } }) : null;
    if (!g) throw new BadRequestException('Pilih nama guru pembimbing');
    return { id: g.id, role: 'GURU' };
  }

  async publik(token: string) {
    await this.cekToken(token);
    const tp = await this.penilaian.tpAktif(ADMIN);
    const rows = await this.prisma.penempatanMagang.findMany({
      where: { ...this.penilaian.filterPeran(ADMIN, tp), guruPembimbing: { isNot: null } },
      select: { guruPembimbing: { select: { user: { select: { id: true, nama: true, isActive: true } } } } },
    });
    const peta = new Map<string, string>();
    for (const r of rows) {
      const u = r.guruPembimbing?.user;
      if (u?.isActive) peta.set(u.id, u.nama);
    }
    const guru = await Promise.all([...peta.entries()].map(async ([id, nama]) => {
      const d = await this.instansi({ id, role: 'GURU' }, tp);
      return { id, nama, instansi: d.instansi };
    }));
    return { tp, guru: guru.sort((a, b) => urut(a.nama, b.nama)) };
  }

  async publikRiwayat(token: string, guruId: unknown, tp: unknown, tempatMagangId?: string) {
    await this.cekToken(token);
    const g = await this.guruDari(guruId);
    return (await this.daftar(g, tp, tempatMagangId)).map((k) => ({ ...k, milikSaya: false }));
  }

  async publikBuat(token: string, m: MasukKunjungan & { guruId?: string }, foto: string[]) {
    await this.cekToken(token);
    const g = await this.guruDari(m.guruId);
    return this.buat(g, m, foto);
  }

  async publikFoto(token: string, nama: string) {
    await this.cekToken(token);
    if (!/^[\w.-]+$/.test(nama)) throw new NotFoundException('Foto tidak ditemukan');
    const url = `/uploads/kunjungan-pkl/${nama}`;
    const ada = await this.prisma.kunjunganPkl.findFirst({ where: { foto: { array_contains: [url] } }, select: { id: true } });
    if (!ada) throw new NotFoundException('Foto tidak ditemukan');
    return join(process.cwd(), 'uploads', 'kunjungan-pkl', nama);
  }

  async namaPengguna(id: string) {
    return (await this.prisma.user.findUnique({ where: { id }, select: { nama: true } }))?.nama ?? '-';
  }
}
