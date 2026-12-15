import { PrismaService } from '../prisma/prisma.service';
import { todayJakarta } from '../common/utils/jakarta-date.util';
import { bacaShiftList, jadwalHari, kemarin, type ShiftPkl } from './jadwal-pkl.util';

type PenempatanJadwal = {
  id: string;
  tempatMagangId: string;
  jadwalMode: string;
  hadirMulai: number | null;
  hadirSelesai: number | null;
  pulangMulai: number | null;
  pulangSelesai: number | null;
  catatanJadwal: string | null;
  polaShift: unknown;
  bolehPilihShift: boolean;
};

export async function muatJadwalSiswa(prisma: PrismaService, p: PenempatanJadwal, hariIni: string = todayJakarta()) {
  const kmrn = kemarin(hariIni);
  const [tempat, records] = await Promise.all([
    prisma.tempatMagang.findUnique({ where: { id: p.tempatMagangId }, select: { shiftPkl: true } }),
    prisma.absensiMagang.findMany({ where: { penempatanId: p.id, tanggal: { in: [hariIni, kmrn] } }, select: { tanggal: true, shift: true } }),
  ]);
  const shiftList: ShiftPkl[] = bacaShiftList(tempat?.shiftPkl);
  const snap = new Map(records.map((r) => [r.tanggal, r.shift]));
  return {
    shiftList,
    hariIni: jadwalHari(p, shiftList, hariIni, snap.get(hariIni)),
    kemarin: jadwalHari(p, shiftList, kmrn, snap.get(kmrn)),
    snapshotHariIni: snap.get(hariIni) ?? null,
  };
}
