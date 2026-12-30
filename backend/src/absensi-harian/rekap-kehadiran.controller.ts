import { Controller, Get, Query, Request, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../../generated/prisma/client';
import { RekapKehadiranService } from './rekap-kehadiran.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.GURU)
@Controller('rekap-kehadiran')
export class RekapKehadiranController {
  constructor(private readonly service: RekapKehadiranService) {}

  @Get('kelas')
  kelas(@Request() req: any) {
    return this.service.kelasTersedia(req.user);
  }

  @Get()
  rekap(@Request() req: any, @Query('kelasId') kelasId?: string, @Query('dari') dari?: string, @Query('sampai') sampai?: string) {
    return this.service.rekap(req.user, kelasId, dari, sampai);
  }

  @Get('excel')
  async excel(@Request() req: any, @Res() res: Response, @Query('kelasId') kelasId?: string, @Query('dari') dari?: string,
    @Query('sampai') sampai?: string, @Query('batas') batas?: string) {
    const b = Number(batas);
    const { buffer, kelas } = await this.service.excel(req.user, kelasId, dari, sampai, b > 0 && b <= 100 ? b : 80);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="Rekap_Kehadiran_${kelas.replace(/[^a-zA-Z0-9]+/g, '_')}.xlsx"`,
      'Content-Length': buffer.length,
      'Cache-Control': 'no-store',
    });
    res.send(buffer);
  }

  @Get('pdf')
  async pdf(@Request() req: any, @Res() res: Response, @Query('kelasId') kelasId?: string, @Query('dari') dari?: string,
    @Query('sampai') sampai?: string, @Query('batas') batas?: string) {
    const b = Number(batas);
    const { buffer, kelas } = await this.service.pdf(req.user, kelasId, dari, sampai, b > 0 && b <= 100 ? b : 80);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="Rekap_Kehadiran_${kelas.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf"`,
      'Content-Length': buffer.length,
      'Cache-Control': 'no-store',
    });
    res.send(buffer);
  }
}
