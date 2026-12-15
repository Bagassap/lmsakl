import { Controller, Get, Request, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { RekapLaporanPklService } from './rekap-laporan-pkl.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../../generated/prisma/client';
import { todayJakarta } from '../common/utils/jakarta-date.util';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('magang/rekap-laporan')
export class RekapLaporanPklController {
  constructor(private readonly service: RekapLaporanPklService) {}

  @Roles(Role.ADMIN, Role.GURU)
  @Get('export-excel')
  async exportExcel(@Request() req: any, @Res() res: Response) {
    const buffer = await this.service.excel(req.user.id, req.user.role);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="RekapPKL_${todayJakarta()}.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }
}
