import { Body, Controller, Delete, Get, Param, Post, Put, Query, Request, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../../generated/prisma/client';
import { PenilaianPklService } from './penilaian-pkl.service';
import { PenilaianUjiPklService } from './penilaian-uji-pkl.service';
import { PenilaianPklPdfService } from './penilaian-pkl-pdf.service';
import { PenilaianPklSertifikatService } from './penilaian-pkl-sertifikat.service';

function kirimPdf(res: Response, buffer: Buffer, nama: string) {
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${nama}"`,
    'Content-Length': buffer.length,
  });
  res.send(buffer);
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('magang/penilaian')
export class PenilaianPklController {
  constructor(
    private readonly service: PenilaianPklService,
    private readonly uji: PenilaianUjiPklService,
    private readonly pdf: PenilaianPklPdfService,
    private readonly sertifikat: PenilaianPklSertifikatService,
  ) {}

  private async tp(req: any, tp: unknown) {
    return this.service.tpAktif({ id: req.user.id, role: req.user.role }, tp);
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Get('tahun')
  async tahun(@Request() req: any) {
    const u = { id: req.user.id, role: req.user.role };
    const daftar = await this.service.daftarTp(u);
    return { daftar, aktif: daftar[0] ?? (await this.service.tpAktif(u)) };
  }

  /** Mode penilaian: DUDI (Lembar Penilaian DU/DI saja) atau LAPOR_DIRI_DUDI (Lapor Diri + DU/DI). */
  @Roles(Role.ADMIN, Role.GURU)
  @Get('mode')
  async mode() {
    return { mode: await this.uji.mode() };
  }

  @Roles(Role.ADMIN)
  @Put('mode')
  simpanMode(@Body('mode') mode: unknown) {
    return this.uji.simpanMode(mode);
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Get('komponen')
  komponen() {
    return this.uji.komponen();
  }

  @Roles(Role.ADMIN)
  @Put('komponen')
  simpanKomponen(@Body('komponen') komponen: unknown) {
    return this.uji.simpanKomponen(komponen);
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Get('uji/:komponen')
  daftarUji(@Request() req: any, @Param('komponen') komponen: string, @Query('tp') tp: string) {
    return this.uji.daftarUji({ id: req.user.id, role: req.user.role }, komponen, tp);
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Put('uji/:komponen')
  simpanUji(@Request() req: any, @Param('komponen') komponen: string, @Query('tp') tp: string, @Body() body: any) {
    return this.uji.simpanUji({ id: req.user.id, role: req.user.role }, komponen, body, tp);
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Get('rekap')
  rekap(@Request() req: any, @Query('tp') tp: string) {
    return this.uji.rekap({ id: req.user.id, role: req.user.role }, tp);
  }

  /** Struktur Lembar Penilaian PKL AKL (4 elemen, 12 aspek) — tetap, mengikuti format sekolah. */
  @Roles(Role.ADMIN, Role.GURU)
  @Get('aspek')
  aspek() {
    return this.service.aspek();
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Get('export-excel')
  async exportExcel(@Request() req: any, @Query('tp') tp: string, @Res() res: Response) {
    const { buffer, tahun } = await this.uji.excel({ id: req.user.id, role: req.user.role }, tp);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="Penilaian_PKL_${tahun}.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Get('instansi')
  async daftarInstansi(@Request() req: any, @Query('tp') tp: string) {
    return this.service.daftarInstansi({ id: req.user.id, role: req.user.role }, await this.tp(req, tp));
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Get('instansi/:id')
  async detail(@Request() req: any, @Param('id') id: string, @Query('tp') tp: string) {
    return this.service.detailInstansi({ id: req.user.id, role: req.user.role }, id, await this.tp(req, tp));
  }

  /** PDF Lembar Penilaian PKL: satu halaman per siswa; `penempatanId` untuk satu siswa saja. */
  @Roles(Role.ADMIN, Role.GURU)
  @Get('instansi/:id/pdf')
  async lembarPdf(@Request() req: any, @Param('id') id: string, @Query('tp') tp: string, @Query('penempatanId') penempatanId: string, @Res() res: Response) {
    const u = { id: req.user.id, role: req.user.role };
    const { buffer, nama } = await this.pdf.lembar(u, id, await this.tp(req, tp), penempatanId || undefined);
    kirimPdf(res, buffer, nama);
  }

  /** Sertifikat PKL (sertifikat + daftar nilai) untuk siswa yang penilaiannya lengkap. */
  @Roles(Role.ADMIN, Role.GURU)
  @Get('instansi/:id/sertifikat')
  async sertifikatPdf(@Request() req: any, @Param('id') id: string, @Query('tp') tp: string, @Query('penempatanId') penempatanId: string, @Res() res: Response) {
    const u = { id: req.user.id, role: req.user.role };
    const { buffer, nama } = await this.sertifikat.instansi(u, id, await this.tp(req, tp), penempatanId || undefined);
    kirimPdf(res, buffer, nama);
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Put('instansi/:id')
  async simpan(@Request() req: any, @Param('id') id: string, @Query('tp') tp: string, @Body() body: any) {
    return this.service.simpan({ id: req.user.id, role: req.user.role }, id, body, await this.tp(req, tp));
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Post('instansi/:id/link')
  buatLink(@Request() req: any, @Param('id') id: string, @Body('baru') baru: boolean) {
    return this.service.buatLink({ id: req.user.id, role: req.user.role }, id, !!baru);
  }

  @Roles(Role.ADMIN, Role.GURU)
  @Delete('instansi/:id/link')
  hapusLink(@Request() req: any, @Param('id') id: string) {
    return this.service.hapusLink({ id: req.user.id, role: req.user.role }, id);
  }
}

/** Nilai PKL milik siswa yang login, serta unduhan Lembar Penilaian dan Sertifikat miliknya sendiri. */
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SISWA)
@Controller('magang/penilaian-saya')
export class PenilaianPklSiswaController {
  constructor(
    private readonly uji: PenilaianUjiPklService,
    private readonly pdf: PenilaianPklPdfService,
    private readonly sertifikat: PenilaianPklSertifikatService,
  ) {}

  @Get()
  nilai(@Request() req: any) {
    return this.uji.nilaiSaya(req.user.id);
  }

  @Get(':penempatanId/lembar')
  async lembar(@Request() req: any, @Param('penempatanId') penempatanId: string, @Res() res: Response) {
    const { buffer, nama } = await this.pdf.lembarSaya(req.user.id, penempatanId);
    kirimPdf(res, buffer, nama);
  }

  @Get(':penempatanId/sertifikat')
  async sertifikatSaya(@Request() req: any, @Param('penempatanId') penempatanId: string, @Res() res: Response) {
    const { buffer, nama } = await this.sertifikat.saya(req.user.id, penempatanId);
    kirimPdf(res, buffer, nama);
  }
}

@Controller('publik/penilaian-pkl')
export class PenilaianPklPublikController {
  constructor(private readonly service: PenilaianPklService) {}

  @Get(':token')
  lihat(@Param('token') token: string) {
    return this.service.publik(token);
  }

  @Put(':token')
  simpan(@Param('token') token: string, @Body() body: any) {
    return this.service.simpanPublik(token, body);
  }
}
