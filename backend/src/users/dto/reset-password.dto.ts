import { IsBoolean, IsOptional, IsString, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @IsString()
  @IsOptional()
  @MinLength(6, { message: 'Password baru minimal 6 karakter' })
  newPassword?: string;

  @IsBoolean()
  @IsOptional()
  bypassIdentityVerification?: boolean;
}
