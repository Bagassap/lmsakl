/**
 * Import data penempatan PKL (instansi + siswa + guru pembimbing) dari CSV.
 *
 * Pemakaian (di folder backend/):
 *   npm run pkl:import -- [file.csv] --password-guru=<password awal> [--mulai=YYYY-MM-DD] [--selesai=YYYY-MM-DD]
 *                         [--dry-run] [--pindahkan] [--tanpa-akun-guru]
 *
 * Default file: ../data-pkl/penempatan-pkl-2026-2027.csv (folder data-pkl/ di root repo, berisi data
 * pribadi siswa; hapus folder itu setelah import selesai).
 *
 * Kolom CSV: instansi,alamat,pembimbing,nama_siswa,kelas,telp
 *
 * Aman dijalankan berulang (idempotent):
 * - Instansi dicocokkan dengan nama (abaikan huruf besar/kecil & tanda baca), dibuat bila belum ada.
 * - Siswa dicocokkan dengan nama (toleran salah ketik kecil) + kelas.
 * - Guru pembimbing dicocokkan dengan nama akun guru (gelar diabaikan). Guru yang belum punya akun
 *   dibuatkan akun GURU dengan Login ID pembimbingpkl1, pembimbingpkl2, ... dan password awal dari
 *   --password-guru (wajib ganti saat login pertama). Pakai --tanpa-akun-guru untuk melewatinya.
 * - Penempatan yang sudah ada tidak diduplikasi; hanya guru pembimbingnya yang dilengkapi/diperbarui.
 * - Siswa yang sudah punya penempatan MENUNGGU/AKTIF di instansi lain dilewati, kecuali pakai --pindahkan
 *   (hanya bila penempatan lama belum punya riwayat absensi/izin/laporan).
 */
import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaClient } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import { enkripsiPassword } from '../src/common/password-vault';

/** Akun guru pembimbing yang belum ada: login pembimbingpkl1, pembimbingpkl2, ... (Login ID wajib unik). */
const PREFIX_LOGIN_GURU = 'pembimbingpkl';
/** Password awal sengaja TIDAK ditulis di kode (repo publik): berikan lewat --password-guru=... */
const PASSWORD_AWAL_GURU =
  process.argv.find((a) => a.startsWith('--password-guru='))?.slice('--password-guru='.length) ?? process.env.PKL_PASSWORD_GURU ?? '';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter } as any);

type Baris = { baris: number; instansi: string; alamat: string; pembimbing: string; nama: string; kelas: string; telp: string };

function parseCSVLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else q = !q;
    } else if (ch === ',' && !q) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/** "Kspps  Ar-Rahmah, Cab." -> "KSPPSARRAHMAHCAB" */
const kunci = (s: string) =>
  s.normalize('NFKD').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Nama guru tanpa gelar: "Ahmad Imron, SE, MM" -> "AHMADIMRON" */
const kunciGuru = (s: string) => kunci(s.split(',')[0]);

function levenshtein(a: string, b: string) {
  if (a === b) return 0;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** "XII AK 1" cocok dengan "XII AKL 1", "XII Akuntansi 1", dst: tingkat + nomor rombel sama. */
function kelasCocok(namaKelasDb: string, kelasCsv: string) {
  const bagian = (s: string) => {
    const t = s.toUpperCase();
    const tingkat = /\bXII\b/.test(t) ? 'XII' : /\bXI\b/.test(t) ? 'XI' : /\bX\b/.test(t) ? 'X' : '';
    const nomor = (t.match(/(\d+)\s*$/) ?? [])[1] ?? '';
    return { tingkat, nomor };
  };
  const a = bagian(namaKelasDb);
  const b = bagian(kelasCsv);
  return a.tingkat === b.tingkat && a.nomor === b.nomor;
}

/** "+62 889 8608 2312" -> "088986082312" */
function rapikanTelp(s: string) {
  let d = s.replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('62')) d = '0' + d.slice(2);
  else if (!d.startsWith('0')) d = '0' + d;
  return d;
}

function tanggalArg(nama: string): Date | null {
  const a = process.argv.find((x) => x.startsWith(`--${nama}=`));
  if (!a) return null;
  const v = a.split('=')[1];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    console.error(`--${nama} harus berformat YYYY-MM-DD`);
    process.exit(1);
  }
  return new Date(`${v}T00:00:00.000Z`);
}

function hariIniJakarta() {
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  return new Date(`${ymd}T00:00:00.000Z`);
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const pindahkan = args.includes('--pindahkan');
  const fileArg = args.find((a) => !a.startsWith('--'));
  const file = path.resolve(process.cwd(), fileArg ?? '../data-pkl/penempatan-pkl-2026-2027.csv');
  const tanggalMulai = tanggalArg('mulai') ?? hariIniJakarta();
  const tanggalSelesai = tanggalArg('selesai');
  const buatAkunGuru = !args.includes('--tanpa-akun-guru');
  if (buatAkunGuru && PASSWORD_AWAL_GURU.length < 6) {
    console.error('Berikan password awal akun guru pembimbing baru: --password-guru=<password> (min. 6 karakter),');
    console.error('atau pakai --tanpa-akun-guru bila tidak ingin membuat akun guru.');
    process.exit(1);
  }

  if (!fs.existsSync(file)) {
    console.error(`File tidak ditemukan: ${file}`);
    console.error('Taruh file CSV di folder data-pkl/ (root repo) atau berikan path-nya sebagai argumen.');
    process.exit(1);
  }

  const lines = fs.readFileSync(file, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  const rows: Baris[] = [];
  for (let i = 1; i < lines.length; i++) {
    const [instansi, alamat, pembimbing, nama, kelas, telp] = parseCSVLine(lines[i]);
    if (!instansi || !nama) {
      console.warn(`  ! Baris ${i + 1} dilewati: instansi/nama kosong`);
      continue;
    }
    rows.push({ baris: i + 1, instansi, alamat: alamat ?? '', pembimbing: pembimbing ?? '', nama, kelas: kelas ?? '', telp: telp ?? '' });
  }

  console.log(`${dryRun ? '[DRY RUN] ' : ''}Import ${rows.length} baris dari ${path.basename(file)}`);
  console.log(`Tanggal mulai penempatan baru: ${tanggalMulai.toISOString().slice(0, 10)}${tanggalSelesai ? `, selesai: ${tanggalSelesai.toISOString().slice(0, 10)}` : ''}\n`);

  // ── Data referensi ──────────────────────────────────────────────────────────
  const [semuaSiswa, semuaGuru, semuaTempat] = await Promise.all([
    prisma.siswa.findMany({
      where: { status: 'AKTIF' },
      select: {
        id: true, nis: true, nama: true, noHp: true,
        dukuh: true, rt: true, rw: true, desa: true, kecamatan: true, kabupaten: true,
        kelas: { select: { nama: true } },
        user: { select: { nama: true } },
        pendaftaranMagang: { select: { status: true } },
      },
    }),
    prisma.guru.findMany({ select: { id: true, user: { select: { nama: true, isActive: true } } } }),
    prisma.tempatMagang.findMany({ select: { id: true, namaTempat: true, alamat: true, kuota: true } }),
  ]);

  const siswaKey = semuaSiswa.map((s) => ({ s, key: kunci(s.nama ?? s.user?.nama ?? '') }));
  const guruKey = semuaGuru.filter((g) => g.user).map((g) => ({ g, key: kunciGuru(g.user!.nama) }));
  const tempatByKey = new Map(semuaTempat.map((t) => [kunci(t.namaTempat), t]));

  const cariSiswa = (r: Baris) => {
    const k = kunci(r.nama);
    let kandidat = siswaKey.filter((x) => x.key === k);
    let mirip = false;
    if (kandidat.length === 0) {
      // Toleransi salah ketik ("FITRIANI" vs "FITRIYANI"), tapi wajib sekelas supaya tidak salah orang.
      mirip = true;
      const batas = k.length >= 12 ? 3 : k.length >= 6 ? 2 : 1;
      const jarak = siswaKey
        .filter((x) => !r.kelas || kelasCocok(x.s.kelas.nama, r.kelas))
        .map((x) => ({ ...x, d: levenshtein(x.key, k) }))
        .filter((x) => x.d <= batas);
      const min = Math.min(...jarak.map((x) => x.d));
      kandidat = jarak.filter((x) => x.d === min);
    }
    if (kandidat.length > 1 && r.kelas) {
      const sekelas = kandidat.filter((x) => kelasCocok(x.s.kelas.nama, r.kelas));
      if (sekelas.length > 0) kandidat = sekelas;
    }
    return { list: kandidat.map((x) => x.s), mirip };
  };

  // ── Guru pembimbing: cocokkan dengan akun yang ada, buat akun bila belum ada ──
  const akunGuruBaru: { nama: string; loginId: string }[] = [];
  const guruTakTerbuat: string[] = [];
  const petaGuru = new Map<string, { id: string; nama: string } | null>();
  const namaPembimbing = [...new Set(rows.map((r) => r.pembimbing.trim()).filter(Boolean))];
  const hashAwal = buatAkunGuru ? await bcrypt.hash(PASSWORD_AWAL_GURU, 10) : '';
  let nomorLogin = 0;
  const loginIdBerikutnya = async () => {
    for (;;) {
      nomorLogin++;
      const kandidat = `${PREFIX_LOGIN_GURU}${nomorLogin}`;
      const dipakai = await prisma.user.findFirst({ where: { loginId: kandidat }, select: { id: true } });
      if (!dipakai) return kandidat;
    }
  };
  for (const nama of namaPembimbing) {
    const k = kunciGuru(nama);
    if (petaGuru.has(k)) continue;
    let hit = guruKey.filter((x) => x.key === k);
    if (hit.length === 0) hit = guruKey.filter((x) => levenshtein(x.key, k) <= 2);
    if (hit.length === 1) {
      petaGuru.set(k, { id: hit[0].g.id, nama: hit[0].g.user!.nama });
      continue;
    }
    if (hit.length > 1) {
      guruTakTerbuat.push(`${nama}: cocok dengan ${hit.length} akun guru (${hit.map((x) => x.g.user!.nama).join(', ')}), tetapkan manual`);
      petaGuru.set(k, null);
      continue;
    }
    if (!buatAkunGuru) {
      petaGuru.set(k, null);
      continue;
    }
    const loginId = await loginIdBerikutnya();
    if (dryRun) {
      petaGuru.set(k, { id: `baru:${k}`, nama });
    } else {
      const user = await prisma.user.create({
        data: {
          nama,
          loginId,
          password: hashAwal,
          passwordTampil: enkripsiPassword(PASSWORD_AWAL_GURU),
          role: 'GURU',
          mustChangePassword: true,
          guru: { create: {} },
        },
        select: { guru: { select: { id: true } } },
      });
      petaGuru.set(k, { id: user.guru!.id, nama });
    }
    akunGuruBaru.push({ nama, loginId });
  }
  const cariGuru = (nama: string) => (nama.trim() ? (petaGuru.get(kunciGuru(nama)) ?? null) : null);

  // ── Laporan ────────────────────────────────────────────────────────────────
  const lap = {
    tempatBaru: [] as string[],
    dibuat: 0,
    diperbarui: 0,
    tetap: 0,
    hpDiisi: 0,
    siswaTakDitemukan: [] as string[],
    siswaGanda: [] as string[],
    mirip: [] as string[],
    multiInstansi: [] as string[],
    pendaftaran: 0,
    bentrok: [] as string[],
    dipindah: [] as string[],
    tanpaGuru: new Map<string, number>(),
    guruCocok: new Map<string, string>(),
  };

  /** siswaId → instansi yang tercantum untuknya di CSV ini */
  const sudahDiproses = new Map<string, Set<string>>();

  for (const r of rows) {
    // 1) Instansi
    const tKey = kunci(r.instansi);
    let tempat = tempatByKey.get(tKey);
    if (!tempat) {
      const alamat = r.alamat ? `${r.alamat}, Kabupaten Batang` : null;
      tempat = dryRun
        ? { id: `baru:${tKey}`, namaTempat: r.instansi, alamat, kuota: 1 }
        : await prisma.tempatMagang.create({
            data: { namaTempat: r.instansi, alamat, kuota: 1, kabupaten: 'Batang' },
            select: { id: true, namaTempat: true, alamat: true, kuota: true },
          });
      tempatByKey.set(tKey, tempat);
      lap.tempatBaru.push(r.instansi);
    }

    // 2) Siswa
    const { list: cocok, mirip } = cariSiswa(r);
    if (cocok.length === 0) {
      lap.siswaTakDitemukan.push(`${r.nama} (${r.kelas}) → ${r.instansi}`);
      continue;
    }
    if (cocok.length > 1) {
      lap.siswaGanda.push(`${r.nama} (${r.kelas}): ${cocok.map((s) => `${s.nama ?? s.user?.nama} [${s.kelas.nama}, NIS ${s.nis}]`).join('; ')}`);
      continue;
    }
    const siswa = cocok[0];
    // Siswa boleh tercantum di lebih dari satu instansi (mis. PKL di dua tempat); baris persis sama dilewati.
    const tempatSiswaIni = sudahDiproses.get(siswa.id);
    if (tempatSiswaIni?.has(tempat.id)) {
      lap.siswaGanda.push(`${r.nama}: baris ${r.baris} duplikat (instansi sama), dilewati`);
      continue;
    }
    const pertamaKali = !tempatSiswaIni;
    if (tempatSiswaIni) {
      tempatSiswaIni.add(tempat.id);
      lap.multiInstansi.push(`${r.nama}: juga ditempatkan di ${r.instansi}`);
    } else sudahDiproses.set(siswa.id, new Set([tempat.id]));
    if (mirip && pertamaKali) lap.mirip.push(`"${r.nama}" (${r.kelas}) → "${siswa.nama ?? siswa.user?.nama}" [${siswa.kelas.nama}, NIS ${siswa.nis}]`);

    // 3) Guru pembimbing
    const guru = cariGuru(r.pembimbing);
    if (guru) lap.guruCocok.set(r.pembimbing, guru.nama);
    else lap.tanpaGuru.set(r.pembimbing || '(tidak ada di data)', (lap.tanpaGuru.get(r.pembimbing || '(tidak ada di data)') ?? 0) + 1);

    // 4) No HP siswa (hanya bila masih kosong)
    const telp = rapikanTelp(r.telp);
    if (telp && !siswa.noHp && pertamaKali) {
      if (!dryRun) await prisma.siswa.update({ where: { id: siswa.id }, data: { noHp: telp } });
      lap.hpDiisi++;
    }

    // 4b) Pendaftaran PKL (menu "Pendaftaran PKL" admin) → DITERIMA di instansi pertama siswa
    if (pertamaKali && siswa.pendaftaranMagang?.status !== 'DITERIMA') {
      const isi = (v: string | null | undefined) => (v && v.trim() ? v.trim() : '-');
      const data = {
        tempatMagangId: tempat.id.startsWith('baru:') ? null : tempat.id,
        noWa: telp || isi(siswa.noHp),
        dukuh: isi(siswa.dukuh),
        rt: isi(siswa.rt),
        rw: isi(siswa.rw),
        desa: isi(siswa.desa),
        kecamatan: isi(siswa.kecamatan),
        kabupaten: isi(siswa.kabupaten),
        status: 'DITERIMA' as const,
        alasanTolak: null,
        diverifikasiAt: new Date(),
      };
      if (!dryRun) {
        await prisma.pendaftaranMagang.upsert({ where: { siswaId: siswa.id }, create: { siswaId: siswa.id, ...data }, update: data });
      }
      lap.pendaftaran++;
    }

    // 5) Penempatan
    const namaSiswa = siswa.nama ?? siswa.user?.nama ?? r.nama;
    const milik = await prisma.penempatanMagang.findMany({
      where: { siswaId: siswa.id },
      include: {
        tempatMagang: { select: { namaTempat: true } },
        laporanAkhir: { select: { id: true } },
        _count: { select: { absensi: true, izin: true, laporDiri: true } },
      },
    });
    const diSini = milik.find((p) => p.tempatMagangId === tempat!.id);
    const tempatDiCsv = sudahDiproses.get(siswa.id)!;
    const lainBerjalan = milik.filter((p) => !tempatDiCsv.has(p.tempatMagangId) && (p.status === 'AKTIF' || p.status === 'MENUNGGU'));

    if (lainBerjalan.length > 0) {
      const adaRiwayat = lainBerjalan.some((p) => p._count.absensi + p._count.izin + p._count.laporDiri > 0 || p.laporanAkhir);
      const daftar = lainBerjalan.map((p) => `${p.tempatMagang.namaTempat} (${p.status})`).join(', ');
      if (!pindahkan || adaRiwayat) {
        lap.bentrok.push(`${namaSiswa}: sudah di ${daftar}${adaRiwayat ? ' [sudah ada riwayat absensi/laporan]' : ''}; data baru → ${r.instansi}`);
        continue;
      }
      if (!dryRun) {
        await prisma.penempatanMagang.updateMany({ where: { id: { in: lainBerjalan.map((p) => p.id) } }, data: { status: 'BATAL' } });
      }
      lap.dipindah.push(`${namaSiswa}: ${daftar} → ${r.instansi}`);
    }

    if (diSini) {
      const data: Record<string, unknown> = {};
      if (guru && diSini.guruPembimbingId !== guru.id) data.guruPembimbingId = guru.id;
      if (diSini.status === 'MENUNGGU' || diSini.status === 'BATAL') data.status = 'AKTIF';
      if (Object.keys(data).length === 0) {
        lap.tetap++;
        continue;
      }
      if (!dryRun) await prisma.penempatanMagang.update({ where: { id: diSini.id }, data });
      lap.diperbarui++;
    } else {
      if (!dryRun) {
        await prisma.penempatanMagang.create({
          data: {
            siswaId: siswa.id,
            tempatMagangId: tempat.id,
            guruPembimbingId: guru?.id ?? null,
            tanggalMulai,
            tanggalSelesai,
            status: 'AKTIF',
          },
        });
      }
      lap.dibuat++;
    }
  }

  // 6) Kuota instansi minimal = jumlah siswa aktif di sana
  if (!dryRun) {
    const hitung = await prisma.penempatanMagang.groupBy({
      by: ['tempatMagangId'],
      where: { status: { in: ['AKTIF', 'MENUNGGU'] } },
      _count: { _all: true },
    });
    for (const h of hitung) {
      await prisma.tempatMagang.updateMany({
        where: { id: h.tempatMagangId, kuota: { lt: h._count._all } },
        data: { kuota: h._count._all },
      });
    }
  }

  // ── Cetak laporan ──────────────────────────────────────────────────────────
  const daftar = (judul: string, xs: string[]) => {
    if (xs.length === 0) return;
    console.log(`\n${judul} (${xs.length}):`);
    xs.forEach((x) => console.log(`  - ${x}`));
  };
  console.log('Ringkasan:');
  console.log(`  Instansi baru dibuat      : ${lap.tempatBaru.length}`);
  console.log(`  Penempatan baru           : ${lap.dibuat}`);
  console.log(`  Penempatan diperbarui     : ${lap.diperbarui}`);
  console.log(`  Penempatan sudah sesuai   : ${lap.tetap}`);
  console.log(`  No HP siswa diisi         : ${lap.hpDiisi}`);
  console.log(`  Pendaftaran diterima      : ${lap.pendaftaran}`);
  if (akunGuruBaru.length) {
    console.log(`\nAkun guru pembimbing BARU${dryRun ? ' (akan dibuat)' : ''} — password awal dari --password-guru, wajib ganti saat login pertama:`);
    for (const a of akunGuruBaru) console.log(`  - ${a.loginId.padEnd(18)} ${a.nama}`);
  }
  daftar('Guru pembimbing perlu dicek manual', guruTakTerbuat);
  if (lap.guruCocok.size) {
    console.log('\nGuru pembimbing tersambung:');
    for (const [csv, db] of lap.guruCocok) console.log(`  - ${csv}  →  akun "${db}"`);
  }
  if (lap.tanpaGuru.size) {
    console.log('\nGuru pembimbing BELUM punya akun (siswa tetap ditempatkan, guru menyusul):');
    for (const [nama, n] of lap.tanpaGuru) console.log(`  - ${nama}: ${n} siswa`);
    console.log('  → Buat akun GURU dengan nama tersebut, lalu jalankan ulang skrip ini.');
  }
  daftar('Siswa TIDAK ditemukan di database', lap.siswaTakDitemukan);
  daftar('Siswa ganda / perlu dicek manual', lap.siswaGanda);
  daftar('Dicocokkan dengan nama MIRIP (cek benar orangnya)', lap.mirip);
  daftar('Siswa di lebih dari satu instansi', lap.multiInstansi);
  daftar('Dilewati karena sudah punya penempatan lain (pakai --pindahkan untuk memindah)', lap.bentrok);
  daftar('Dipindah dari penempatan lama', lap.dipindah);
  if (dryRun) console.log('\n[DRY RUN] Tidak ada data yang diubah.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
