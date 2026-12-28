import { IsString, IsOptional, IsArray, IsIn, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class AbsenSendiriMagangDto {
  @IsString()
  @IsOptional()
  @IsIn(['HADIR', 'PULANG', 'IZIN', 'SAKIT', 'LIBUR'])
  tipe?: 'HADIR' | 'PULANG' | 'IZIN' | 'SAKIT' | 'LIBUR';

  @IsString()
  @IsOptional()
  lokasi?: string;

  @IsString()
  @IsOptional()
  waktuAbsen?: string;

  @IsString()
  @IsOptional()
  ttd?: string;

  @IsString()
  @IsOptional()
  catatan?: string;

  @IsString()
  @IsOptional()
  shiftId?: string;
}

export class AbsenSusulanMagangDto {
  @IsString()
  susulanId!: string;

  @IsString()
  @IsIn(['HADIR', 'IZIN', 'SAKIT'])
  tipe!: 'HADIR' | 'IZIN' | 'SAKIT';

  @IsString()
  @IsOptional()
  lokasi?: string;

  @IsString()
  @IsOptional()
  ttd?: string;

  @IsString()
  @IsOptional()
  catatan?: string;
}

class AbsensiMagangItemDto {
  @IsString()
  siswaId!: string;

  @IsString()
  status!: string;
}

export class UpsertAbsensiMagangDto {
  @IsString()
  tempatMagangId!: string;

  @IsString()
  tanggal!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AbsensiMagangItemDto)
  absensi!: AbsensiMagangItemDto[];
}

export class KirimPengingatMagangDto {
  @IsString()
  @IsOptional()
  tempatMagangId?: string;

  @IsString()
  tanggal!: string;
}
