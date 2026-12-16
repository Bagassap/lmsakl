import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { Role, StatusPasswordReset } from '../../generated/prisma/client';
import { SUPER_ADMIN_LOGIN_ID } from '../auth/guards/super-admin.guard';
import { enkripsiPassword, dekripsiPassword } from '../common/password-vault';
import * as bcrypt from 'bcrypt';

const SALT_ROUNDS = 10;

const ROLE_DASHBOARD: Record<string, string> = {
  ADMIN: '/admin/dashboard',
  GURU: '/guru/dashboard',
  SISWA: '/siswa/dashboard',
};

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async resetPassword(
    admin: { loginId?: string | null },
    id: string,
    dto: ResetPasswordDto,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { siswa: true },
    });
    if (!user) throw new NotFoundException('User tidak ditemukan');

    if (user.role !== Role.SISWA && admin.loginId !== SUPER_ADMIN_LOGIN_ID) {
      throw new ForbiddenException('Hanya super admin yang dapat mereset password akun ini');
    }

    let newPassword: string;
    if (user.role === Role.SISWA) {
      if (!user.siswa) throw new NotFoundException('Data siswa tidak ditemukan');
      newPassword = user.siswa.nis;
    } else {
      if (!dto.newPassword) {
        throw new BadRequestException('Password baru wajib diisi');
      }
      newPassword = dto.newPassword;
    }

    const hashed = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await this.prisma.user.update({
      where: { id },
      data: {
        password: hashed,
        mustChangePassword: true,
        ...(user.role === Role.SISWA || user.role === Role.GURU ? { passwordTampil: enkripsiPassword(newPassword) } : {}),
        ...(dto.bypassIdentityVerification ? { bypassIdentityVerification: true } : {}),
      },
    });

    return {
      message: `Password ${user.nama} berhasil direset${user.role === Role.SISWA ? ' ke NIS' : ''}`,
    };
  }

  async lihatPasswordSiswa(userId: string, actor: { id: string; role: string }) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, nama: true, role: true, password: true, passwordTampil: true, mustChangePassword: true, siswa: { select: { nis: true, kelasId: true } } },
    });
    if (!user || user.role !== Role.SISWA || !user.siswa) throw new NotFoundException('Siswa tidak ditemukan');
    if (actor.role === Role.GURU) {
      const wali = await this.prisma.kelas.findFirst({ where: { id: user.siswa.kelasId, waliKelasGuru: { userId: actor.id } }, select: { id: true } });
      if (!wali) throw new ForbiddenException('Hanya wali kelas yang dapat melihat password siswa kelasnya');
    }

    let password = user.passwordTampil ? dekripsiPassword(user.passwordTampil) : null;
    if (!password && (await bcrypt.compare(user.siswa.nis, user.password))) {
      password = user.siswa.nis;
      await this.prisma.user.update({ where: { id: user.id }, data: { passwordTampil: enkripsiPassword(password) } });
    }
    return {
      nama: user.nama,
      nis: user.siswa.nis,
      password,
      masihAwal: user.mustChangePassword,
      pesan: password ? null : 'Password siswa ini belum tersimpan (diganti sebelum fitur ini ada). Reset sekali, setelah itu akan terlihat.',
    };
  }

  async lihatPasswordGuru(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { nama: true, role: true, loginId: true, passwordTampil: true, mustChangePassword: true },
    });
    if (!user || user.role !== Role.GURU) throw new NotFoundException('Guru tidak ditemukan');
    const password = user.passwordTampil ? dekripsiPassword(user.passwordTampil) : null;
    return {
      nama: user.nama,
      nis: user.loginId ?? '',
      password,
      masihAwal: user.mustChangePassword,
      pesan: password ? null : 'Password guru ini belum tersimpan. Akan terlihat setelah guru login sekali, mengganti password, atau direset.',
    };
  }

  findAdminList() {
    return this.prisma.user.findMany({
      where: { role: Role.ADMIN },
      select: { id: true, nama: true, loginId: true, isActive: true, mustChangePassword: true, fotoProfil: true, updatedAt: true },
      orderBy: { nama: 'asc' },
    });
  }

  async createAccount(dto: CreateUserDto) {
    try {
      if (dto.role === Role.SISWA) {
        const hashed = await bcrypt.hash(dto.nis!, SALT_ROUNDS);
        const user = await this.prisma.user.create({
          data: {
            nama: dto.nama,
            password: hashed,
            passwordTampil: enkripsiPassword(dto.nis!),
            role: Role.SISWA,
            mustChangePassword: true,
            siswa: {
              create: {
                nis: dto.nis!,
                nama: dto.nama,
                kelasId: dto.kelasId!,
                jurusan: dto.jurusan!,
                angkatan: dto.angkatan!,
                jenisKelamin: dto.jenisKelamin,
              },
            },
          },
          select: { id: true, nama: true, role: true, siswa: { select: { nis: true } } },
        });
        return { message: `Akun siswa ${user.nama} berhasil dibuat`, id: user.id, loginId: user.siswa?.nis };
      }

      const existing = await this.prisma.user.findFirst({ where: { loginId: dto.loginId } });
      if (existing) throw new ConflictException('Login ID sudah digunakan akun lain');

      const hashed = await bcrypt.hash(dto.password!, SALT_ROUNDS);
      const user = await this.prisma.user.create({
        data: {
          nama: dto.nama,
          loginId: dto.loginId,
          password: hashed,
          ...(dto.role === 'GURU' ? { passwordTampil: enkripsiPassword(dto.password!) } : {}),
          role: dto.role === 'GURU' ? Role.GURU : Role.ADMIN,
          mustChangePassword: true,
          ...(dto.role === 'GURU' ? { guru: { create: { nip: dto.nip || undefined, noWa: dto.noWa } } } : {}),
        },
        select: { id: true, nama: true, role: true, loginId: true },
      });
      return { message: `Akun ${dto.role === 'GURU' ? 'guru' : 'admin'} ${user.nama} berhasil dibuat`, id: user.id, loginId: user.loginId };
    } catch (err) {
      if (err instanceof ConflictException) throw err;
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException('NIS/Login ID sudah digunakan akun lain');
      }
      throw err;
    }
  }

  async findPasswordStatus() {
    return this.prisma.user.findMany({
      where: {
        role: { in: [Role.SISWA, Role.GURU] },
      },
      select: {
        id: true,
        nama: true,
        role: true,
        loginId: true,
        mustChangePassword: true,
        updatedAt: true,
        fotoProfil: true,
        siswa: { select: { nis: true, kelas: { select: { nama: true } } } },
        guru: { select: { nip: true } },
      },
      orderBy: [{ role: 'asc' }, { nama: 'asc' }],
    });
  }

  async findSiswaPasswordStatus(kelasId: string, page = 1, limit = 10) {
    if (!kelasId) throw new BadRequestException('kelasId wajib diisi');
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(1000, Math.max(1, limit));
    const skip = (safePage - 1) * safeLimit;

    const [items, total] = await Promise.all([
      this.prisma.siswa.findMany({
        where: { kelasId },
        select: {
          id: true,
          nis: true,
          nama: true,
          user: { select: { id: true, mustChangePassword: true, updatedAt: true, fotoProfil: true } },
        },
        orderBy: { nama: 'asc' },
        skip,
        take: safeLimit,
      }),
      this.prisma.siswa.count({ where: { kelasId } }),
    ]);

    return {
      items,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    };
  }

  async findGuruList() {
    return this.prisma.user.findMany({
      where: { role: Role.GURU },
      select: {
        id: true,
        nama: true,
        loginId: true,
        isActive: true,
        mustChangePassword: true,
        fotoProfil: true,
        updatedAt: true,
        guru: {
          select: {
            id: true,
            nip: true,
            noWa: true,
            mapelDiampu: { select: { id: true, nama: true }, orderBy: { nama: 'asc' } },
            kelasWali: { select: { id: true, nama: true }, orderBy: { nama: 'asc' } },
          },
        },
      },
      orderBy: { nama: 'asc' },
    });
  }

  async deactivateGuru(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { guru: { include: { kelasWali: true } } },
    });
    if (!user || user.role !== Role.GURU || !user.guru) {
      throw new NotFoundException('Guru tidak ditemukan');
    }
    if (user.guru.kelasWali.length > 0) {
      const namaKelas = user.guru.kelasWali.map((k) => k.nama).join(', ');
      throw new BadRequestException(
        `Guru ini masih menjadi wali kelas ${namaKelas}. Pindahkan wali kelas terlebih dahulu.`,
      );
    }
    await this.prisma.user.update({ where: { id: userId }, data: { isActive: false } });
    return { message: `Akun ${user.nama} dinonaktifkan` };
  }

  async activateGuru(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.role !== Role.GURU) throw new NotFoundException('Guru tidak ditemukan');
    await this.prisma.user.update({ where: { id: userId }, data: { isActive: true } });
    return { message: `Akun ${user.nama} diaktifkan kembali` };
  }

  async findPasswordResetRequests() {
    return this.prisma.passwordResetRequest.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            nama: true,
            role: true,
            fotoProfil: true,
            siswa: { select: { nis: true, kelas: { select: { nama: true } } } },
            guru: { select: { nip: true } },
          },
        },
        processedBy: { select: { id: true, nama: true } },
      },
    });
  }

  async completePasswordResetRequest(id: string, adminId: string) {
    const reqRow = await this.prisma.passwordResetRequest.findUnique({ where: { id } });
    if (!reqRow) throw new NotFoundException('Permintaan tidak ditemukan');
    if (reqRow.status === StatusPasswordReset.SELESAI) {
      return reqRow;
    }
    return this.prisma.passwordResetRequest.update({
      where: { id },
      data: {
        status: StatusPasswordReset.SELESAI,
        processedAt: new Date(),
        processedById: adminId,
      },
    });
  }

  async impersonate(
    admin: { id: string; nama: string; role: string; loginId?: string | null },
    targetId: string,
  ) {
    const target = await this.prisma.user.findUnique({ where: { id: targetId } });
    if (!target) throw new NotFoundException('User tidak ditemukan');
    if (target.role === Role.ADMIN) {
      throw new ForbiddenException('Tidak dapat memantau akun admin');
    }

    const payload = {
      sub: target.id,
      role: target.role,
      nama: target.nama,
      loginId: target.loginId,
      mustChangePassword: target.mustChangePassword,
      profileCompleted: target.profileCompleted,
      fotoProfil: target.fotoProfil,
      hasFotoProfil: !!target.fotoProfil,
      impersonatedBy: admin.id,
    };
    const token = this.jwtService.sign(payload);
    const redirectTo = ROLE_DASHBOARD[target.role] ?? '/siswa/dashboard';

    console.log(
      `[IMPERSONATE] Admin ${admin.nama} masuk sebagai ${target.nama} pada ${new Date().toISOString()}`,
    );

    return { success: true, redirectTo, access_token: token };
  }

  stopImpersonate(user: { nama: string; impersonatedBy?: string | null }) {
    if (user.impersonatedBy) {
      console.log(
        `[IMPERSONATE] Sesi pantau terhadap ${user.nama} diakhiri pada ${new Date().toISOString()}`,
      );
    }
    return { success: true, redirectTo: '/admin/dashboard' };
  }
}
