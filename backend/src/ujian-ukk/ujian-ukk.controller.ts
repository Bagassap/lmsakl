import {
  Controller, Get, Post, Put, Delete, Param, Body, Query,
  UseGuards, Request, Res, UseInterceptors, UploadedFile, BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import * as fs from 'fs';
import type { Response } from 'express';
import archiver from 'archiver';
import { UjianUkkService } from './ujian-ukk.service';
import { jenisArsip, daftarArsip, bacaEntri, jenisTayang } from './arsip.util';
import { UjianUkkExcelService } from './ujian-ukk-excel.service';
import { LinkSpreadsheetService } from './link-spreadsheet.service';
import { CreateTahapanDto } from './dto/create-tahapan.dto';
import { CreateSoalDto } from './dto/create-soal.dto';
import { SubmitProjectDto } from './dto/submit-project.dto';
import { CreateDiskusiDto } from './dto/create-diskusi.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { documentUploadOptions } from '../common/upload/file-filters';
import { Role } from '../../generated/prisma/client';

const soalStorage = diskStorage({
  destination: (_req, _file, cb) => {
    const dir = join(process.cwd(), 'uploads', 'ukk-soal');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + extname(file.originalname));
  },
});

const submitStorage = diskStorage({
  destination: (_req, _file, cb) => {
    const dir = join(process.cwd(), 'uploads', 'ukk-submisi');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + extname(file.originalname));
  },
});

@UseGuards(JwtAuthGuard)
@Controller('ujian-ukk')
export class UjianUkkController {
  constructor(
    private readonly service: UjianUkkService,
    private readonly excelService: UjianUkkExcelService,
    private readonly linkService: LinkSpreadsheetService,
  ) {}

  @Get('tahapan')
  findAllTahapan() { return this.service.findAllTahapan(); }

  @Get('tahapan/saya')
  findTahapanSaya(@Request() req: any) { return this.service.findTahapanSaya(req.user.sub); }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @Post('tahapan')
  createTahapan(@Body() dto: CreateTahapanDto) { return this.service.createTahapan(dto); }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @Put('tahapan/:id')
  updateTahapan(@Param('id') id: string, @Body() dto: Partial<CreateTahapanDto>) {
    return this.service.updateTahapan(id, dto);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @Delete('tahapan/:id')
  deleteTahapan(@Param('id') id: string) { return this.service.deleteTahapan(id); }

  @Get('soal')
  findAllSoal() { return this.service.findAllSoal(); }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.GURU)
  @Post('soal')
  @UseInterceptors(FileInterceptor('file', { storage: soalStorage, ...documentUploadOptions }))
  createSoal(@Body() dto: CreateSoalDto, @UploadedFile() file?: Express.Multer.File) {
    const { driveUrl, ...soalDto } = dto;
    if (!file && !driveUrl?.trim()) {
      throw new BadRequestException('File atau link Google Drive wajib diisi');
    }
    const fileUrl  = file ? `/uploads/ukk-soal/${file.filename}` : (driveUrl ?? '');
    const fileName = file ? file.originalname : 'Google Drive';
    return this.service.createSoal(soalDto, fileUrl, fileName);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.GURU)
  @Delete('soal/:id')
  deleteSoal(@Param('id') id: string) { return this.service.deleteSoal(id); }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.GURU)
  @Get('submisi')
  findAllSubmisi() { return this.service.findAllSubmisi(); }

  @UseGuards(RolesGuard)
  @Roles(Role.SISWA)
  @Get('submisi/saya')
  findMySubmisi(@Request() req: any) { return this.service.findMySubmisi(req.user.id); }

  @UseGuards(RolesGuard)
  @Roles(Role.SISWA)
  @Post('submisi')
  @UseInterceptors(FileInterceptor('file', { storage: submitStorage, ...documentUploadOptions }))
  async submitProject(
    @Request() req: any,
    @Body() dto: SubmitProjectDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const linkSpreadsheet = await this.linkService.linkUntukSubmit(req.user.id, dto.tahapanId);
    if (linkSpreadsheet) {
      if (file) fs.unlink(file.path, () => undefined);
      return this.service.submitProject(req.user.id, dto, linkSpreadsheet, 'Google Spreadsheet');
    }

    const fileUrl  = file ? `/uploads/ukk-submisi/${file.filename}` : (dto.driveUrl ?? '').trim();
    const fileName = file ? file.originalname : 'Google Drive';

    if (!file) {
      if (!fileUrl) throw new BadRequestException('Link Google Drive wajib diisi');
      if (!/^https:\/\/(drive|docs)\.google\.com\//.test(fileUrl)) {
        throw new BadRequestException('Link harus dari Google Drive (drive.google.com atau docs.google.com)');
      }
    }

    return this.service.submitProject(req.user.id, dto, fileUrl, fileName, file?.path);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.GURU)
  @Put('submisi/:id/status')
  updateStatus(@Param('id') id: string, @Body('status') status: 'TERKIRIM' | 'DITERIMA' | 'REVISI', @Body('pesanRevisi') pesanRevisi?: string) {
    return this.service.updateStatusSubmisi(id, status, pesanRevisi);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.GURU)
  @Get('peserta-xii')
  pesertaKelasXII() { return this.service.pesertaKelasXII(); }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.GURU)
  @Get('submisi/unduh-semua')
  async unduhSemua(
    @Query('tahapanId') tahapanId: string | undefined,
    @Query('kelasId') kelasId: string | undefined,
    @Res() res: Response,
  ) {
    const rows = await this.service.submisiUntukZip({ tahapanId: tahapanId || undefined, kelasId: kelasId || undefined });
    const bersih = (s: string) => s.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'tanpa-nama';
    const judul = rows[0]?.tahapan?.judul && tahapanId ? bersih(rows[0].tahapan.judul) : 'Semua Task';
    res.set({
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="Asset UKK - ${judul}.zip"`,
    });
    const arsip = archiver('zip', { zlib: { level: 5 } });
    arsip.on('error', () => res.end());
    arsip.pipe(res);

    const dipakai = new Set<string>();
    const tautan: string[] = [];
    for (const r of rows) {
      const kelas = bersih(r.siswa?.kelas?.nama ?? 'Tanpa Kelas');
      const nama = bersih(r.siswa?.nama ?? 'Siswa');
      const task = bersih(r.tahapan?.judul ?? 'Task');
      if (r.fileUrl.startsWith('/uploads/')) {
        const path = join(process.cwd(), r.fileUrl);
        if (!fs.existsSync(path)) { tautan.push(`${kelas} | ${nama} | berkas tidak ditemukan di server`); continue; }
        const ext = extname(r.fileName || r.fileUrl);
        let dalam = `${kelas}/${nama} - ${task}${ext}`;
        for (let i = 2; dipakai.has(dalam); i++) dalam = `${kelas}/${nama} - ${task} (${i})${ext}`;
        dipakai.add(dalam);
        arsip.file(path, { name: dalam });
      } else {
        tautan.push(`${kelas} | ${nama} | ${task} | ${r.fileUrl}`);
      }
    }
    if (tautan.length) arsip.append(tautan.join('\n'), { name: 'Link Google Drive & catatan.txt' });
    await arsip.finalize();
  }

  private async arsipSubmisi(id: string) {
    const row = await this.service.findSubmisiById(id);
    const jenis = jenisArsip(row.fileName || row.fileUrl);
    if (!row.fileUrl.startsWith('/uploads/') || !jenis) throw new BadRequestException('Pengumpulan ini bukan arsip ZIP/RAR yang diunggah');
    const abs = join(process.cwd(), row.fileUrl);
    if (!fs.existsSync(abs)) throw new BadRequestException('Berkas tidak ditemukan di server');
    return { abs, jenis, nama: row.fileName };
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.GURU)
  @Get('submisi/:id/isi')
  async isiArsip(@Param('id') id: string) {
    const { abs, jenis, nama } = await this.arsipSubmisi(id);
    return { nama, jenis, entri: (await daftarArsip(abs, jenis)).sort((a, b) => a.path.localeCompare(b.path)) };
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.GURU)
  @Get('submisi/:id/isi/berkas')
  async berkasArsip(@Param('id') id: string, @Query('path') path: string, @Res() res: Response) {
    if (!path) throw new BadRequestException('path wajib diisi');
    const { abs, jenis } = await this.arsipSubmisi(id);
    const tayang = jenisTayang(path);
    if (!tayang) throw new BadRequestException('Jenis berkas ini tidak bisa dilihat langsung');
    const data = await bacaEntri(abs, jenis, path);
    res.set({
      'Content-Type': tayang.tipe,
      'Content-Disposition': 'inline',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'",
      'Cache-Control': 'no-store',
      'Content-Length': data.length,
    });
    res.send(data);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.GURU)
  @Get('submisi/export-excel')
  async exportSubmisiExcel(@Res() res: Response) {
    const groups = await this.service.getSubmisiForExport();
    const buffer = await this.excelService.build(groups);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="Rekap_Submisi_UKK.xlsx"',
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.SISWA)
  @Get('link-spreadsheet/saya')
  linkSpreadsheetSaya(@Request() req: any) { return this.linkService.milikSaya(req.user.id); }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.GURU)
  @Get('tahapan/:id/link-spreadsheet')
  daftarLinkSpreadsheet(@Param('id') id: string) { return this.linkService.daftar(id); }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @Get('tahapan/:id/link-spreadsheet/template')
  async templateLinkSpreadsheet(@Param('id') id: string, @Res() res: Response) {
    const { buffer, namaFile } = await this.linkService.template(id);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${namaFile}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @Post('tahapan/:id/link-spreadsheet/impor')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  imporLinkSpreadsheet(@Param('id') id: string, @UploadedFile() file?: Express.Multer.File) {
    return this.linkService.impor(id, file?.buffer);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @Put('tahapan/:id/link-spreadsheet/:siswaId')
  simpanLinkSpreadsheet(@Param('id') id: string, @Param('siswaId') siswaId: string, @Body('url') url?: string) {
    return this.linkService.simpan(id, siswaId, url);
  }

  @Get('diskusi')
  findAllDiskusi() { return this.service.findAllDiskusi(); }

  @Post('diskusi')
  createDiskusi(@Request() req: any, @Body() dto: CreateDiskusiDto) {
    return this.service.createDiskusi(req.user.id, dto);
  }

  @Delete('diskusi/:id')
  deleteDiskusi(@Request() req: any, @Param('id') id: string) {
    return this.service.deleteDiskusi(id, req.user.id, req.user.role);
  }
}
