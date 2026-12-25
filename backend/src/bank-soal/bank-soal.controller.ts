import { Body, Controller, Delete, Get, Param, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../../generated/prisma/client';
import { BankSoalService } from './bank-soal.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.GURU)
@Controller('bank-soal')
export class BankSoalController {
  constructor(private readonly service: BankSoalService) {}

  @Get('mapel')
  mapel(@Request() req: any) {
    return this.service.mapel(req.user);
  }

  @Get()
  daftar(@Request() req: any, @Query('mapel') mapel?: string, @Query('cari') cari?: string, @Query('jenis') jenis?: string) {
    return this.service.daftar(req.user, mapel, cari, jenis);
  }

  @Post()
  tambah(@Request() req: any, @Body('mapel') mapel: unknown, @Body('soal') soal: unknown) {
    return this.service.tambah(req.user, mapel, soal);
  }

  @Put(':id')
  ubah(@Request() req: any, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.service.ubah(req.user, id, body);
  }

  @Delete(':id')
  hapus(@Request() req: any, @Param('id') id: string) {
    return this.service.hapus(req.user, id);
  }
}
