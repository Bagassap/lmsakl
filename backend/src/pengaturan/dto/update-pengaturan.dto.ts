import { IsBoolean, IsISO8601, IsInt, IsOptional, IsUrl, Matches, Max, Min, ValidateIf } from 'class-validator';

const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

export class UpdatePengaturanDto {
  @IsBoolean()
  @IsOptional()
  magangAktif?: boolean;

  @IsBoolean()
  @IsOptional()
  ukkAktif?: boolean;

  @IsBoolean()
  @IsOptional()
  absensiHarianXIIAktif?: boolean;

  @IsBoolean()
  @IsOptional()
  dokumentasiBebas?: boolean;

  @IsInt()
  @Min(0)
  @Max(1439)
  @IsOptional()
  dokumentasiMulai?: number;

  @IsInt()
  @Min(0)
  @Max(1439)
  @IsOptional()
  dokumentasiSelesai?: number;

  @IsInt()
  @Min(0)
  @Max(1439)
  @IsOptional()
  pklHadirMulai?: number;

  @IsInt()
  @Min(0)
  @Max(1439)
  @IsOptional()
  pklHadirSelesai?: number;

  @IsInt()
  @Min(0)
  @Max(1439)
  @IsOptional()
  pklPulangMulai?: number;

  @IsInt()
  @Min(0)
  @Max(1439)
  @IsOptional()
  pklPulangSelesai?: number;

  @ValidateIf((o) => o.ukkDriveLink !== undefined && o.ukkDriveLink !== null && o.ukkDriveLink !== '')
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @IsOptional()
  ukkDriveLink?: string | null;

  @ValidateIf((o) => o.magangDibuka !== undefined && o.magangDibuka !== null)
  @IsISO8601({ strict: true }, { message: 'Waktu menu dibuka tidak valid' })
  @IsOptional()
  magangDibuka?: string | null;

  @ValidateIf((o) => o.magangMulai !== undefined && o.magangMulai !== null)
  @Matches(TANGGAL, { message: 'Tanggal mulai tidak valid' })
  @IsOptional()
  magangMulai?: string | null;

  @ValidateIf((o) => o.magangSelesai !== undefined && o.magangSelesai !== null)
  @Matches(TANGGAL, { message: 'Tanggal selesai tidak valid' })
  @IsOptional()
  magangSelesai?: string | null;

  @ValidateIf((o) => o.ukkDibuka !== undefined && o.ukkDibuka !== null)
  @IsISO8601({ strict: true }, { message: 'Waktu menu dibuka tidak valid' })
  @IsOptional()
  ukkDibuka?: string | null;

  @ValidateIf((o) => o.ukkMulai !== undefined && o.ukkMulai !== null)
  @Matches(TANGGAL, { message: 'Tanggal mulai tidak valid' })
  @IsOptional()
  ukkMulai?: string | null;

  @ValidateIf((o) => o.ukkSelesai !== undefined && o.ukkSelesai !== null)
  @Matches(TANGGAL, { message: 'Tanggal selesai tidak valid' })
  @IsOptional()
  ukkSelesai?: string | null;
}
