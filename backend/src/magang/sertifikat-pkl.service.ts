import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { ELEMEN_PKL, hitung, PenilaianPklService, Pengguna, STATUS_DINILAI } from './penilaian-pkl.service';
import { KomponenUji, nilaiUji, PenilaianUjiPklService } from './penilaian-uji-pkl.service';
import { tpDari } from './tahun-pelajaran-pkl';
import type { SertifikatPklPdfData } from './sertifikat-pkl-pdf.service';

const PILIH = {
  id: true,
  status: true,
  tanggalMulai: true,
  tanggalSelesai: true,
  siswa: { select: { nis: true, nama: true, user: { select: { nama: true, fotoProfil: true } }, kelas: { select: { nama: true } } } },
  guruPembimbing: { select: { user: { select: { nama: true } }, userId: true } },
  tempatMagang: { select: { namaTempat: true, namaPimpinan: true, instrukturPkl: { select: { nama: true, namaPimpinan: true, jabatanPimpinan: true } } } },
  penilaianPkl: { select: { skor: true } },
  nilaiUjiPkl: { select: { komponen: true, skor: true } },
  sertifikatPkl: { select: { nomor: true } },
} satisfies Prisma.PenempatanMagangSelect;

type Baris = Prisma.PenempatanMagangGetPayload<{ select: typeof PILIH }>;

const urutNama = (a: string, b: string) => a.localeCompare(b, 'id', { sensitivity: 'base', numeric: true });

@Injectable()
export class SertifikatPklService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly instansi: PenilaianPklService,
    private readonly uji: PenilaianUjiPklService,
  ) {}

  /**
   * Baris nilai di halaman belakang sertifikat.
   * Mode DU/DI saja (komponen kosong): rata-rata keempat elemen Lembar Penilaian DU/DI.
   * Mode Lapor Diri + DU/DI: nilai tiap Lapor Diri ditambah nilai akhir Lembar Penilaian DU/DI.
   */
  private nilai(komponen: KomponenUji[], r: Baris) {
    const h = hitung((r.penilaianPkl?.skor ?? {}) as Record<string, number>);
    const peta = new Map(r.nilaiUjiPkl.map((n) => [n.komponen, n.skor as Record<string, number>]));
    const baris: { label: string; nilai: number | null }[] = komponen.length
      ? [
          ...komponen.map((k) => ({ label: `Nilai ${k.nama}`, nilai: nilaiUji(k, peta.get(k.id) ?? {}).nilai })),
          { label: 'Nilai Praktik Kerja Lapangan dari Instansi (DU/DI)', nilai: h.rataRata },
        ]
      : ELEMEN_PKL.map((e) => ({ label: e.nama.charAt(0).toUpperCase() + e.nama.slice(1), nilai: h.elemen[e.id] ?? null }));
    const lengkap = baris.every((b) => b.nilai !== null);
    const bulat = baris.map((b) => ({ label: b.label, nilai: b.nilai === null ? null : Math.round(b.nilai) }));
    const jumlah = lengkap ? bulat.reduce((t, b) => t + (b.nilai ?? 0), 0) : null;
    const rataRata = jumlah === null ? null : Math.round(jumlah / bulat.length);
    return { baris: bulat, jumlah, rataRata };
  }

  private ringkas(komponen: KomponenUji[], r: Baris) {
    const n = this.nilai(komponen, r);
    return {
      penempatanId: r.id,
      nama: r.siswa.user?.nama ?? r.siswa.nama ?? '-',
      nis: r.siswa.nis,
      kelas: r.siswa.kelas?.nama ?? '-',
      instansi: r.tempatMagang.namaTempat,
      pembimbing: r.guruPembimbing?.user.nama ?? null,
      status: r.status,
      nomor: r.sertifikatPkl?.nomor ?? null,
      rataRata: n.rataRata,
    };
  }

  async daftar(u: Pengguna, tpMasuk?: unknown) {
    const [komponen, tp, daftarTp] = await Promise.all([this.uji.komponenAktif(), this.instansi.tpAktif(u, tpMasuk), this.instansi.daftarTp(u)]);
    const rows = await this.prisma.penempatanMagang.findMany({ where: this.instansi.filterPeran(u, tp), select: PILIH });
    const siswa = rows
      .map((r) => this.ringkas(komponen, r))
      .sort((a, b) => urutNama(a.kelas, b.kelas) || urutNama(a.nama, b.nama));
    return { tp, daftarTp: daftarTp.length ? daftarTp : [tp], siswa };
  }

  private async cekAkses(u: Pengguna, penempatanId: string) {
    const ada = await this.prisma.penempatanMagang.findFirst({ where: { ...this.instansi.filterPeran(u), id: penempatanId }, select: { id: true } });
    if (!ada) throw new NotFoundException('Data PKL siswa tidak ditemukan');
  }

  async simpanNomor(u: Pengguna, penempatanId: string, nomorMasuk: string | undefined) {
    await this.cekAkses(u, penempatanId);
    const nomor = (nomorMasuk ?? '').trim();
    if (nomor.length > 120) throw new BadRequestException('Nomor sertifikat terlalu panjang');
    if (!nomor) {
      await this.prisma.sertifikatPkl.deleteMany({ where: { penempatanId } });
      return { penempatanId, nomor: null };
    }
    const hasil = await this.prisma.sertifikatPkl.upsert({ where: { penempatanId }, create: { penempatanId, nomor }, update: { nomor } });
    return { penempatanId, nomor: hasil.nomor };
  }

  async nomorOtomatis(u: Pengguna, tpMasuk: unknown, formatMasuk: string | undefined, mulaiMasuk: unknown, timpa: boolean) {
    const format = (formatMasuk ?? '').trim();
    if (!format.includes('{no}')) throw new BadRequestException('Format nomor harus memuat {no}');
    const mulai = Number(mulaiMasuk);
    if (!Number.isInteger(mulai) || mulai < 0) throw new BadRequestException('Nomor awal harus bilangan bulat');
    const { siswa } = await this.daftar(u, tpMasuk);
    const target = siswa.filter((d) => d.rataRata !== null && (timpa || !d.nomor));
    let no = mulai;
    await this.prisma.$transaction(target.map((d) => {
      const nomor = format.replace(/\{no\}/g, String(no++));
      return this.prisma.sertifikatPkl.upsert({ where: { penempatanId: d.penempatanId }, create: { penempatanId: d.penempatanId, nomor }, update: { nomor } });
    }));
    return { diisi: target.length };
  }

  private async susun(r: Baris): Promise<SertifikatPklPdfData> {
    const n = this.nilai(await this.uji.komponenAktif(), r);
    if (n.rataRata === null) throw new BadRequestException('Nilai PKL siswa belum lengkap');
    if (!r.sertifikatPkl?.nomor) throw new BadRequestException('Nomor sertifikat belum diisi admin');
    return {
      nama: r.siswa.user?.nama ?? r.siswa.nama ?? 'Siswa',
      kelas: r.siswa.kelas?.nama ?? '-',
      nomor: r.sertifikatPkl.nomor,
      tahunAjaran: tpDari(r.tanggalMulai),
      tanggalMulai: r.tanggalMulai,
      tanggalSelesai: r.tanggalSelesai,
      instansi: r.tempatMagang.namaTempat,
      pimpinan: r.tempatMagang.instrukturPkl?.namaPimpinan?.trim() || r.tempatMagang.namaPimpinan?.trim() || r.tempatMagang.instrukturPkl?.nama?.trim() || '',
      jabatanPimpinan: r.tempatMagang.instrukturPkl?.jabatanPimpinan?.trim() || null,
      foto: r.siswa.user?.fotoProfil ?? null,
      baris: n.baris.map((b) => ({ label: b.label, nilai: b.nilai ?? 0 })),
      jumlah: n.jumlah ?? 0,
      rataRata: n.rataRata,
    };
  }

  async dataPdf(u: Pengguna, penempatanId: string) {
    const r = await this.prisma.penempatanMagang.findFirst({ where: { ...this.instansi.filterPeran(u), id: penempatanId }, select: PILIH });
    if (!r) throw new NotFoundException('Data PKL siswa tidak ditemukan');
    return this.susun(r);
  }

  private async penempatanSaya(userId: string) {
    const s = await this.prisma.siswa.findUnique({ where: { userId }, select: { id: true } });
    if (!s) throw new ForbiddenException('Profil siswa tidak ditemukan');
    return this.prisma.penempatanMagang.findFirst({
      where: { siswaId: s.id, status: { in: [...STATUS_DINILAI] } },
      orderBy: { tanggalMulai: 'desc' },
      select: PILIH,
    });
  }

  async infoSaya(userId: string) {
    const r = await this.penempatanSaya(userId);
    if (!r) return { adaPkl: false, adaNilai: false, rataRata: null, nomor: null, siap: false };
    const n = this.nilai(await this.uji.komponenAktif(), r);
    const nomor = r.sertifikatPkl?.nomor ?? null;
    return { adaPkl: true, adaNilai: n.rataRata !== null, rataRata: n.rataRata, nomor, siap: n.rataRata !== null && !!nomor };
  }

  async dataPdfSaya(userId: string) {
    const r = await this.penempatanSaya(userId);
    if (!r) throw new NotFoundException('Belum ada data PKL');
    return this.susun(r);
  }
}
