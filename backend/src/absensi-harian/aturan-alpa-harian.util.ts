import { PrismaService } from '../prisma/prisma.service';
import { todayJakarta } from '../common/utils/jakarta-date.util';

export async function aturanAlpaHarian(prisma: PrismaService, tanggalList: string[], siswaIds: string[]) {
  const hariIni = todayJakarta();
  const lewat = tanggalList.filter((t) => t < hariIni);
  const [adaAbsen, pkl] = await Promise.all([
    lewat.length
      ? prisma.absensiHarian.groupBy({ by: ['tanggal'], where: { tanggal: { in: lewat }, status: { not: null } } })
      : Promise.resolve([] as { tanggal: string }[]),
    siswaIds.length
      ? prisma.penempatanMagang.findMany({ where: { status: 'AKTIF', siswaId: { in: siswaIds } }, select: { siswaId: true, tanggalMulai: true } })
      : Promise.resolve([] as { siswaId: string; tanggalMulai: Date }[]),
  ]);
  const aktif = new Set(adaAbsen.map((a) => a.tanggal));
  const mulaiPkl = new Map<string, string>();
  for (const p of pkl) {
    const m = p.tanggalMulai.toISOString().slice(0, 10);
    const lama = mulaiPkl.get(p.siswaId);
    if (!lama || m < lama) mulaiPkl.set(p.siswaId, m);
  }
  return (siswaId: string) => {
    const pk = mulaiPkl.get(siswaId);
    return (tgl: string) => aktif.has(tgl) && !(pk && tgl >= pk);
  };
}
