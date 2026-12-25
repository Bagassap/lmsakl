import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { aturJamUmumPkl, jamUmumValid } from '../magang/jadwal-pkl.util';
import { segarkanJamUmumPkl } from '../magang/jadwal-pkl.loader';
import { PrismaService } from '../prisma/prisma.service';
import { UpdatePengaturanDto } from './dto/update-pengaturan.dto';

const SINGLETON_ID = 'singleton';

type Jadwal = { aktif: boolean; dibuka: Date | null; selesai: Date | null };

function batasSelesai(selesai: Date) {
  return new Date(Date.UTC(selesai.getUTCFullYear(), selesai.getUTCMonth(), selesai.getUTCDate() + 1) - 7 * 3600 * 1000);
}

function terbuka(j: Jadwal, now = new Date()) {
  if (!j.aktif) return false;
  if (j.dibuka && now < j.dibuka) return false;
  if (j.selesai && now >= batasSelesai(j.selesai)) return false;
  return true;
}

function keTanggal(v: string | null | undefined) {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  const d = new Date(`${v}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) throw new BadRequestException('Tanggal tidak valid');
  return d;
}

function keWaktu(v: string | null | undefined) {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw new BadRequestException('Waktu tidak valid');
  return d;
}

@Injectable()
export class PengaturanService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await segarkanJamUmumPkl(this.prisma, true);
  }

  private denganStatus<T extends { magangAktif: boolean; ukkAktif: boolean; magangDibuka: Date | null; magangSelesai: Date | null; ukkDibuka: Date | null; ukkSelesai: Date | null }>(r: T) {
    return {
      ...r,
      magangTerbuka: terbuka({ aktif: r.magangAktif, dibuka: r.magangDibuka, selesai: r.magangSelesai }),
      ukkTerbuka: terbuka({ aktif: r.ukkAktif, dibuka: r.ukkDibuka, selesai: r.ukkSelesai }),
    };
  }

  private async ambil() {
    const existing = await this.prisma.pengaturanSistem.findUnique({ where: { id: SINGLETON_ID } });
    if (existing) return existing;
    return this.prisma.pengaturanSistem.create({ data: { id: SINGLETON_ID } });
  }

  async get() {
    return this.denganStatus(await this.ambil());
  }

  async update(dto: UpdatePengaturanDto) {
    if (dto.dokumentasiMulai !== undefined && dto.dokumentasiSelesai !== undefined && dto.dokumentasiMulai === dto.dokumentasiSelesai) {
      throw new BadRequestException('Jam mulai dan selesai dokumentasi tidak boleh sama');
    }
    const lama = await this.ambil();
    const jamPkl = {
      hadirMulai: dto.pklHadirMulai ?? lama.pklHadirMulai,
      hadirSelesai: dto.pklHadirSelesai ?? lama.pklHadirSelesai,
      pulangMulai: dto.pklPulangMulai ?? lama.pklPulangMulai,
      pulangSelesai: dto.pklPulangSelesai ?? lama.pklPulangSelesai,
    };
    const ubahJamPkl = [dto.pklHadirMulai, dto.pklHadirSelesai, dto.pklPulangMulai, dto.pklPulangSelesai].some((v) => v !== undefined);
    if (ubahJamPkl && !jamUmumValid(jamPkl)) {
      throw new BadRequestException('Urutan jam tidak valid: datang dibuka < datang ditutup ≤ pulang dibuka < pulang ditutup');
    }
    const jadwal = {
      magangDibuka: keWaktu(dto.magangDibuka),
      magangMulai: keTanggal(dto.magangMulai),
      magangSelesai: keTanggal(dto.magangSelesai),
      ukkDibuka: keWaktu(dto.ukkDibuka),
      ukkMulai: keTanggal(dto.ukkMulai),
      ukkSelesai: keTanggal(dto.ukkSelesai),
    };
    for (const [f, nama] of [['magang', 'PKL'], ['ukk', 'UKK']] as const) {
      const dibuka = jadwal[`${f}Dibuka`] !== undefined ? jadwal[`${f}Dibuka`] : lama[`${f}Dibuka`];
      const mulai = jadwal[`${f}Mulai`] !== undefined ? jadwal[`${f}Mulai`] : lama[`${f}Mulai`];
      const selesai = jadwal[`${f}Selesai`] !== undefined ? jadwal[`${f}Selesai`] : lama[`${f}Selesai`];
      if (mulai && selesai && mulai > selesai) {
        throw new BadRequestException(`Tanggal selesai ${nama} tidak boleh sebelum tanggal mulai`);
      }
      if (dibuka && selesai && dibuka >= batasSelesai(selesai)) {
        throw new BadRequestException(`Menu ${nama} harus dibuka sebelum pelaksanaan selesai`);
      }
    }
    const tambahan = {
      ...(dto.absensiHarianXIIAktif !== undefined ? { absensiHarianXIIAktif: dto.absensiHarianXIIAktif } : {}),
      ...(dto.dokumentasiBebas !== undefined ? { dokumentasiBebas: dto.dokumentasiBebas } : {}),
      ...(dto.dokumentasiMulai !== undefined ? { dokumentasiMulai: dto.dokumentasiMulai } : {}),
      ...(dto.dokumentasiSelesai !== undefined ? { dokumentasiSelesai: dto.dokumentasiSelesai } : {}),
      ...Object.fromEntries(Object.entries(jadwal).filter(([, v]) => v !== undefined)),
      ...(ubahJamPkl ? { pklHadirMulai: jamPkl.hadirMulai, pklHadirSelesai: jamPkl.hadirSelesai, pklPulangMulai: jamPkl.pulangMulai, pklPulangSelesai: jamPkl.pulangSelesai } : {}),
    };
    const hasil = await this.prisma.pengaturanSistem.update({
      where: { id: SINGLETON_ID },
      data: {
        ...(dto.magangAktif !== undefined ? { magangAktif: dto.magangAktif } : {}),
        ...(dto.ukkAktif !== undefined ? { ukkAktif: dto.ukkAktif } : {}),
        ...(dto.ukkDriveLink !== undefined ? { ukkDriveLink: dto.ukkDriveLink || null } : {}),
        ...tambahan,
      },
    });
    if (ubahJamPkl) aturJamUmumPkl(jamPkl);
    return this.denganStatus(hasil);
  }
}
