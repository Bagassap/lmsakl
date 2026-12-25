import { Module } from '@nestjs/common';
import { AbsensiHarianController } from './absensi-harian.controller';
import { AbsensiHarianService } from './absensi-harian.service';
import { AbsensiHarianPdfService } from './absensi-harian-pdf.service';
import { AbsensiHarianExcelService } from './absensi-harian-excel.service';
import { AbsensiHarianRetensiService } from './absensi-harian-retensi.service';
import { RekapKehadiranController } from './rekap-kehadiran.controller';
import { RekapKehadiranService } from './rekap-kehadiran.service';
import { KelasModule } from '../kelas/kelas.module';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [KelasModule, NotificationModule],
  controllers: [AbsensiHarianController, RekapKehadiranController],
  providers: [AbsensiHarianService, AbsensiHarianPdfService, AbsensiHarianExcelService, AbsensiHarianRetensiService, RekapKehadiranService],
  exports: [AbsensiHarianPdfService, AbsensiHarianExcelService],
})
export class AbsensiHarianModule {}
