const ATURAN: [string, RegExp, string][] = [
  ['POST', /^auth\/login$/, 'Masuk'],
  ['PATCH', /^auth\/change-password$/, 'Mengganti password sendiri'],
  ['PATCH', /^auth\/foto-profil$/, 'Mengganti foto profil'],
  ['POST', /^auth\/request-password-reset$/, 'Meminta reset password'],
  ['POST', /^users\/[^/]+\/impersonate$/, 'Masuk sebagai pengguna lain'],
  ['POST', /^users\/stop-impersonate$/, 'Kembali dari mode masuk sebagai'],
  ['PATCH', /^users\/[^/]+\/reset-password$/, 'Mereset password pengguna'],
  ['POST', /^users$/, 'Membuat akun'],
  ['POST', /^users\/import-siswa$/, 'Impor siswa massal'],
  ['PATCH', /^users\/guru\/[^/]+\/nonaktifkan$/, 'Menonaktifkan guru'],
  ['PATCH', /^users\/guru\/[^/]+\/aktifkan$/, 'Mengaktifkan guru'],
  ['PATCH', /^users\/password-reset-requests\/[^/]+\/complete$/, 'Menyelesaikan permintaan reset password'],
  ['PUT', /^pengaturan/, 'Mengubah pengaturan sistem'],
  ['PUT', /^tugas\/submisi\/[^/]+\/nilai$/, 'Memberi nilai tugas'],
  ['PUT', /^tugas\/submisi\/[^/]+\/status$/, 'Mengubah status tugas siswa'],
  ['POST', /^tugas\/submisi$/, 'Mengumpulkan tugas'],
  ['POST', /^tugas\/[^/]+\/mulai$/, 'Memulai kuis'],
  ['POST', /^tugas$/, 'Membuat tugas'],
  ['PUT', /^tugas\/[^/]+$/, 'Mengubah tugas'],
  ['DELETE', /^tugas\/[^/]+$/, 'Menghapus tugas'],
  ['POST', /^materi/, 'Membuat materi'],
  ['PUT', /^materi/, 'Mengubah materi'],
  ['DELETE', /^materi/, 'Menghapus materi'],
  ['POST', /^pengumuman/, 'Membuat pengumuman'],
  ['PUT', /^pengumuman/, 'Mengubah pengumuman'],
  ['PATCH', /^pengumuman/, 'Mengubah pengumuman'],
  ['DELETE', /^pengumuman/, 'Menghapus pengumuman'],
  ['POST', /^absensi-harian\/saya$/, 'Absen harian'],
  ['POST', /^absensi-harian$/, 'Mengubah absensi harian siswa'],
  ['POST', /^absensi-harian\/jadwal-override$/, 'Mengatur jadwal absen khusus'],
  ['DELETE', /^absensi-harian\/jadwal-override/, 'Menghapus jadwal absen khusus'],
  ['POST', /^magang\/absensi\/saya/, 'Absen PKL'],
  ['POST', /^magang\/kunjungan$/, 'Mencatat kunjungan PKL'],
  ['PUT', /^magang\/kunjungan\//, 'Mengubah catatan kunjungan PKL'],
  ['DELETE', /^magang\/kunjungan\//, 'Menghapus catatan kunjungan PKL'],
  ['POST', /^magang\/penilaian/, 'Mengisi penilaian PKL'],
  ['PUT', /^magang\/penilaian/, 'Mengubah penilaian PKL'],
  ['PUT', /^magang\/sertifikat/, 'Mengisi nomor sertifikat PKL'],
  ['POST', /^magang\/sertifikat\/nomor-otomatis$/, 'Mengisi nomor sertifikat PKL otomatis'],
  ['PUT', /^ujian-ukk\/sertifikat/, 'Mengisi nomor sertifikat UKK'],
  ['POST', /^bank-soal/, 'Menambah soal ke bank soal'],
  ['PUT', /^bank-soal/, 'Mengubah soal di bank soal'],
  ['DELETE', /^bank-soal/, 'Menghapus soal dari bank soal'],
  ['DELETE', /^kelas/, 'Menghapus kelas'],
  ['POST', /^kelas/, 'Mengelola kelas'],
  ['PUT', /^kelas/, 'Mengubah kelas'],
  ['POST', /^mapel/, 'Menambah mapel guru'],
  ['DELETE', /^mapel/, 'Menghapus mapel guru'],
  ['DELETE', /^siswa/, 'Menghapus data siswa'],
  ['PUT', /^siswa/, 'Mengubah data siswa'],
  ['PATCH', /^siswa/, 'Mengubah data siswa'],
];

const KATA_METODE: Record<string, string> = { POST: 'Menambah', PUT: 'Mengubah', PATCH: 'Mengubah', DELETE: 'Menghapus' };

export const MODUL_LABEL: Record<string, string> = {
  auth: 'Akun', users: 'Pengguna', pengaturan: 'Pengaturan', tugas: 'Tugas', materi: 'Materi', pengumuman: 'Pengumuman',
  'absensi-harian': 'Absensi Harian', magang: 'PKL', 'ujian-ukk': 'UKK', 'bank-soal': 'Bank Soal', kelas: 'Kelas', mapel: 'Mapel',
  siswa: 'Siswa', 'catatan-siswa': 'Catatan Siswa', 'berkas-penting': 'Berkas Penting',
};

export function labelAksi(metode: string, path: string) {
  for (const [m, pola, label] of ATURAN) if (m === metode && pola.test(path)) return label;
  const modul = path.split('/')[0];
  return `${KATA_METODE[metode] ?? metode} ${(MODUL_LABEL[modul] ?? modul).toLowerCase()}`;
}
