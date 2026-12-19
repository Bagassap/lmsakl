import { Module } from '@nestjs/common';
import { TempatMagangController } from './tempat-magang.controller';
import { TempatMagangService } from './tempat-magang.service';
import { PenempatanController } from './penempatan.controller';
import { PenempatanService } from './penempatan.service';
import { AbsensiMagangController } from './absensi-magang.controller';
import { AbsensiMagangService } from './absensi-magang.service';
import { LaporDiriMagangController } from './lapor-diri-magang.controller';
import { LaporDiriMagangService } from './lapor-diri-magang.service';
import { LaporanAkhirMagangController } from './laporan-akhir-magang.controller';
import { LaporanAkhirMagangService } from './laporan-akhir-magang.service';
import { PendaftaranMagangController } from './pendaftaran-magang.controller';
import { PendaftaranMagangService } from './pendaftaran-magang.service';
import { SuratPermohonanService } from './surat-permohonan.service';
import { RekapPklExcelService } from './rekap-pkl-excel.service';
import { DokumentasiMagangController } from './dokumentasi-magang.controller';
import { DokumentasiMagangService } from './dokumentasi-magang.service';
import { DokumentasiMagangExportService } from './dokumentasi-magang-export.service';
import { RekapLaporanPklController } from './rekap-laporan-pkl.controller';
import { RekapLaporanPklService } from './rekap-laporan-pkl.service';
import { PenilaianPklController, PenilaianPklPublikController, PenilaianPklSiswaController } from './penilaian-pkl.controller';
import { PenilaianPklSertifikatService } from './penilaian-pkl-sertifikat.service';
import { PenilaianPklService } from './penilaian-pkl.service';
import { PenilaianUjiPklService } from './penilaian-uji-pkl.service';
import { PenilaianPklPdfService } from './penilaian-pkl-pdf.service';
import { NotificationModule } from '../notification/notification.module';
import { AbsensiHarianModule } from '../absensi-harian/absensi-harian.module';

@Module({
  imports: [NotificationModule, AbsensiHarianModule],
  controllers: [
    TempatMagangController,
    PendaftaranMagangController,
    PenempatanController,
    AbsensiMagangController,
    LaporDiriMagangController,
    LaporanAkhirMagangController,
    DokumentasiMagangController,
    RekapLaporanPklController,
    PenilaianPklController,
    PenilaianPklPublikController,
    PenilaianPklSiswaController,
  ],
  providers: [
    TempatMagangService,
    SuratPermohonanService,
    RekapPklExcelService,
    PendaftaranMagangService,
    PenempatanService,
    AbsensiMagangService,
    LaporDiriMagangService,
    LaporanAkhirMagangService,
    DokumentasiMagangService,
    DokumentasiMagangExportService,
    RekapLaporanPklService,
    PenilaianPklService,
    PenilaianUjiPklService,
    PenilaianPklPdfService,
    PenilaianPklSertifikatService,
  ],
})
export class MagangModule {}
