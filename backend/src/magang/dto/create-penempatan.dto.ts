import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsBoolean, IsDateString, IsObject, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { Transform, Type } from 'class-transformer';

const Rapikan = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class TempatBaruDto {
  @Rapikan()
  @IsString()
  @IsNotEmpty()
  namaTempat!: string;

  @Rapikan()
  @IsString()
  @IsNotEmpty()
  namaPimpinan!: string;

  @Rapikan()
  @IsString()
  @IsNotEmpty()
  dukuh!: string;

  @Rapikan()
  @IsString()
  @IsNotEmpty()
  rt!: string;

  @Rapikan()
  @IsString()
  @IsNotEmpty()
  rw!: string;

  @Rapikan()
  @IsString()
  @IsNotEmpty()
  desa!: string;

  @Rapikan()
  @IsString()
  @IsNotEmpty()
  kecamatan!: string;

  @Rapikan()
  @IsString()
  @IsNotEmpty()
  kabupaten!: string;

  @Rapikan()
  @IsString()
  @Matches(/^(?=(?:\D*\d){8})[0-9+\s-]{8,20}$/)
  noWaUsaha!: string;
}

export class LengkapiInstansiDto {
  @Rapikan()
  @IsString()
  @IsNotEmpty({ message: 'Nama kepala instansi wajib diisi' })
  @MaxLength(150)
  namaPimpinan!: string;

  @Rapikan()
  @IsString()
  @IsNotEmpty({ message: 'Dukuh wajib diisi' })
  @MaxLength(100)
  dukuh!: string;

  @Rapikan()
  @IsString()
  @IsNotEmpty({ message: 'RT wajib diisi' })
  @MaxLength(5)
  rt!: string;

  @Rapikan()
  @IsString()
  @IsNotEmpty({ message: 'RW wajib diisi' })
  @MaxLength(5)
  rw!: string;

  @Rapikan()
  @IsString()
  @IsNotEmpty({ message: 'Desa wajib diisi' })
  @MaxLength(100)
  desa!: string;

  @Rapikan()
  @IsString()
  @IsNotEmpty({ message: 'Kecamatan wajib diisi' })
  @MaxLength(100)
  kecamatan!: string;

  @Rapikan()
  @IsString()
  @IsNotEmpty({ message: 'Kabupaten wajib diisi' })
  @MaxLength(100)
  kabupaten!: string;

  @Rapikan()
  @IsString()
  @Matches(/^(?=(?:\D*\d){8})[0-9+\s-]{8,20}$/, { message: 'Nomor WA instansi minimal 8 angka' })
  noWaUsaha!: string;
}

export class AjukanPenempatanDto {
  @IsString()
  @IsOptional()
  tempatMagangId?: string;

  @ValidateNested()
  @Type(() => TempatBaruDto)
  @IsOptional()
  tempatBaru?: TempatBaruDto;
}

export class TolakPenempatanDto {
  @IsString()
  @IsNotEmpty({ message: 'Alasan penolakan wajib diisi' })
  alasan!: string;
}

export class TetapkanGuruDto {
  @IsString()
  @IsOptional()
  guruPembimbingId?: string;

  @IsDateString()
  @IsOptional()
  tanggalMulai?: string;

  @IsDateString()
  @IsOptional()
  tanggalSelesai?: string;
}

export class VerifikasiInstansiDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  penempatanIds!: string[];

  @IsString()
  @IsOptional()
  guruPembimbingId?: string;
}

export class UpdatePenempatanDto {
  @IsString()
  @IsOptional()
  tempatMagangId?: string;

  @IsString()
  @IsOptional()
  guruPembimbingId?: string;

  @IsDateString()
  @IsOptional()
  tanggalMulai?: string;

  @IsDateString()
  @IsOptional()
  tanggalSelesai?: string;

  @IsString()
  @IsIn(['MENUNGGU', 'AKTIF', 'SELESAI', 'BATAL'])
  @IsOptional()
  status?: 'MENUNGGU' | 'AKTIF' | 'SELESAI' | 'BATAL';
}

export class AturJadwalPklDto {
  @IsString()
  @IsIn(['NORMAL', 'KHUSUS', 'BEBAS', 'POLA'])
  jadwalMode!: 'NORMAL' | 'KHUSUS' | 'BEBAS' | 'POLA';

  @IsOptional() @IsObject()
  polaShift?: Record<string, unknown>;

  @IsOptional() @IsBoolean()
  bolehPilihShift?: boolean;

  @IsOptional() @IsInt() @Min(0) @Max(1439)
  hadirMulai?: number;

  @IsOptional() @IsInt() @Min(1) @Max(1440)
  hadirSelesai?: number;

  @IsOptional() @IsInt() @Min(0) @Max(1439)
  pulangMulai?: number;

  @IsOptional() @IsInt() @Min(1) @Max(1440)
  pulangSelesai?: number;

  @Rapikan()
  @IsOptional() @IsString() @MaxLength(200)
  catatanJadwal?: string;
}

export class AturShiftTempatDto {
  @IsArray()
  @ArrayMaxSize(12)
  shifts!: Record<string, unknown>[];
}
