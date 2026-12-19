import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { rentangTp, tpDari, tpValid } from './tahun-pelajaran-pkl';
import { effectiveWeekdaysInRange, todayJakarta } from '../common/utils/jakarta-date.util';

/**
 * Lembar Penilaian PKL SMK Ma'arif NU 01 Limpung (Akuntansi dan Keuangan Lembaga).
 * 4 elemen, 12 aspek, skor 0-100. Rata-rata elemen = total skor elemen / jumlah aspek elemen.
 * Nilai akhir = rata-rata dari ke-4 rata-rata elemen.
 */
export type AspekPkl = { id: string; label: string };
export type KelompokPkl = { nama: string; aspek: AspekPkl[] };
export type ElemenPkl = { id: string; nama: string; kelompok: KelompokPkl[] };

export const ELEMEN_PKL: ElemenPkl[] = [
  {
    id: 'e1',
    nama: 'Internalisasi dan penerapan soft skills',
    kelompok: [
      {
        nama: 'Menerapkan soft skills pada lingkungan kerja',
        aspek: [
          { id: 'a1', label: 'Menerapkan etika berkomunikasi secara lisan dan tulisan' },
          { id: 'a2', label: 'Menerapkan integritas kerja (jujur, disiplin, komitmen dan tanggung jawab)' },
          { id: 'a3', label: 'Menerapkan etos kerja' },
          { id: 'a4', label: 'Menerapkan kerja secara mandiri dan kerja tim' },
          { id: 'a5', label: 'Menerapkan kepedulian lingkungan' },
        ],
      },
      {
        nama: 'Menerapkan norma, POS dan K3LH yang ada pada lingkungan kerja',
        aspek: [
          { id: 'a6', label: 'Menerapkan norma yang berlaku di dunia kerja' },
          { id: 'a7', label: 'Menerapkan POS yang berlaku di dunia kerja' },
          { id: 'a8', label: 'Menerapkan K3LH yang berlaku di lingkungan kerja' },
        ],
      },
    ],
  },
  {
    id: 'e2',
    nama: 'Penerapan hard skills',
    kelompok: [
      {
        nama: 'Menerapkan kompetensi teknis yang sudah dipelajari di sekolah',
        aspek: [
          { id: 'a9', label: 'Menerapkan pencatatan transaksi keuangan manual dan komputer' },
          { id: 'a10', label: 'Menerapkan administrasi umum' },
        ],
      },
    ],
  },
  {
    id: 'e3',
    nama: 'Peningkatan dan pengembangan hard skills',
    kelompok: [
      {
        nama: 'Menerapkan kompetensi baru yang dipelajari di dunia kerja',
        aspek: [{ id: 'a11', label: 'Menerapkan kompetensi baru yang dipelajari di dunia kerja' }],
      },
    ],
  },
  {
    id: 'e4',
    nama: 'Penyiapan kemandirian berwirausaha',
    kelompok: [
      {
        nama: 'Memahami alur bisnis dunia kerja tempat PKL dan wawasan wirausaha',
        aspek: [{ id: 'a12', label: 'Mengidentifikasi kegiatan usaha di tempat kerja' }],
      },
    ],
  },
];

const aspekElemen = (e: ElemenPkl) => e.kelompok.flatMap((k) => k.aspek);
export const KUNCI_ASPEK = ELEMEN_PKL.flatMap((e) => aspekElemen(e).map((a) => a.id));

/** Rubrik Pedoman Penilaian: 91-100 Sangat Baik, 81-90 Baik, 71-80 Cukup Baik, 0-70 Kurang Baik. */
export function predikat(n: number | null) {
  if (n === null) return null;
  if (n >= 91) return 'Sangat Baik';
  if (n >= 81) return 'Baik';
  if (n >= 71) return 'Cukup Baik';
  return 'Kurang Baik';
}

const bulat2 = (n: number) => Math.round(n * 100) / 100;

export function hitung(skor: Record<string, number>) {
  const isi = KUNCI_ASPEK.map((k) => skor[k]).filter((v): v is number => typeof v === 'number');
  const total = isi.reduce((a, b) => a + b, 0);
  const elemen: Record<string, number | null> = {};
  for (const e of ELEMEN_PKL) {
    const nilai = aspekElemen(e).map((a) => skor[a.id]).filter((v): v is number => typeof v === 'number');
    const n = aspekElemen(e).length;
    elemen[e.id] = nilai.length === n ? bulat2(nilai.reduce((a, b) => a + b, 0) / n) : null;
  }
  const lengkap = isi.length === KUNCI_ASPEK.length;
  const rataElemen = Object.values(elemen);
  const rataRata = lengkap ? bulat2((rataElemen as number[]).reduce((a, b) => a + b, 0) / rataElemen.length) : null;
  return { total: isi.length ? bulat2(total) : null, elemen, rataRata, predikat: predikat(rataRata), lengkap };
}

export type Pengguna = { id: string; role: string };
type MasukNilai = {
  penempatanId: string;
  skor?: Record<string, unknown>;
  catatan?: string | null;
  divisi?: string | null;
  sakit?: unknown;
  izin?: unknown;
  alpa?: unknown;
};
type MasukInstruktur = {
  nama?: string | null;
  jabatan?: string | null;
  nip?: string | null;
  namaPimpinan?: string | null;
  jabatanPimpinan?: string | null;
  nipPimpinan?: string | null;
};

export const STATUS_DINILAI = ['AKTIF', 'SELESAI'] as const;

function bersih(v: unknown, maks = 500) {
  const t = typeof v === 'string' ? v.trim() : '';
  if (t.length > maks) throw new BadRequestException(`Isian maksimal ${maks} karakter`);
  return t || null;
}

function hari(v: unknown, nama: string) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 366) throw new BadRequestException(`Jumlah hari ${nama} harus bilangan bulat 0 sampai 366`);
  return n;
}

@Injectable()
export class PenilaianPklService {
  constructor(private readonly prisma: PrismaService) {}

  aspek() {
    return ELEMEN_PKL;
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

  /**
   * Rekap kehadiran dari absensi PKL (hari kerja efektif sejak tanggal mulai sampai hari ini/tanggal selesai).
   * Dipakai sebagai nilai bawaan bila guru belum mengisi kehadiran secara manual.
   */
  async kehadiranOtomatis(penempatan: { id: string; tanggalMulai: Date; tanggalSelesai: Date | null }[]) {
    const hasil = new Map<string, { sakit: number; izin: number; alpa: number }>();
    if (penempatan.length === 0) return hasil;
    const hariIni = todayJakarta();
    const records = await this.prisma.absensiMagang.findMany({
      where: { penempatanId: { in: penempatan.map((p) => p.id) } },
      select: { penempatanId: true, tanggal: true, status: true },
    });
    const perPenempatan = new Map<string, Map<string, string | null>>();
    for (const r of records) {
      let m = perPenempatan.get(r.penempatanId);
      if (!m) perPenempatan.set(r.penempatanId, (m = new Map()));
      m.set(r.tanggal, r.status);
    }
    for (const p of penempatan) {
      const mulai = p.tanggalMulai.toISOString().slice(0, 10);
      const selesaiData = p.tanggalSelesai ? p.tanggalSelesai.toISOString().slice(0, 10) : hariIni;
      const akhir = selesaiData < hariIni ? selesaiData : hariIni;
      const m = perPenempatan.get(p.id) ?? new Map<string, string | null>();
      const t = { sakit: 0, izin: 0, alpa: 0 };
      for (const status of m.values()) {
        if (status === 'SAKIT') t.sakit++;
        else if (status === 'IZIN') t.izin++;
      }
      if (mulai <= akhir) {
        for (const tgl of effectiveWeekdaysInRange(mulai, akhir)) {
          if (tgl === hariIni) continue; // hari ini belum selesai
          const status = m.get(tgl) ?? null;
          if (status === null || status === 'ALPA') t.alpa++;
        }
      }
      hasil.set(p.id, t);
    }
    return hasil;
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

  /** Penempatan PKL (aktif/selesai) milik siswa yang login, terbaru dulu. */
  penempatanSiswa(userId: string) {
    return this.prisma.penempatanMagang.findMany({
      where: { siswa: { userId }, status: { in: [...STATUS_DINILAI] } },
      select: { id: true, tanggalMulai: true },
      orderBy: { tanggalMulai: 'desc' },
    });
  }

  /**
   * Detail penilaian satu penempatan milik siswa yang login. Kepemilikan dicek lewat siswa.userId;
   * detailInstansi dipanggil dengan peran ADMIN hanya agar tidak tersaring sebagai guru, lalu dipersempit ke penempatan ini.
   */
  async detailMilikSiswa(userId: string, penempatanId: string) {
    const p = await this.prisma.penempatanMagang.findFirst({
      where: { id: penempatanId, siswa: { userId }, status: { in: [...STATUS_DINILAI] } },
      select: { tempatMagangId: true, tanggalMulai: true },
    });
    if (!p) throw new NotFoundException('Data PKL tidak ditemukan');
    const tp = tpDari(p.tanggalMulai);
    const detail = await this.detailInstansi({ id: userId, role: 'ADMIN' }, p.tempatMagangId, tp);
    const siswa = detail.siswa.find((s) => s.penempatanId === penempatanId);
    if (!siswa) throw new NotFoundException('Data PKL tidak ditemukan');
    return { detail: { ...detail, siswa: [siswa] }, siswa, tp };
  }

  async detailInstansi(u: Pengguna, tempatMagangId: string, tp?: string) {
    const tempat = await this.prisma.tempatMagang.findUnique({
      where: { id: tempatMagangId },
      select: {
        id: true, namaTempat: true, alamat: true, dukuh: true, rt: true, rw: true, desa: true, kecamatan: true, kabupaten: true, namaPimpinan: true, noWaUsaha: true, kontak: true,
        instrukturPkl: {
          select: { nama: true, jabatan: true, nip: true, namaPimpinan: true, jabatanPimpinan: true, nipPimpinan: true, token: true, diisiAt: true },
        },
      },
    });
    if (!tempat) throw new NotFoundException('Instansi tidak ditemukan');
    const rows = await this.prisma.penempatanMagang.findMany({
      where: { ...this.filterPeran(u, tp), tempatMagangId },
      select: {
        id: true,
        status: true,
        tanggalMulai: true,
        tanggalSelesai: true,
        siswa: { select: { nis: true, nama: true, user: { select: { nama: true } }, kelas: { select: { nama: true } } } },
        guruPembimbing: { select: { user: { select: { nama: true } } } },
        penilaianPkl: { select: { skor: true, catatan: true, divisi: true, sakit: true, izin: true, alpa: true, updatedAt: true } },
      },
    });
    if (rows.length === 0 && u.role === 'GURU') throw new ForbiddenException('Anda bukan pembimbing di instansi ini');
    const otomatis = await this.kehadiranOtomatis(rows);
    const siswa = rows
      .map((r) => {
        const skor = (r.penilaianPkl?.skor ?? {}) as Record<string, number>;
        const h = hitung(skor);
        const p = r.penilaianPkl;
        return {
          penempatanId: r.id,
          status: r.status,
          nama: r.siswa.user?.nama ?? r.siswa.nama ?? '-',
          nis: r.siswa.nis,
          kelas: r.siswa.kelas?.nama ?? '-',
          tanggalMulai: r.tanggalMulai,
          tanggalSelesai: r.tanggalSelesai,
          pembimbing: r.guruPembimbing?.user.nama ?? null,
          skor,
          catatan: p?.catatan ?? null,
          divisi: p?.divisi ?? null,
          kehadiran: { sakit: p?.sakit ?? null, izin: p?.izin ?? null, alpa: p?.alpa ?? null },
          kehadiranOtomatis: otomatis.get(r.id) ?? { sakit: 0, izin: 0, alpa: 0 },
          total: h.total,
          elemen: h.elemen,
          rataRata: h.rataRata,
          predikat: h.predikat,
          diperbarui: p?.updatedAt ?? null,
        };
      })
      .sort((a, b) => a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) || a.nama.localeCompare(b.nama, 'id', { sensitivity: 'base' }));
    const { instrukturPkl: ins, ...info } = tempat;
    return {
      instansi: info,
      instruktur: {
        nama: ins?.nama ?? null,
        jabatan: ins?.jabatan ?? null,
        nip: ins?.nip ?? null,
        namaPimpinan: ins?.namaPimpinan ?? null,
        jabatanPimpinan: ins?.jabatanPimpinan ?? null,
        nipPimpinan: ins?.nipPimpinan ?? null,
      },
      link: { token: ins?.token ?? null, diisiAt: ins?.diisiAt ?? null },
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

  /**
   * dariInstruktur: pembimbing DU/DI lewat link publik hanya boleh mengisi skor, divisi, dan data
   * pembimbing/pimpinan instansi. Catatan guru dan kehadiran tidak disentuh.
   */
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
        if (!Number.isFinite(angka) || angka < 0 || angka > 100) throw new BadRequestException('Skor tiap aspek harus angka 0 sampai 100');
        skor[k] = angka;
      }
      const data = {
        skor,
        divisi: bersih(n.divisi, 150),
        ...(dariInstruktur
          ? {}
          : { catatan: bersih(n.catatan, 2000), sakit: hari(n.sakit, 'sakit'), izin: hari(n.izin, 'izin'), alpa: hari(n.alpa, 'tanpa keterangan') }),
        dinilaiOleh: oleh,
      };
      operasi.push(this.prisma.penilaianPkl.upsert({
        where: { penempatanId: n.penempatanId },
        create: { penempatanId: n.penempatanId, ...data },
        update: data,
      }));
    }
    if (body?.instruktur || dariInstruktur) {
      const i = body?.instruktur;
      const data = {
        nama: bersih(i?.nama, 150),
        jabatan: bersih(i?.jabatan, 150),
        nip: bersih(i?.nip, 60),
        namaPimpinan: bersih(i?.namaPimpinan, 150),
        jabatanPimpinan: bersih(i?.jabatanPimpinan, 150),
        nipPimpinan: bersih(i?.nipPimpinan, 60),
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
    const d = await this.detailInstansi(admin, tempatMagangId, tp);
    return {
      elemen: ELEMEN_PKL,
      instansi: { namaTempat: d.instansi.namaTempat },
      instruktur: d.instruktur,
      diisiAt: d.link.diisiAt,
      pembimbing: d.pembimbing,
      siswa: d.siswa.map((s) => ({ penempatanId: s.penempatanId, nama: s.nama, kelas: s.kelas, skor: s.skor, divisi: s.divisi })),
    };
  }

  async simpanPublik(token: string, body: { instruktur?: MasukInstruktur; nilai?: MasukNilai[] }) {
    const tempatMagangId = await this.dariToken(token);
    if (!bersih(body?.instruktur?.nama, 150)) throw new BadRequestException('Nama pembimbing DU/DI wajib diisi');
    const admin = { id: 'publik', role: 'ADMIN' };
    const tp = await this.tpAktif(admin, undefined, { tempatMagangId });
    const boleh = await this.idBoleh(admin, tempatMagangId, tp);
    await this.tulis(tempatMagangId, boleh, body, 'INSTRUKTUR', true);
    return this.publik(token);
  }
}
