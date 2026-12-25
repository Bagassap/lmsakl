import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SuperAdminGuard } from '../auth/guards/super-admin.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../../generated/prisma/client';
import { LogAktivitasService } from './log-aktivitas.service';

@UseGuards(JwtAuthGuard, RolesGuard, SuperAdminGuard)
@Roles(Role.ADMIN)
@Controller('log-aktivitas')
export class LogAktivitasController {
  constructor(private readonly service: LogAktivitasService) {}

  @Get()
  daftar(@Query() q: Record<string, string>) {
    return this.service.daftar(q);
  }
}
