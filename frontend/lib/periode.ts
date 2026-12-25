export type Periode = { key: string; label: string; dari: string; sampai: string };

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function hariIni() {
  const d = new Date(Date.now() + 7 * 3600 * 1000);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
}

const pad = (n: number) => String(n).padStart(2, "0");

export function daftarSemester(jumlahTp = 3): Periode[] {
  const { y, m } = hariIni();
  const awalTp = m >= 6 ? y : y - 1;
  const hasil: Periode[] = [];
  for (let i = 0; i < jumlahTp; i++) {
    const a = awalTp - i;
    const tp = `${a}/${a + 1}`;
    if (!(i === 0 && m >= 6)) hasil.push({ key: `${a + 1}-2`, label: `Genap ${tp}`, dari: `${a + 1}-01-01`, sampai: `${a + 1}-06-30` });
    hasil.push({ key: `${a}-1`, label: `Ganjil ${tp}`, dari: `${a}-07-01`, sampai: `${a}-12-31` });
  }
  return hasil;
}

export function daftarBulan(jumlah = 12): Periode[] {
  const { y, m } = hariIni();
  return Array.from({ length: jumlah }, (_, i) => {
    const t = new Date(Date.UTC(y, m - i, 1));
    const ty = t.getUTCFullYear();
    const tm = t.getUTCMonth();
    const akhir = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
    return { key: `${ty}-${pad(tm + 1)}`, label: `${BULAN[tm]} ${ty}`, dari: `${ty}-${pad(tm + 1)}-01`, sampai: `${ty}-${pad(tm + 1)}-${pad(akhir)}` };
  });
}
