import { IsBoolean, IsInt, IsOptional, IsUrl, Max, Min, ValidateIf } from 'class-validator';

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

  @ValidateIf((o) => o.ukkDriveLink !== undefined && o.ukkDriveLink !== null && o.ukkDriveLink !== '')
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @IsOptional()
  ukkDriveLink?: string | null;
}
