import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdatePengaturanDto } from './dto/update-pengaturan.dto';

const SINGLETON_ID = 'singleton';

@Injectable()
export class PengaturanService {
  constructor(private readonly prisma: PrismaService) {}

  async get() {
    const existing = await this.prisma.pengaturanSistem.findUnique({ where: { id: SINGLETON_ID } });
    if (existing) return existing;
    return this.prisma.pengaturanSistem.create({ data: { id: SINGLETON_ID } });
  }

  async update(dto: UpdatePengaturanDto) {
    if (dto.dokumentasiMulai !== undefined && dto.dokumentasiSelesai !== undefined && dto.dokumentasiMulai === dto.dokumentasiSelesai) {
      throw new BadRequestException('Jam mulai dan selesai dokumentasi tidak boleh sama');
    }
    const tambahan = {
      ...(dto.absensiHarianXIIAktif !== undefined ? { absensiHarianXIIAktif: dto.absensiHarianXIIAktif } : {}),
      ...(dto.dokumentasiBebas !== undefined ? { dokumentasiBebas: dto.dokumentasiBebas } : {}),
      ...(dto.dokumentasiMulai !== undefined ? { dokumentasiMulai: dto.dokumentasiMulai } : {}),
      ...(dto.dokumentasiSelesai !== undefined ? { dokumentasiSelesai: dto.dokumentasiSelesai } : {}),
    };
    return this.prisma.pengaturanSistem.upsert({
      where: { id: SINGLETON_ID },
      create: {
        id: SINGLETON_ID,
        magangAktif: dto.magangAktif ?? false,
        ukkAktif: dto.ukkAktif ?? false,
        ukkDriveLink: dto.ukkDriveLink || null,
        ...tambahan,
      },
      update: {
        ...(dto.magangAktif !== undefined ? { magangAktif: dto.magangAktif } : {}),
        ...(dto.ukkAktif !== undefined ? { ukkAktif: dto.ukkAktif } : {}),
        ...(dto.ukkDriveLink !== undefined ? { ukkDriveLink: dto.ukkDriveLink || null } : {}),
        ...tambahan,
      },
    });
  }
}
