import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';

export const SUPER_ADMIN_LOGIN_IDS: readonly string[] = ['bagas'];

export const isSuperAdmin = (loginId?: string | null) => !!loginId && SUPER_ADMIN_LOGIN_IDS.includes(loginId);

@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user || !isSuperAdmin(user.loginId)) {
      throw new ForbiddenException('Hanya super admin yang dapat mengakses fitur ini');
    }
    return true;
  }
}
