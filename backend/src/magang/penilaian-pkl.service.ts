import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { rentangTp, tpDari, tpValid } from './tahun-pelajaran-pkl';

const SINGLETON_ID = 'singleton';
const JUMLAH_ASPEK = 10;
export const KUNCI_ASPEK = Array.from({ length: JUMLAH_ASPEK }, (_, i) => `a${i + 1}`);

export const ASPEK_BAWAAN = [
  '1. Menerapkan integritas kerja (jujur, disiplin, komitmen, dan tanggung jawab)',
  '2. Menerapkan sikap sopan santun dan menghargai rekan kerja',
  '3. Berkolaborasi aktif dan efektif dalam tim kerja',
  '4. Mengidentifikasi dan menganalisis masalah kerja secara sistematis',
  '5. Mengembangkan alternatif solusi kreatif untuk menyelesaikan masalah',
  '6. Menerapkan keahlian teknis dan keterampilan kerja sesuai bidangnya',
  '7. Menyelesaikan tugas secara produktif dan berkualitas',
  '8. Mengoperasikan alat kerja dan teknologi pendukung dengan benar dan aman',
  '9. Menyajikan hasil kerja dalam bentuk presentasi yang sistematis dan menarik',
  '10. Menyusun laporan kegiatan magang/PKL secara lengkap dan profesional',
];

export type Pengguna = { id: string; role: string };
type MasukNilai = { penempatanId: string; skor?: Record<string, unknown>; catatan?: string | null };
type MasukInstruktur = { nama?: string | null; ttl?: string | null; alamat?: string | null };

export const STATUS_DINILAI = ['AKTIF', 'SELESAI'] as const;

function bersih(v: unknown, maks = 500) {
  const t = typeof v === 'string' ? v.trim() : '';
  if (t.length > maks) throw new BadRequestException(`Isian maksimal ${maks} karakter`);
  return t || null;
}

export function hitung(skor: Record<string, number>) {
  const isi = KUNCI_ASPEK.map((k) => skor[k]).filter((v): v is number => typeof v === 'number');
  const total = isi.reduce((a, b) => a + b, 0);
  const lengkap = isi.length === JUMLAH_ASPEK;
  return { total: isi.length ? total : null, rataRata: lengkap ? Math.round((total / JUMLAH_ASPEK) * 100) / 100 : null, lengkap };
}

@Injectable()
export class PenilaianPklService {
  constructor(private readonly prisma: PrismaService) {}

  async aspek(): Promise<string[]> {
    const p = await this.prisma.pengaturanSistem.findUnique({ where: { id: SINGLETON_ID }, select: { aspekPenilaianPkl: true } });
    const simpan = Array.isArray(p?.aspekPenilaianPkl) ? (p!.aspekPenilaianPkl as unknown[]) : [];
    return ASPEK_BAWAAN.map((b, i) => (typeof simpan[i] === 'string' && (simpan[i] as string).trim() ? (simpan[i] as string).trim() : b));
  }

  async simpanAspek(masuk: unknown) {
    if (!Array.isArray(masuk) || masuk.length !== JUMLAH_ASPEK) throw new BadRequestException(`Aspek penilaian harus ${JUMLAH_ASPEK} butir`);
    const label = masuk.map((m, i) => {
      const t = typeof m === 'string' ? m.trim() : '';
      if (!t) throw new BadRequestException(`Aspek ke-${i + 1} wajib diisi`);
      if (t.length > 300) throw new BadRequestException(`Aspek ke-${i + 1} terlalu panjang`);
      return t;
    });
    await this.prisma.pengaturanSistem.upsert({
      where: { id: SINGLETON_ID },
      create: { id: SINGLETON_ID, aspekPenilaianPkl: label },
      update: { aspekPenilaianPkl: label },
    });
    return label;
  }

  filterPeran(u: Pengguna, tp?: string): Prisma.PenempatanMagangWhereInput {
    return {
      status: { in: [...STATUS_DINILAI] },
      ...(u.role === 'GURU' ? { guruPembimbing: { userId: u.id } } : {}),
      ...(tp ? { tanggalMulai: rentangTp(tp) } : {}),
    };
  }

  async daftarTp(u: Pengguna, tambahan: Prisma.PenempatanMagangWhereInput = {}) {
    const rows = await this.prisma.penempatanMagang.findMany({ where: { ...this.filterPeran(u), ...tambahan }, select: { tanggalMulai: true } });
    return [...new Set(rows.map((r) => tpDari(r.tanggalMulai)))].sort().reverse();
  }

  async tpAktif(u: Pengguna, tp?: unknown, tambahan: Prisma.PenempatanMagangWhereInput = {}) {
    if (tpValid(tp)) return tp;
    const ada = await this.daftarTp(u, tambahan);
    return ada[0] ?? tpDari(new Date());
  }

  async daftarInstansi(u: Pengguna, tp?: string) {
    const rows = await this.prisma.penempatanMagang.findMany({
      where: this.filterPeran(u, tp),
      select: {
        tempatMagang: { select: { id: true, namaTempat: true } },
        guruPembimbing: { select: { user: { select: { nama: true } } } },
        penilaianPkl: { select: { skor: true } },
      },
    });
    const peta = new Map<string, { tempatMagangId: string; namaTempat: string; pembimbing: Set<string>; jumlahSiswa: number; lengkap: number }>();
    for (const r of rows) {
      const t = r.tempatMagang;
      let g = peta.get(t.id);
      if (!g) {
        g = { tempatMagangId: t.id, namaTempat: t.namaTempat, pembimbing: new Set(), jumlahSiswa: 0, lengkap: 0 };
        peta.set(t.id, g);
      }
      g.jumlahSiswa += 1;
      if (r.guruPembimbing?.user.nama) g.pembimbing.add(r.guruPembimbing.user.nama);
      if (r.penilaianPkl && hitung(r.penilaianPkl.skor as Record<string, number>).lengkap) g.lengkap += 1;
    }
    return [...peta.values()]
      .map((g) => ({ ...g, pembimbing: [...g.pembimbing] }))
      .sort((a, b) => a.namaTempat.localeCompare(b.namaTempat, 'id', { sensitivity: 'base', numeric: true }));
  }

  async detailInstansi(u: Pengguna, tempatMagangId: string, tp?: string) {
    const tempat = await this.prisma.tempatMagang.findUnique({
      where: { id: tempatMagangId },
      select: {
        id: true, namaTempat: true, alamat: true, dukuh: true, rt: true, rw: true, desa: true, kecamatan: true, kabupaten: true, namaPimpinan: true, noWaUsaha: true, kontak: true,
        instrukturPkl: { select: { nama: true, ttl: true, alamat: true, token: true, diisiAt: true } },
      },
    });
    if (!tempat) throw new NotFoundException('Instansi tidak ditemukan');
    const rows = await this.prisma.penempatanMagang.findMany({
      where: { ...this.filterPeran(u, tp), tempatMagangId },
      select: {
        id: true,
        status: true,
        siswa: { select: { nis: true, nama: true, user: { select: { nama: true } }, kelas: { select: { nama: true } } } },
        guruPembimbing: { select: { user: { select: { nama: true } } } },
        penilaianPkl: { select: { skor: true, catatan: true, updatedAt: true } },
      },
    });
    if (rows.length === 0 && u.role === 'GURU') throw new ForbiddenException('Anda bukan pembimbing di instansi ini');
    const siswa = rows
      .map((r) => {
        const skor = (r.penilaianPkl?.skor ?? {}) as Record<string, number>;
        const h = hitung(skor);
        return {
          penempatanId: r.id,
          status: r.status,
          nama: r.siswa.user?.nama ?? r.siswa.nama ?? '-',
          nis: r.siswa.nis,
          kelas: r.siswa.kelas?.nama ?? '-',
          pembimbing: r.guruPembimbing?.user.nama ?? null,
          skor,
          catatan: r.penilaianPkl?.catatan ?? null,
          total: h.total,
          rataRata: h.rataRata,
          diperbarui: r.penilaianPkl?.updatedAt ?? null,
        };
      })
      .sort((a, b) => a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) || a.nama.localeCompare(b.nama, 'id', { sensitivity: 'base' }));
    const { instrukturPkl, ...info } = tempat;
    return {
      instansi: info,
      instruktur: { nama: instrukturPkl?.nama ?? null, ttl: instrukturPkl?.ttl ?? null, alamat: instrukturPkl?.alamat ?? null },
      link: { token: instrukturPkl?.token ?? null, diisiAt: instrukturPkl?.diisiAt ?? null },
      pembimbing: [...new Set(siswa.map((s) => s.pembimbing).filter((x): x is string => !!x))],
      siswa,
    };
  }

  private async idBoleh(u: Pengguna, tempatMagangId: string, tp?: string) {
    const tempat = await this.prisma.tempatMagang.findUnique({ where: { id: tempatMagangId }, select: { id: true } });
    if (!tempat) throw new NotFoundException('Instansi tidak ditemukan');
    const izin = await this.prisma.penempatanMagang.findMany({ where: { ...this.filterPeran(u, tp), tempatMagangId }, select: { id: true } });
    if (izin.length === 0 && u.role === 'GURU') throw new ForbiddenException('Anda bukan pembimbing di instansi ini');
    return new Set(izin.map((p) => p.id));
  }

  private async tulis(tempatMagangId: string, boleh: Set<string>, body: { instruktur?: MasukInstruktur; nilai?: MasukNilai[] }, oleh: string, dariInstruktur = false) {
    const nilai = Array.isArray(body?.nilai) ? body.nilai : [];
    const operasi: Prisma.PrismaPromise<unknown>[] = [];
    for (const n of nilai) {
      if (!n?.penempatanId || !boleh.has(n.penempatanId)) throw new ForbiddenException('Ada siswa yang tidak bisa dinilai');
      const skor: Record<string, number> = {};
      for (const [k, v] of Object.entries(n.skor ?? {})) {
        if (!KUNCI_ASPEK.includes(k)) throw new BadRequestException(`Aspek "${k}" tidak dikenal`);
        if (v === null || v === undefined || v === '') continue;
        const angka = Number(v);
        if (!Number.isFinite(angka) || angka < 0 || angka > 100) throw new BadRequestException('Nilai tiap aspek harus angka 0 sampai 100');
        skor[k] = angka;
      }
      const catatan = bersih(n.catatan, 2000);
      operasi.push(this.prisma.penilaianPkl.upsert({
        where: { penempatanId: n.penempatanId },
        create: { penempatanId: n.penempatanId, skor, catatan, dinilaiOleh: oleh },
        update: { skor, catatan, dinilaiOleh: oleh },
      }));
    }
    if (body?.instruktur || dariInstruktur) {
      const data = {
        nama: bersih(body?.instruktur?.nama, 150), ttl: bersih(body?.instruktur?.ttl, 150), alamat: bersih(body?.instruktur?.alamat, 500),
        ...(dariInstruktur ? { diisiAt: new Date() } : {}),
      };
      operasi.push(this.prisma.instrukturPkl.upsert({ where: { tempatMagangId }, create: { tempatMagangId, ...data }, update: data }));
    }
    await this.prisma.$transaction(operasi);
  }

  async simpan(u: Pengguna, tempatMagangId: string, body: { instruktur?: MasukInstruktur; nilai?: MasukNilai[] }, tp?: string) {
    const boleh = await this.idBoleh(u, tempatMagangId);
    await this.tulis(tempatMagangId, boleh, body, u.id);
    return this.detailInstansi(u, tempatMagangId, tp);
  }

  async buatLink(u: Pengguna, tempatMagangId: string, baru: boolean) {
    await this.idBoleh(u, tempatMagangId);
    const ada = await this.prisma.instrukturPkl.findUnique({ where: { tempatMagangId }, select: { token: true } });
    if (ada?.token && !baru) return { token: ada.token };
    const token = randomBytes(24).toString('base64url');
    await this.prisma.instrukturPkl.upsert({
      where: { tempatMagangId },
      create: { tempatMagangId, token, tokenDibuat: new Date() },
      update: { token, tokenDibuat: new Date() },
    });
    return { token };
  }

  async hapusLink(u: Pengguna, tempatMagangId: string) {
    await this.idBoleh(u, tempatMagangId);
    await this.prisma.instrukturPkl.updateMany({ where: { tempatMagangId }, data: { token: null, tokenDibuat: null } });
    return { token: null };
  }

  private async dariToken(token: string) {
    if (!token || token.length < 20 || token.length > 64) throw new NotFoundException('Link penilaian tidak valid');
    const ins = await this.prisma.instrukturPkl.findUnique({ where: { token }, select: { tempatMagangId: true } });
    if (!ins) throw new NotFoundException('Link penilaian tidak valid atau sudah dinonaktifkan');
    return ins.tempatMagangId;
  }

  async publik(token: string) {
    const tempatMagangId = await this.dariToken(token);
    const admin = { id: 'publik', role: 'ADMIN' };
    const tp = await this.tpAktif(admin, undefined, { tempatMagangId });
    const [aspek, d] = await Promise.all([this.aspek(), this.detailInstansi(admin, tempatMagangId, tp)]);
    return {
      aspek,
      instansi: { namaTempat: d.instansi.namaTempat },
      instruktur: d.instruktur,
      diisiAt: d.link.diisiAt,
      pembimbing: d.pembimbing,
      siswa: d.siswa.map((s) => ({ penempatanId: s.penempatanId, nama: s.nama, kelas: s.kelas, skor: s.skor, catatan: s.catatan })),
    };
  }

  async simpanPublik(token: string, body: { instruktur?: MasukInstruktur; nilai?: MasukNilai[] }) {
    const tempatMagangId = await this.dariToken(token);
    if (!bersih(body?.instruktur?.nama, 150)) throw new BadRequestException('Nama instruktur wajib diisi');
    const admin = { id: 'publik', role: 'ADMIN' };
    const tp = await this.tpAktif(admin, undefined, { tempatMagangId });
    const boleh = await this.idBoleh(admin, tempatMagangId, tp);
    await this.tulis(tempatMagangId, boleh, body, 'INSTRUKTUR', true);
    return this.publik(token);
  }
}
