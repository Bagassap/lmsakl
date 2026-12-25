import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { ELEMEN_PKL, hitung, PenilaianPklService, Pengguna, predikat } from './penilaian-pkl.service';
import { tglDMY } from '../common/utils/tanggal-dmy.util';

const SINGLETON_ID = 'singleton';

export type AspekUji = { id: string; label: string; maks: number };
export type KomponenUji = { id: string; nama: string; judul: string; aspek: AspekUji[] };

const ASPEK_PRESENTASI = [
  'Kemampuan mempresentasikan dengan singkat dan jelas / Kemampuan menjelaskan',
  'Kemampuan membuat media presentasi',
  'Penguasaan materi',
  'Kemampuan menyampaikan keterkaitan teori dengan hasil PKL',
  'Kemampuan melakukan pembahasan hasil PKL',
  'Kemampuan menarik kesimpulan',
  'Ketrampilan menjawab pertanyaan',
  'Kesesuaian jawaban dengan pertanyaan',
  'Kerjasama dalam kelompok',
];

const aspekLaporDiri = (): AspekUji[] => ASPEK_PRESENTASI.map((label, i) => ({ id: `p${i + 1}`, label, maks: i < 2 ? 15 : 10 }));

export const KOMPONEN_BAWAAN: KomponenUji[] = [
  { id: 'lapor-diri-1', nama: 'Lapor Diri 1', judul: 'PENILAIAN LAPOR DIRI PRAKTIK KERJA LAPANGAN', aspek: aspekLaporDiri() },
  { id: 'lapor-diri-2', nama: 'Lapor Diri 2', judul: 'PENILAIAN LAPOR DIRI PRAKTIK KERJA LAPANGAN', aspek: aspekLaporDiri() },
];

const KOMPONEN_DIHAPUS = new Set(['laporan-akhir']);

/** DUDI: hanya Lembar Penilaian DU/DI. LAPOR_DIRI_DUDI: Lapor Diri (komponen uji) + Lembar Penilaian DU/DI. */
export const MODE_PENILAIAN_PKL = ['DUDI', 'LAPOR_DIRI_DUDI'] as const;
export type ModePenilaianPkl = (typeof MODE_PENILAIAN_PKL)[number];

const POLA_ID = /^[a-z0-9-]{1,40}$/;

function idBaru(awalan: string) {
  return `${awalan}${randomBytes(4).toString('hex')}`;
}

function teks(v: unknown, nama: string, maks: number, wajib = true) {
  const t = typeof v === 'string' ? v.trim() : '';
  if (!t && wajib) throw new BadRequestException(`${nama} wajib diisi`);
  if (t.length > maks) throw new BadRequestException(`${nama} maksimal ${maks} karakter`);
  return t;
}

function normalKomponen(masuk: unknown): KomponenUji[] | null {
  if (!Array.isArray(masuk) || masuk.length === 0) return null;
  const hasil: KomponenUji[] = [];
  for (const k of masuk as Record<string, unknown>[]) {
    if (!k || typeof k.id !== 'string' || typeof k.nama !== 'string' || !Array.isArray(k.aspek)) return null;
    const aspek = (k.aspek as Record<string, unknown>[])
      .filter((a) => a && typeof a.id === 'string' && typeof a.label === 'string' && typeof a.maks === 'number')
      .map((a) => ({ id: a.id as string, label: a.label as string, maks: a.maks as number }));
    if (!aspek.length) return null;
    hasil.push({ id: k.id, nama: k.nama, judul: typeof k.judul === 'string' ? k.judul : '', aspek });
  }
  return hasil;
}

export function nilaiUji(k: KomponenUji, skor: Record<string, number>) {
  const isi = k.aspek.map((a) => skor[a.id]).filter((v): v is number => typeof v === 'number');
  const total = isi.reduce((a, b) => a + b, 0);
  const maks = k.aspek.reduce((a, b) => a + b.maks, 0);
  const lengkap = isi.length === k.aspek.length;
  return {
    total: isi.length ? Math.round(total * 100) / 100 : null,
    nilai: lengkap && maks > 0 ? Math.round((total / maks) * 10000) / 100 : null,
    lengkap,
  };
}

type MasukUji = { penempatanId?: string; skor?: Record<string, unknown>; tanggalUji?: string | null; catatan?: string | null };

const urutNama = (a: string, b: string) => a.localeCompare(b, 'id', { sensitivity: 'base', numeric: true });

@Injectable()
export class PenilaianUjiPklService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly instansi: PenilaianPklService,
  ) {}

  async komponen(): Promise<KomponenUji[]> {
    const p = await this.prisma.pengaturanSistem.findUnique({ where: { id: SINGLETON_ID }, select: { komponenUjiPkl: true } });
    const simpan = normalKomponen(p?.komponenUjiPkl)?.filter((k) => !KOMPONEN_DIHAPUS.has(k.id));
    return simpan?.length ? simpan : KOMPONEN_BAWAAN;
  }

  async mode(): Promise<ModePenilaianPkl> {
    const p = await this.prisma.pengaturanSistem.findUnique({ where: { id: SINGLETON_ID }, select: { modePenilaianPkl: true } });
    return MODE_PENILAIAN_PKL.includes(p?.modePenilaianPkl as ModePenilaianPkl) ? (p!.modePenilaianPkl as ModePenilaianPkl) : 'DUDI';
  }

  async simpanMode(masuk: unknown) {
    if (!MODE_PENILAIAN_PKL.includes(masuk as ModePenilaianPkl)) throw new BadRequestException('Mode penilaian tidak valid');
    const mode = masuk as ModePenilaianPkl;
    await this.prisma.pengaturanSistem.upsert({
      where: { id: SINGLETON_ID },
      create: { id: SINGLETON_ID, modePenilaianPkl: mode },
      update: { modePenilaianPkl: mode },
    });
    return { mode };
  }

  /** Komponen Lapor Diri yang ikut dinilai — kosong bila mode hanya Lembar Penilaian DU/DI. */
  async komponenAktif(): Promise<KomponenUji[]> {
    return (await this.mode()) === 'DUDI' ? [] : this.komponen();
  }

  async simpanKomponen(masuk: unknown) {
    if (!Array.isArray(masuk) || masuk.length === 0) throw new BadRequestException('Minimal satu komponen penilaian');
    if (masuk.length > 8) throw new BadRequestException('Maksimal 8 komponen penilaian');
    const idKomponen = new Set<string>();
    const hasil: KomponenUji[] = (masuk as Record<string, unknown>[]).map((k, i) => {
      const nama = teks(k?.nama, `Nama komponen ke-${i + 1}`, 60);
      const judul = teks(k?.judul, `Judul komponen ${nama}`, 200, false);
      let id = typeof k?.id === 'string' && POLA_ID.test(k.id) && !KOMPONEN_DIHAPUS.has(k.id) ? k.id : idBaru('k');
      if (idKomponen.has(id)) id = idBaru('k');
      idKomponen.add(id);
      if (!Array.isArray(k?.aspek) || k.aspek.length === 0) throw new BadRequestException(`Komponen ${nama} minimal punya satu aspek`);
      if (k.aspek.length > 20) throw new BadRequestException(`Komponen ${nama} maksimal 20 aspek`);
      const idAspek = new Set<string>();
      const aspek = (k.aspek as Record<string, unknown>[]).map((a, j) => {
        const label = teks(a?.label, `Aspek ke-${j + 1} pada ${nama}`, 300);
        const maks = Number(a?.maks);
        if (!Number.isInteger(maks) || maks < 1 || maks > 100) throw new BadRequestException(`Skala aspek ke-${j + 1} pada ${nama} harus 1 sampai 100`);
        let aid = typeof a?.id === 'string' && POLA_ID.test(a.id) ? a.id : idBaru('a');
        if (idAspek.has(aid)) aid = idBaru('a');
        idAspek.add(aid);
        return { id: aid, label, maks };
      });
      return { id, nama, judul, aspek };
    });
    await this.prisma.pengaturanSistem.upsert({
      where: { id: SINGLETON_ID },
      create: { id: SINGLETON_ID, komponenUjiPkl: hasil },
      update: { komponenUjiPkl: hasil },
    });
    return hasil;
  }

  private async cariKomponen(id: string) {
    const k = (await this.komponen()).find((x) => x.id === id);
    if (!k) throw new NotFoundException('Komponen penilaian tidak ditemukan');
    return k;
  }

  private ambilPenempatan(u: Pengguna, tp: string) {
    return this.prisma.penempatanMagang.findMany({
      where: this.instansi.filterPeran(u, tp),
      select: {
        id: true,
        tanggalMulai: true,
        tanggalSelesai: true,
        siswa: { select: { nis: true, nama: true, user: { select: { nama: true } }, kelas: { select: { nama: true } } } },
        guruPembimbing: { select: { user: { select: { nama: true } } } },
        tempatMagang: {
          select: {
            id: true, namaTempat: true,
            instrukturPkl: { select: { nama: true, jabatan: true, nip: true, namaPimpinan: true, jabatanPimpinan: true, nipPimpinan: true } },
          },
        },
        penilaianPkl: { select: { skor: true, catatan: true, divisi: true, sakit: true, izin: true, alpa: true } },
        nilaiUjiPkl: { select: { komponen: true, skor: true, tanggalUji: true, catatan: true } },
      },
    });
  }

  private async dasar(u: Pengguna, tp: string) {
    const rows = await this.ambilPenempatan(u, tp);
    const otomatis = await this.instansi.kehadiranOtomatis(rows);
    return rows
      .map((r) => ({
        penempatanId: r.id,
        kehadiranOtomatis: otomatis.get(r.id) ?? { sakit: 0, izin: 0, alpa: 0 },
        nama: r.siswa.user?.nama ?? r.siswa.nama ?? '-',
        nis: r.siswa.nis,
        kelas: r.siswa.kelas?.nama ?? '-',
        pembimbing: r.guruPembimbing?.user.nama ?? '-',
        instansi: r.tempatMagang.namaTempat,
        tempatMagangId: r.tempatMagang.id,
        instruktur: r.tempatMagang.instrukturPkl,
        penilaianInstansi: r.penilaianPkl,
        uji: new Map(r.nilaiUjiPkl.map((n) => [n.komponen, n])),
      }))
      .sort((a, b) =>
        Number(a.pembimbing === '-') - Number(b.pembimbing === '-') ||
        urutNama(a.pembimbing, b.pembimbing) ||
        urutNama(a.instansi, b.instansi) ||
        urutNama(a.kelas, b.kelas) ||
        urutNama(a.nama, b.nama));
  }

  async daftarUji(u: Pengguna, komponenId: string, tpMasuk?: unknown) {
    const [k, tp] = await Promise.all([this.cariKomponen(komponenId), this.instansi.tpAktif(u, tpMasuk)]);
    const data = await this.dasar(u, tp);
    return {
      tp,
      komponen: k,
      siswa: data.map((d) => {
        const n = d.uji.get(k.id);
        const skor = (n?.skor ?? {}) as Record<string, number>;
        const h = nilaiUji(k, skor);
        return {
          penempatanId: d.penempatanId, nama: d.nama, nis: d.nis, kelas: d.kelas,
          pembimbing: d.pembimbing === '-' ? null : d.pembimbing, instansi: d.instansi, tempatMagangId: d.tempatMagangId,
          skor, tanggalUji: n?.tanggalUji ? n.tanggalUji.toISOString().slice(0, 10) : null, catatan: n?.catatan ?? null,
          total: h.total, nilai: h.nilai,
        };
      }),
    };
  }

  async simpanUji(u: Pengguna, komponenId: string, body: { nilai?: MasukUji[] }, tpMasuk?: unknown) {
    const k = await this.cariKomponen(komponenId);
    const nilai = Array.isArray(body?.nilai) ? body.nilai : [];
    if (nilai.length > 500) throw new BadRequestException('Terlalu banyak data sekaligus');
    const ids = nilai.map((n) => n?.penempatanId).filter((x): x is string => typeof x === 'string');
    const izin = await this.prisma.penempatanMagang.findMany({ where: { ...this.instansi.filterPeran(u), id: { in: ids } }, select: { id: true } });
    const boleh = new Set(izin.map((p) => p.id));
    const peta = new Map(k.aspek.map((a) => [a.id, a]));
    const operasi: Prisma.PrismaPromise<unknown>[] = [];
    for (const n of nilai) {
      if (!n?.penempatanId || !boleh.has(n.penempatanId)) throw new ForbiddenException('Ada siswa yang tidak bisa dinilai');
      const skor: Record<string, number> = {};
      for (const [aid, v] of Object.entries(n.skor ?? {})) {
        const a = peta.get(aid);
        if (!a) throw new BadRequestException(`Aspek "${aid}" tidak dikenal`);
        if (v === null || v === undefined || v === '') continue;
        const angka = Number(v);
        if (!Number.isFinite(angka) || angka < 0 || angka > a.maks) throw new BadRequestException(`Nilai "${a.label}" harus 0 sampai ${a.maks}`);
        skor[aid] = angka;
      }
      let tanggalUji: Date | null = null;
      if (n.tanggalUji) {
        if (typeof n.tanggalUji !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(n.tanggalUji)) throw new BadRequestException('Tanggal uji tidak valid');
        tanggalUji = new Date(`${n.tanggalUji}T00:00:00.000Z`);
        if (Number.isNaN(tanggalUji.getTime())) throw new BadRequestException('Tanggal uji tidak valid');
      }
      const catatan = teks(n.catatan, 'Catatan', 1000, false) || null;
      const where = { penempatanId_komponen: { penempatanId: n.penempatanId, komponen: k.id } };
      if (!Object.keys(skor).length && !tanggalUji && !catatan) {
        operasi.push(this.prisma.nilaiUjiPkl.deleteMany({ where: { penempatanId: n.penempatanId, komponen: k.id } }));
        continue;
      }
      operasi.push(this.prisma.nilaiUjiPkl.upsert({
        where,
        create: { penempatanId: n.penempatanId, komponen: k.id, skor, tanggalUji, catatan, dinilaiOleh: u.id },
        update: { skor, tanggalUji, catatan, dinilaiOleh: u.id },
      }));
    }
    await this.prisma.$transaction(operasi);
    return this.daftarUji(u, k.id, tpMasuk);
  }

  private hitungRekap(komponen: KomponenUji[], d: Awaited<ReturnType<PenilaianUjiPklService['dasar']>>[number]) {
    const nilai: Record<string, number | null> = {};
    for (const k of komponen) nilai[k.id] = nilaiUji(k, (d.uji.get(k.id)?.skor ?? {}) as Record<string, number>).nilai;
    const instansi = d.penilaianInstansi ? hitung(d.penilaianInstansi.skor as Record<string, number>).rataRata : null;
    const semua = [...Object.values(nilai), instansi];
    const terisi = semua.filter((v): v is number => v !== null);
    const rataRata = terisi.length === semua.length ? Math.round((terisi.reduce((a, b) => a + b, 0) / terisi.length) * 100) / 100 : null;
    return { nilai, nilaiInstansi: instansi, rataRata, terisi: terisi.length, jumlah: semua.length };
  }

  async rekap(u: Pengguna, tpMasuk?: unknown) {
    const [komponen, tp] = await Promise.all([this.komponenAktif(), this.instansi.tpAktif(u, tpMasuk)]);
    const data = await this.dasar(u, tp);
    return {
      tp,
      komponen: komponen.map((k) => ({ id: k.id, nama: k.nama })),
      siswa: data.map((d) => ({
        penempatanId: d.penempatanId, nama: d.nama, nis: d.nis, kelas: d.kelas,
        pembimbing: d.pembimbing === '-' ? null : d.pembimbing, instansi: d.instansi, tempatMagangId: d.tempatMagangId,
        ...this.hitungRekap(komponen, d),
      })),
    };
  }

  /**
   * Nilai PKL untuk siswa yang login: Lembar Penilaian DU/DI per penempatan, plus nilai Lapor Diri
   * bila mode LAPOR_DIRI_DUDI aktif. Data pembimbing DU/DI yang ditampilkan hanya nama.
   */
  async nilaiSaya(userId: string) {
    const [mode, komponen, daftar] = await Promise.all([this.mode(), this.komponenAktif(), this.instansi.penempatanSiswa(userId)]);
    const penempatan = await Promise.all(daftar.map(async (p) => {
      const { detail, siswa: s, tp } = await this.instansi.detailMilikSiswa(userId, p.id);
      const uji = komponen.length
        ? await this.prisma.nilaiUjiPkl.findMany({ where: { penempatanId: p.id }, select: { komponen: true, skor: true } })
        : [];
      const peta = new Map(uji.map((n) => [n.komponen, (n.skor ?? {}) as Record<string, number>]));
      const laporDiri = komponen.map((k) => ({ id: k.id, nama: k.nama, nilai: nilaiUji(k, peta.get(k.id) ?? {}).nilai }));
      const semua = [...laporDiri.map((x) => x.nilai), s.rataRata];
      const nilaiAkhir = !komponen.length
        ? s.rataRata
        : semua.every((v) => v !== null)
          ? Math.round(((semua as number[]).reduce((a, b) => a + b, 0) / semua.length) * 100) / 100
          : null;
      return {
        penempatanId: p.id,
        tp,
        instansi: detail.instansi.namaTempat,
        pembimbingSekolah: s.pembimbing,
        pembimbingDudi: detail.instruktur.nama,
        tanggalMulai: s.tanggalMulai,
        tanggalSelesai: s.tanggalSelesai,
        divisi: s.divisi,
        skor: s.skor,
        elemen: s.elemen,
        nilaiDudi: s.rataRata,
        predikatDudi: s.predikat,
        laporDiri,
        nilaiAkhir,
        predikat: predikat(nilaiAkhir),
        kehadiran: {
          sakit: s.kehadiran.sakit ?? s.kehadiranOtomatis.sakit,
          izin: s.kehadiran.izin ?? s.kehadiranOtomatis.izin,
          alpa: s.kehadiran.alpa ?? s.kehadiranOtomatis.alpa,
        },
        catatan: s.catatan,
        lengkap: s.rataRata !== null,
      };
    }));
    return { mode, elemen: ELEMEN_PKL, penempatan };
  }

  async excel(u: Pengguna, tpMasuk?: unknown) {
    const [komponen, tp] = await Promise.all([this.komponenAktif(), this.instansi.tpAktif(u, tpMasuk)]);
    const data = await this.dasar(u, tp);
    const tahun = tp.replace('/', '-');
    const kop = (judul: string) => [judul, 'AKUNTANSI DAN KEUANGAN LEMBAGA', "SMK MA'ARIF NU 01 LIMPUNG", `TAHUN PELAJARAN ${tp}`];
    const identitas = (d: (typeof data)[number], i: number) => ({ no: i + 1, pembimbing: d.pembimbing, instansi: d.instansi, nama: d.nama.toUpperCase(), kelas: d.kelas });
    const kolomIdentitas: Kolom[] = [
      { header: 'NO', key: 'no', width: 5, tengah: true },
      { header: 'GURU PEMBIMBING', key: 'pembimbing', width: 30 },
      { header: 'INSTANSI', key: 'instansi', width: 36 },
      { header: 'NAMA SISWA', key: 'nama', width: 34 },
      { header: 'KELAS', key: 'kelas', width: 11, tengah: true },
    ];

    const wb = new ExcelJS.Workbook();
    const namaSheet = new Set<string>();
    const sheet = (nama: string) => {
      let n = nama.replace(/[[\]:*?/\\]/g, ' ').trim().toUpperCase().slice(0, 31) || 'SHEET';
      let i = 2;
      while (namaSheet.has(n)) n = `${n.slice(0, 28)} ${i++}`;
      namaSheet.add(n);
      return wb.addWorksheet(n);
    };

    isiSheet(sheet('Rekap'), kop('REKAP NILAI PRAKTIK KERJA LAPANGAN'), [
      ...kolomIdentitas,
      ...komponen.map((k) => ({ header: k.nama.toUpperCase(), key: `k_${k.id}`, width: 14, tengah: true })),
      ...(komponen.length
        ? [
            { header: 'NILAI DU/DI', key: 'nilaiInstansi', width: 14, tengah: true },
            { header: 'NILAI RATA-RATA', key: 'rata', width: 14, tengah: true, sorot: true },
          ]
        : [
            { header: 'NILAI AKHIR DU/DI', key: 'rata', width: 14, tengah: true, sorot: true },
            { header: 'PREDIKAT', key: 'predikat', width: 14, tengah: true },
          ]),
    ], data.map((d, i) => {
      const r = this.hitungRekap(komponen, d);
      return {
        ...identitas(d, i),
        ...Object.fromEntries(komponen.map((k) => [`k_${k.id}`, r.nilai[k.id]])),
        nilaiInstansi: r.nilaiInstansi,
        rata: r.rataRata,
        predikat: r.rataRata === null ? '' : predikat(r.rataRata),
      };
    }));

    for (const k of komponen) {
      const maks = k.aspek.reduce((a, b) => a + b.maks, 0);
      isiSheet(sheet(k.nama), kop(k.judul || k.nama.toUpperCase()), [
        ...kolomIdentitas,
        ...k.aspek.map((a) => ({ header: `${a.label}\nSkala 1 - ${a.maks}`, key: `a_${a.id}`, width: 9, tengah: true, putar: true })),
        { header: 'TOTAL NILAI', key: 'total', width: 11, tengah: true, sorot: maks === 100 },
        ...(maks !== 100 ? [{ header: 'NILAI (SKALA 100)', key: 'nilai', width: 12, tengah: true, sorot: true }] : []),
        { header: 'TANGGAL UJI', key: 'tanggal', width: 13, tengah: true },
        { header: 'CATATAN', key: 'catatan', width: 40 },
      ], data.map((d, i) => {
        const n = d.uji.get(k.id);
        const skor = (n?.skor ?? {}) as Record<string, number>;
        const h = nilaiUji(k, skor);
        return {
          ...identitas(d, i),
          ...Object.fromEntries(k.aspek.map((a) => [`a_${a.id}`, skor[a.id] ?? null])),
          total: h.total,
          nilai: h.nilai,
          tanggal: n?.tanggalUji ? tglDMY(n.tanggalUji.toISOString().slice(0, 10)) : '',
          catatan: n?.catatan ?? '',
        };
      }));
    }

    // Lembar Penilaian PKL AKL: skor per aspek, rata-rata per elemen, nilai akhir & predikat,
    // kehadiran, dan data pembimbing DU/DI + pimpinan (untuk sertifikat).
    const kolomLembar: Kolom[] = [...kolomIdentitas, { header: 'DIVISI / PEKERJAAN', key: 'divisi', width: 22 }];
    ELEMEN_PKL.forEach((e, ei) => {
      e.kelompok.flatMap((k) => k.aspek).forEach((a) => {
        kolomLembar.push({ header: `${a.id.slice(1)}. ${a.label}`, key: a.id, width: 7, tengah: true, putar: true });
      });
      kolomLembar.push({ header: `RATA-RATA ELEMEN ${ei + 1}\n${e.nama}`, key: `r_${e.id}`, width: 9, tengah: true, putar: true, sorot: true });
    });
    kolomLembar.push(
      { header: 'NILAI AKHIR', key: 'rata', width: 11, tengah: true, sorot: true },
      { header: 'PREDIKAT', key: 'predikat', width: 13, tengah: true },
      { header: 'SAKIT (HARI)', key: 'sakit', width: 8, tengah: true, putar: true },
      { header: 'IJIN (HARI)', key: 'izin', width: 8, tengah: true, putar: true },
      { header: 'TANPA KETERANGAN (HARI)', key: 'alpa', width: 8, tengah: true, putar: true },
      { header: 'CATATAN GURU PEMBIMBING', key: 'catatan', width: 50 },
      { header: 'PEMBIMBING DU/DI/INSTANSI', key: 'instruktur', width: 28 },
      { header: 'JABATAN PEMBIMBING DU/DI', key: 'jabatan', width: 22 },
      { header: 'NIP PEMBIMBING DU/DI', key: 'nip', width: 20 },
      { header: 'NAMA PIMPINAN', key: 'pimpinan', width: 28 },
      { header: 'JABATAN PIMPINAN', key: 'jabatanPimpinan', width: 22 },
      { header: 'NIP PIMPINAN', key: 'nipPimpinan', width: 20 },
    );
    isiSheet(sheet('Lembar Penilaian'), kop('LEMBAR PENILAIAN PRAKTIK KERJA LAPANGAN'), kolomLembar, data.map((d, i) => {
      const p = d.penilaianInstansi;
      const skor = (p?.skor ?? {}) as Record<string, number>;
      const h = hitung(skor);
      return {
        ...identitas(d, i),
        divisi: p?.divisi ?? '',
        ...Object.fromEntries(Object.keys(h.elemen).map((eid) => [`r_${eid}`, h.elemen[eid]])),
        ...Object.fromEntries(ELEMEN_PKL.flatMap((e) => e.kelompok.flatMap((k) => k.aspek)).map((a) => [a.id, skor[a.id] ?? null])),
        rata: h.rataRata,
        predikat: h.predikat ?? '',
        sakit: p?.sakit ?? d.kehadiranOtomatis.sakit,
        izin: p?.izin ?? d.kehadiranOtomatis.izin,
        alpa: p?.alpa ?? d.kehadiranOtomatis.alpa,
        catatan: p?.catatan ?? '',
        instruktur: d.instruktur?.nama ?? '',
        jabatan: d.instruktur?.jabatan ?? '',
        nip: d.instruktur?.nip ?? '',
        pimpinan: d.instruktur?.namaPimpinan ?? '',
        jabatanPimpinan: d.instruktur?.jabatanPimpinan ?? '',
        nipPimpinan: d.instruktur?.nipPimpinan ?? '',
      };
    }));

    const buf = await wb.xlsx.writeBuffer();
    return { buffer: Buffer.from(buf), tahun };
  }
}

type Kolom = { header: string; key: string; width: number; tengah?: boolean; putar?: boolean; sorot?: boolean };

function isiSheet(ws: ExcelJS.Worksheet, kop: string[], kolom: Kolom[], baris: Record<string, unknown>[]) {
  const n = kolom.length;
  ws.columns = kolom.map((k) => ({ key: k.key, width: k.width }));
  kop.forEach((t, i) => {
    const row = ws.getRow(i + 1);
    row.getCell(1).value = t;
    row.getCell(1).font = { bold: true, size: i === 0 ? 13 : 11, color: { argb: 'FF2D0281' } };
    row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.mergeCells(i + 1, 1, i + 1, n);
  });
  const h = kop.length + 2;
  const header = ws.getRow(h);
  const adaPutar = kolom.some((k) => k.putar);
  header.height = adaPutar ? 170 : 32;
  kolom.forEach((k, i) => {
    const cell = header.getCell(i + 1);
    cell.value = k.header;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD7263D' } };
    cell.alignment = k.putar
      ? { textRotation: 90, vertical: 'middle', horizontal: 'center', wrapText: true }
      : { vertical: 'middle', horizontal: 'center', wrapText: true };
  });
  ws.views = [{ state: 'frozen', ySplit: h, xSplit: 5 }];

  let instansiAktif: string | null = null;
  let selang = true;
  for (const b of baris) {
    const row = ws.addRow(b);
    const kunci = String(b.instansi ?? '').trim().toLowerCase();
    if (kunci !== instansiAktif) {
      instansiAktif = kunci;
      selang = !selang;
    }
    if (selang) row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDECEE' } };
    kolom.forEach((k, i) => {
      const cell = row.getCell(i + 1);
      cell.alignment = { vertical: 'middle', horizontal: k.tengah ? 'center' : 'left', wrapText: true };
      if (k.sorot) cell.font = { bold: true, color: { argb: 'FFD7263D' } };
    });
    row.getCell('instansi').font = { bold: true };
  }
  if (baris.length > 0) ws.autoFilter = { from: { row: h, column: 1 }, to: { row: h, column: n } };
}
