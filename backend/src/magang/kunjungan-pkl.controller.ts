import { Body, Controller, Delete, Get, NotFoundException, Param, Post, Put, Query, Request, Res, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import * as fs from 'fs';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { imageUploadOptions } from '../common/upload/file-filters';
import { compressUploadedImageInPlace } from '../common/upload/compress-image.util';
import { Role } from '../../generated/prisma/client';
import { hapusFoto, KunjunganPklService, MAKS_FOTO, type MasukKunjungan } from './kunjungan-pkl.service';
import { KunjunganPklPdfService } from './kunjungan-pkl-pdf.service';

const FOLDER = 'kunjungan-pkl';
const penyimpanan = diskStorage({
  destination: (_req, _file, cb) => {
    const dir = join(process.cwd(), 'uploads', FOLDER);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${extname(file.originalname).toLowerCase()}`),
});

async function siapkanFoto(files: Express.Multer.File[] | undefined) {
  const list = files ?? [];
  await Promise.all(list.map((f) => compressUploadedImageInPlace(f.path)));
  return list.map((f) => `/uploads/${FOLDER}/${f.filename}`);
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.GURU)
@Controller('magang/kunjungan')
export class KunjunganPklController {
  constructor(
    private readonly service: KunjunganPklService,
    private readonly pdf: KunjunganPklPdfService,
  ) {}

  @Get('instansi')
  instansi(@Request() req: any, @Query('tp') tp?: string) {
    return this.service.instansi(req.user, tp);
  }

  @Get()
  daftar(@Request() req: any, @Query('tp') tp?: string, @Query('tempatMagangId') tempatMagangId?: string) {
    return this.service.daftar(req.user, tp, tempatMagangId || undefined);
  }

  @Get('pdf')
  async laporan(@Request() req: any, @Res() res: Response, @Query('tp') tpMasuk?: string, @Query('tempatMagangId') tempatMagangId?: string) {
    const data = await this.service.daftar(req.user, tpMasuk, tempatMagangId || undefined);
    const { tp } = await this.service.instansi(req.user, tpMasuk);
    const guru = req.user.role === 'GURU' ? await this.service.namaPengguna(req.user.id) : 'Semua guru pembimbing';
    const buf = await this.pdf.build(guru, tp, [...data].reverse());
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="Laporan_Monitoring_PKL_${tp.replace('/', '-')}.pdf"`,
      'Content-Length': buf.length,
      'Cache-Control': 'no-store',
    });
    res.send(buf);
  }

  @Roles(Role.ADMIN)
  @Get('link')
  link() {
    return this.service.linkInfo();
  }

  @Roles(Role.ADMIN)
  @Post('link')
  buatLink(@Body('baru') baru: boolean) {
    return this.service.buatLink(!!baru);
  }

  @Roles(Role.ADMIN)
  @Delete('link')
  hapusLink() {
    return this.service.hapusLink();
  }

  @Post()
  @UseInterceptors(FilesInterceptor('foto', MAKS_FOTO, { storage: penyimpanan, ...imageUploadOptions }))
  async buat(@Request() req: any, @Body() body: MasukKunjungan, @UploadedFiles() files?: Express.Multer.File[]) {
    const foto = await siapkanFoto(files);
    try {
      return await this.service.buat(req.user, body, foto);
    } catch (e) {
      await hapusFoto(foto);
      throw e;
    }
  }

  @Put(':id')
  @UseInterceptors(FilesInterceptor('foto', MAKS_FOTO, { storage: penyimpanan, ...imageUploadOptions }))
  async ubah(@Request() req: any, @Param('id') id: string, @Body() body: MasukKunjungan, @UploadedFiles() files?: Express.Multer.File[]) {
    const foto = await siapkanFoto(files);
    try {
      return await this.service.ubah(req.user, id, body, foto);
    } catch (e) {
      await hapusFoto(foto);
      throw e;
    }
  }

  @Delete(':id')
  hapus(@Request() req: any, @Param('id') id: string) {
    return this.service.hapus(req.user, id);
  }
}

@Controller('publik/kunjungan-pkl')
export class KunjunganPklPublikController {
  constructor(private readonly service: KunjunganPklService) {}

  @Get(':token')
  lihat(@Param('token') token: string) {
    return this.service.publik(token);
  }

  @Get(':token/riwayat')
  riwayat(@Param('token') token: string, @Query('guruId') guruId?: string, @Query('tp') tp?: string, @Query('tempatMagangId') tempatMagangId?: string) {
    return this.service.publikRiwayat(token, guruId, tp, tempatMagangId || undefined);
  }

  @Get(':token/foto/:nama')
  async foto(@Param('token') token: string, @Param('nama') nama: string, @Res() res: Response) {
    const path = await this.service.publikFoto(token, nama);
    if (!fs.existsSync(path)) throw new NotFoundException('Foto tidak ditemukan');
    res.set('Cache-Control', 'private, max-age=300');
    res.sendFile(path);
  }

  @Post(':token')
  @UseInterceptors(FilesInterceptor('foto', MAKS_FOTO, { storage: penyimpanan, ...imageUploadOptions }))
  async buat(@Param('token') token: string, @Body() body: MasukKunjungan & { guruId?: string }, @UploadedFiles() files?: Express.Multer.File[]) {
    const foto = await siapkanFoto(files);
    try {
      return await this.service.publikBuat(token, body, foto);
    } catch (e) {
      await hapusFoto(foto);
      throw e;
    }
  }
}
