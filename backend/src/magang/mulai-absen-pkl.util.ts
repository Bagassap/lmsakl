import { PrismaService } from '../prisma/prisma.service';
import { todayJakarta } from '../common/utils/jakarta-date.util';

export async function aturanAlpaPkl(
  prisma: PrismaService,
  penempatan: Array<{ tempatMagangId: string; tanggalMulai: Date }>,
) {
  const idTempat = [...new Set(penempatan.map((p) => p.tempatMagangId))];
  const awal = idTempat.length
    ? await prisma.absensiMagang.groupBy({ by: ['tempatMagangId'], where: { tempatMagangId: { in: idTempat } }, _min: { tanggal: true } })
    : [];
  const peta = new Map(awal.map((a) => [a.tempatMagangId, a._min.tanggal]));
  const hariIni = todayJakarta();
  return (p: { tempatMagangId: string; tanggalMulai: Date }) => {
    const pertama = peta.get(p.tempatMagangId);
    const daftar = p.tanggalMulai.toISOString().slice(0, 10);
    const mulai = pertama && pertama > daftar ? pertama : daftar;
    return (tgl: string) => !!pertama && tgl >= mulai && tgl < hariIni;
  };
}
