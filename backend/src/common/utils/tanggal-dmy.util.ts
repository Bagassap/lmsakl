type Masukan = string | number | Date | null | undefined;

type Opsi = {
  hari?: 'long' | 'short';
  jam?: boolean;
  tahun?: boolean;
  wib?: boolean;
  zona?: string;
};

const HANYA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

function bagian(v: Masukan, zona?: string) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'string' && HANYA_TANGGAL.test(v)) {
    const d = new Date(`${v}T00:00:00Z`);
    return Number.isNaN(d.getTime()) ? null : { d, tz: 'UTC' };
  }
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : { d, tz: zona ?? 'Asia/Jakarta' };
}

export function tglDMY(v: Masukan, opsi: Opsi = {}): string {
  const b = bagian(v, opsi.zona);
  if (!b) return '';
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: b.tz, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(b.d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  let teks = `${g('day')}/${g('month')}`;
  if (opsi.tahun !== false) teks += `/${g('year')}`;
  if (opsi.hari) {
    const h = new Intl.DateTimeFormat('id-ID', { timeZone: b.tz, weekday: opsi.hari }).format(b.d);
    teks = `${h}, ${teks}`;
  }
  if (opsi.jam) teks += ` ${g('hour')}:${g('minute')}${opsi.wib ? ' WIB' : ''}`;
  return teks;
}
