import { IsString, IsOptional, IsUrl } from 'class-validator';

export class SubmitProjectDto {
  @IsString()
  @IsOptional()
  soalId?: string;

  @IsString()
  tahapanId: string;

  @IsString()
  @IsOptional()
  catatan?: string;

  @IsString()
  @IsOptional()
  driveUrl?: string;
}
