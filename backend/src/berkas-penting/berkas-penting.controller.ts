import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Request, Res, UseGuards, UseInterceptors, UploadedFiles, BadRequestException } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import * as fs from 'fs';
import type { Response } from 'express';
import { BerkasPentingService, DIR_BERKAS_PENTING } from './berkas-penting.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../../generated/prisma/client';

const EKSTENSI = [
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.csv', '.ppt', '.pptx', '.txt', '.odt', '.ods', '.odp', '.rtf',
  '.zip', '.rar', '.7z',
  '.jpg', '.jpeg', '.jfif', '.png', '.webp', '.gif',
  '.psd', '.ai', '.cdr', '.fig', '.xd', '.sketch', '.eps',
  '.mp4', '.mp3', '.wav',
];

const MIME_PRATINJAU: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', jfif: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
  mp4: 'video/mp4', mp3: 'audio/mpeg', wav: 'audio/wav',
  txt: 'text/plain; charset=utf-8', csv: 'text/plain; charset=utf-8',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const storage = diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(DIR_BERKAS_PENTING, { recursive: true });
    cb(null, DIR_BERKAS_PENTING);
  },
  filename: (_req, file, cb) => {
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${extname(file.originalname).toLowerCase()}`);
  },
});

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('berkas-penting')
export class BerkasPentingController {
  constructor(private readonly service: BerkasPentingService) {}

  @Roles(Role.ADMIN, Role.GURU, Role.SISWA)
  @Get()
  daftar(@Request() req: any, @Query('folderId') folderId?: string, @Query('q') q?: string) {
    return this.service.daftar(req.user, folderId || undefined, q);
  }

  @Roles(Role.ADMIN, Role.GURU, Role.SISWA)
  @Get('ringkasan')
  ringkasan(@Request() req: any) {
    return this.service.ringkasan(req.user);
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Post('folder')
  buatFolder(@Request() req: any, @Body() body: { nama?: unknown; parentId?: string; pengumpulan?: unknown; jenisPengumpulan?: unknown; batas?: unknown }) {
    return this.service.buatFolder(req.user, body ?? {});
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Patch('folder/:id')
  ubahFolder(@Request() req: any, @Param('id') id: string, @Body() body: { nama?: unknown; pengumpulan?: unknown; jenisPengumpulan?: unknown; batas?: unknown }) {
    return this.service.ubahFolder(req.user, id, body ?? {});
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Delete('folder/:id')
  hapusFolder(@Request() req: any, @Param('id') id: string) {
    return this.service.hapusFolder(req.user, id);
  }

  @Roles(Role.ADMIN, Role.GURU, Role.SISWA)
  @Post('link')
  kirimLink(@Request() req: any, @Body() body: { folderId?: unknown; url?: unknown; nama?: unknown }) {
    return this.service.kirimLink(req.user, body ?? {});
  }

  @Roles(Role.ADMIN, Role.GURU, Role.SISWA)
  @Post()
  @UseInterceptors(FilesInterceptor('berkas', 20, {
    storage,
    limits: { fileSize: 100 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const ext = extname(file.originalname).toLowerCase();
      if (!EKSTENSI.includes(ext)) cb(new BadRequestException(`Tipe berkas tidak didukung: ${ext || file.mimetype}`), false);
      else cb(null, true);
    },
  }))
  unggah(@UploadedFiles() files: Express.Multer.File[], @Body('folderId') folderId: string, @Request() req: any) {
    return this.service.unggah(req.user, files, folderId);
  }

  @Roles(Role.ADMIN, Role.GURU, Role.SISWA)
  @Get(':id/unduh')
  async unduh(@Request() req: any, @Param('id') id: string, @Res() res: Response) {
    const b = await this.service.ambilUntukUnduh(req.user, id);
    const ascii = b.nama.replace(/[^\x20-\x7E]+/g, '_').replace(/"/g, '');
    res.set({
      'Content-Type': b.mime || 'application/octet-stream',
      'Content-Length': String(fs.statSync(b.lokasi).size),
      'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(b.nama)}`,
      'X-Content-Type-Options': 'nosniff',
    });
    fs.createReadStream(b.lokasi).pipe(res);
  }

  @Roles(Role.ADMIN, Role.GURU, Role.SISWA)
  @Get(':id/lihat')
  async lihat(@Request() req: any, @Param('id') id: string, @Res() res: Response) {
    const b = await this.service.ambilUntukUnduh(req.user, id, false);
    const ascii = b.nama.replace(/[^\x20-\x7E]+/g, '_').replace(/"/g, '');
    res.set({
      'Content-Type': MIME_PRATINJAU[b.ext] ?? 'application/octet-stream',
      'Content-Length': String(fs.statSync(b.lokasi).size),
      'Content-Disposition': `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(b.nama)}`,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "sandbox; default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'",
      'Cache-Control': 'private, max-age=300',
    });
    fs.createReadStream(b.lokasi).pipe(res);
  }

  @Roles(Role.ADMIN, Role.GURU, Role.SISWA)
  @Patch(':id')
  ubah(@Request() req: any, @Param('id') id: string, @Body('nama') nama: string) {
    return this.service.ubahBerkas(req.user, id, nama);
  }

  @Roles(Role.ADMIN, Role.GURU, Role.SISWA)
  @Delete(':id')
  hapus(@Request() req: any, @Param('id') id: string) {
    return this.service.hapusBerkas(req.user, id);
  }
}
