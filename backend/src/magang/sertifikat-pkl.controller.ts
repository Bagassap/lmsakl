import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Post, Put, Query, Request, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { mkdirSync, existsSync, rmSync, createReadStream } from 'fs';
import sharp from 'sharp';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../../generated/prisma/client';
import { SertifikatPklService } from './sertifikat-pkl.service';
import { SertifikatPklPdfService, type SertifikatPklPdfData, type JenisBackgroundPkl, FOLDER_BACKGROUND_PKL, pathBackgroundPkl, backgroundAktifPkl } from './sertifikat-pkl-pdf.service';

function cekJenis(jenis: string): JenisBackgroundPkl {
  if (jenis !== 'sertifikat' && jenis !== 'nilai') throw new BadRequestException('Jenis background tidak dikenal');
  return jenis;
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('magang/sertifikat')
export class SertifikatPklController {
  constructor(
    private readonly service: SertifikatPklService,
    private readonly pdf: SertifikatPklPdfService,
  ) {}

  private async kirim(res: Response, data: SertifikatPklPdfData, unduh?: string) {
    const buffer = await this.pdf.build(data);
    const nama = data.nama.replace(/[^a-zA-Z0-9]+/g, '_');
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${unduh === '1' ? 'attachment' : 'inline'}; filename="Sertifikat_PKL_${nama}.pdf"`,
      'Content-Length': buffer.length,
      'Cache-Control': 'no-store',
    });
    res.send(buffer);
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Get()
  daftar(@Request() req: any, @Query('tp') tp?: string) {
    return this.service.daftar(req.user, tp);
  }

  @Roles(Role.SISWA)
  @Get('saya')
  infoSaya(@Request() req: any) {
    return this.service.infoSaya(req.user.id);
  }

  @Roles(Role.SISWA)
  @Get('saya/pdf')
  async pdfSaya(@Request() req: any, @Query('unduh') unduh: string | undefined, @Res() res: Response) {
    await this.kirim(res, await this.service.dataPdfSaya(req.user.id), unduh);
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Get('background')
  infoBackground() {
    const info = (j: JenisBackgroundPkl) => ({ kustom: existsSync(pathBackgroundPkl(j)), ada: !!backgroundAktifPkl(j) });
    return { sertifikat: info('sertifikat'), nilai: info('nilai') };
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Get('background/:jenis')
  gambarBackground(@Param('jenis') jenisMasuk: string, @Res() res: Response) {
    const path = backgroundAktifPkl(cekJenis(jenisMasuk));
    if (!path) throw new NotFoundException('Belum ada background');
    res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' });
    createReadStream(path).pipe(res);
  }

  @Roles(Role.ADMIN)
  @Post('background/:jenis')
  @UseInterceptors(FileInterceptor('gambar', {
    storage: memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => cb(/^image\/(jpeg|png|webp)$/.test(file.mimetype) ? null : new BadRequestException('Gambar harus JPG, PNG, atau WEBP'), true),
  }))
  async unggahBackground(@Param('jenis') jenisMasuk: string, @UploadedFile() file: Express.Multer.File | undefined) {
    const jenis = cekJenis(jenisMasuk);
    if (!file) throw new BadRequestException('Pilih gambar background');
    mkdirSync(FOLDER_BACKGROUND_PKL, { recursive: true });
    try {
      await sharp(file.buffer).rotate().resize(2339, 1654, { fit: 'cover', position: 'centre' }).flatten({ background: '#FFFFFF' }).jpeg({ quality: 84 }).toFile(pathBackgroundPkl(jenis));
    } catch {
      throw new BadRequestException('Gambar tidak dapat diproses');
    }
    return { jenis, kustom: true };
  }

  @Roles(Role.ADMIN)
  @Delete('background/:jenis')
  resetBackground(@Param('jenis') jenisMasuk: string) {
    const jenis = cekJenis(jenisMasuk);
    rmSync(pathBackgroundPkl(jenis), { force: true });
    return { jenis, kustom: false };
  }

  @Roles(Role.ADMIN)
  @Post('nomor-otomatis')
  nomorOtomatis(@Request() req: any, @Body('tp') tp: string, @Body('format') format: string, @Body('mulai') mulai: unknown, @Body('timpa') timpa: boolean) {
    return this.service.nomorOtomatis(req.user, tp, format, mulai, !!timpa);
  }

  @Roles(Role.ADMIN)
  @Put(':penempatanId')
  simpanNomor(@Request() req: any, @Param('penempatanId') penempatanId: string, @Body('nomor') nomor: string) {
    return this.service.simpanNomor(req.user, penempatanId, nomor);
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Get(':penempatanId/pdf')
  async pdfSiswa(@Request() req: any, @Param('penempatanId') penempatanId: string, @Query('unduh') unduh: string | undefined, @Res() res: Response) {
    await this.kirim(res, await this.service.dataPdf(req.user, penempatanId), unduh);
  }
}
