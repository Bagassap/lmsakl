import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { LogAktivitasController } from './log-aktivitas.controller';
import { LogAktivitasService } from './log-aktivitas.service';
import { LogAktivitasInterceptor } from './log-aktivitas.interceptor';

@Global()
@Module({
  controllers: [LogAktivitasController],
  providers: [LogAktivitasService, { provide: APP_INTERCEPTOR, useClass: LogAktivitasInterceptor }],
  exports: [LogAktivitasService],
})
export class LogAktivitasModule {}
