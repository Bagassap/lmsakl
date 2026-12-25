import { Controller, Delete, Get, Param, Post, Query, Body, UseGuards, Request, Res, UseInterceptors, UploadedFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import * as fs from 'fs';
import type { Response } from 'express';
import { DokumentasiMagangService } from './dokumentasi-magang.service';
import { DokumentasiMagangExportService } from './dokumentasi-magang-export.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { imageUploadOptions } from '../common/upload/file-filters';
import { compressUploadedImageInPlace } from '../common/upload/compress-image.util';
import { Role } from '../../generated/prisma/client';

const dokumentasiStorage = diskStorage({
  destination: (_req, _file, cb) => {
    const dir = join(process.cwd(), 'uploads', 'dokumentasi-magang');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + extname(file.originalname));
  },
});

function namaBerkas(v: string) {
  return v.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'siswa';
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('magang/dokumentasi')
export class DokumentasiMagangController {
  constructor(
    private readonly service: DokumentasiMagangService,
    private readonly exportService: DokumentasiMagangExportService,
  ) {}

  @Roles(Role.SISWA)
  @Get('saya')
  getSaya(@Query('tanggal') tanggal: string, @Request() req: any) {
    return this.service.getSaya(req.user.id, tanggal);
  }

  @Roles(Role.SISWA)
  @Post('saya')
  @UseInterceptors(FileInterceptor('foto', { storage: dokumentasiStorage, ...imageUploadOptions }))
  async kirim(@Body('deskripsi') deskripsi: string, @Request() req: any, @UploadedFile() foto?: Express.Multer.File) {
    if (foto) await compressUploadedImageInPlace(foto.path);
    const fotoUrl = foto ? `/uploads/dokumentasi-magang/${foto.filename}` : undefined;
    try {
      return await this.service.kirim(req.user.id, deskripsi, fotoUrl);
    } catch (e) {
      if (foto) fs.promises.unlink(foto.path).catch(() => undefined);
      throw e;
    }
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Delete(':id')
  hapus(@Param('id') id: string, @Request() req: any) {
    return this.service.hapus(id, req.user.id, req.user.role);
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Get('rekap')
  rekap(@Query('tanggal') tanggal: string, @Request() req: any) {
    return this.service.getRekap(req.user.id, req.user.role, tanggal);
  }

  @Roles(Role.ADMIN, Role.GURU, Role.SISWA)
  @Get('minggu')
  async minggu(@Query('siswaId') siswaId: string, @Query('tanggal') tanggal: string, @Request() req: any) {
    const id = await this.service.resolveSiswaId(req.user.id, req.user.role, siswaId);
    return this.service.getMinggu(id, tanggal, req.user.id, req.user.role);
  }

  @Roles(Role.ADMIN, Role.GURU, Role.SISWA)
  @Get('export-pdf')
  async exportPdf(@Query('siswaId') siswaId: string, @Query('tanggal') tanggal: string, @Request() req: any, @Res() res: Response) {
    const id = await this.service.resolveSiswaId(req.user.id, req.user.role, siswaId);
    const data = await this.service.getMinggu(id, tanggal, req.user.id, req.user.role);
    const buffer = await this.exportService.pdf(data);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="DokumentasiPKL_${namaBerkas(data.siswa.nama)}_${data.tanggalList[0]}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Get('export-excel')
  async exportExcel(@Query('siswaId') siswaId: string, @Query('tanggal') tanggal: string, @Request() req: any, @Res() res: Response) {
    const id = await this.service.resolveSiswaId(req.user.id, req.user.role, siswaId);
    const data = await this.service.getMinggu(id, tanggal, req.user.id, req.user.role);
    const buffer = await this.exportService.excel(data);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="DokumentasiPKL_${namaBerkas(data.siswa.nama)}_${data.tanggalList[0]}.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }
}
