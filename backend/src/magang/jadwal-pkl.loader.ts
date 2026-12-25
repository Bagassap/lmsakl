import { PrismaService } from '../prisma/prisma.service';
import { todayJakarta } from '../common/utils/jakarta-date.util';
import { aturJamUmumPkl, bacaShiftList, jadwalHari, jamUmumValid, kemarin, type ShiftPkl } from './jadwal-pkl.util';

let dimuatPada = 0;

export async function segarkanJamUmumPkl(prisma: PrismaService, paksa = false) {
  if (!paksa && Date.now() - dimuatPada < 30_000) return;
  dimuatPada = Date.now();
  const p = await prisma.pengaturanSistem.findUnique({
    where: { id: 'singleton' },
    select: { pklHadirMulai: true, pklHadirSelesai: true, pklPulangMulai: true, pklPulangSelesai: true },
  }).catch(() => null);
  if (!p) return;
  const j = { hadirMulai: p.pklHadirMulai, hadirSelesai: p.pklHadirSelesai, pulangMulai: p.pklPulangMulai, pulangSelesai: p.pklPulangSelesai };
  if (jamUmumValid(j)) aturJamUmumPkl(j);
}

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
  await segarkanJamUmumPkl(prisma);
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
