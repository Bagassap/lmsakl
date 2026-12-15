import { BadRequestException } from '@nestjs/common';

export function tpDari(d: Date) {
  const y = d.getUTCFullYear();
  return d.getUTCMonth() >= 6 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
}

export function tpValid(tp: unknown): tp is string {
  if (typeof tp !== 'string') return false;
  const m = /^(\d{4})\/(\d{4})$/.exec(tp);
  return !!m && Number(m[2]) === Number(m[1]) + 1;
}

export function rentangTp(tp: string) {
  if (!tpValid(tp)) throw new BadRequestException('Tahun pelajaran tidak valid');
  const awal = Number(tp.slice(0, 4));
  return { gte: new Date(Date.UTC(awal, 6, 1)), lt: new Date(Date.UTC(awal + 1, 6, 1)) };
}
