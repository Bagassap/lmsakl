import { CallHandler, ExecutionContext, HttpException, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import type { Request } from 'express';
import { LogAktivitasService } from './log-aktivitas.service';
import { labelAksi } from './label-aksi';

const METODE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const ABAIKAN = [/^notifications/, /^push/, /^auth\/logout$/, /^publik\//, /^log-aktivitas/, /^auth\/refresh/];

type Pengguna = { id: string; nama: string; role: string; loginId?: string | null; impersonatedBy?: string | null };

function ipDari(req: Request) {
  const xff = req.headers['x-forwarded-for'];
  const v = (Array.isArray(xff) ? xff[0] : xff)?.split(',')[0]?.trim();
  return (v || req.ip || null)?.replace(/^::ffff:/, '') ?? null;
}

function perangkatDari(req: Request) {
  const ua = req.headers['user-agent'] ?? '';
  if (!ua || /^(node|undici)/i.test(ua)) return null;
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows' : /Mac OS/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'Lainnya';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
  return br ? `${br} · ${os}` : os;
}

@Injectable()
export class LogAktivitasInterceptor implements NestInterceptor {
  constructor(private readonly log: LogAktivitasService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (ctx.getType() !== 'http') return next.handle();
    const req = ctx.switchToHttp().getRequest<Request & { user?: Pengguna }>();
    const metode = req.method.toUpperCase();
    const path = (req.originalUrl ?? req.url).split('?')[0].replace(/^\/api\//, '').replace(/\/+$/, '');
    if (!METODE.has(metode) || ABAIKAN.some((p) => p.test(path))) return next.handle();
    const login = path === 'auth/login';
    const tulis = (status: number, hasil?: unknown) => {
      let u: Pengguna | undefined = req.user;
      if (login && hasil && typeof hasil === 'object' && 'user' in hasil) u = (hasil as { user: Pengguna }).user;
      const identitas = login && !u ? String((req.body as { login?: unknown } | undefined)?.login ?? '').trim().slice(0, 60) : null;
      if (!u && !login) return;
      this.log.catat({
        userId: u?.id ?? null,
        nama: u?.nama ?? (identitas ? `Percobaan masuk: ${identitas}` : 'Tidak dikenal'),
        role: u?.role ?? 'TAMU',
        loginId: u?.loginId ?? identitas,
        diwakiliOleh: u?.impersonatedBy ?? null,
        aksi: login && status >= 400 ? 'Gagal masuk' : labelAksi(metode, path),
        modul: path.split('/')[0] || '-',
        metode,
        path: path.slice(0, 300),
        status,
        ip: ipDari(req),
        perangkat: perangkatDari(req),
      });
    };
    return next.handle().pipe(
      tap({
        next: (hasil) => tulis(ctx.switchToHttp().getResponse<{ statusCode: number }>().statusCode || 200, hasil),
        error: (e) => tulis(e instanceof HttpException ? e.getStatus() : 500),
      }),
    );
  }
}
