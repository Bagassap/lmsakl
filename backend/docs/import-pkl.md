# Import penempatan PKL dari data sekolah

Skrip `scripts/import-penempatan-pkl.ts` mengisi menu PKL sekaligus:

- **Instansi PKL** (`tempat_magang`): dibuat bila belum ada, kuota disesuaikan dengan jumlah siswanya.
- **Penempatan siswa** (status AKTIF) di instansi masing-masing.
- **Guru pembimbing**: dicocokkan dengan akun guru berdasarkan nama (gelar diabaikan). Guru yang belum punya
  akun dibuatkan akun GURU dengan Login ID `pembimbingpkl1`, `pembimbingpkl2`, dst. Password awalnya diberikan
  lewat `--password-guru` dan wajib diganti saat login pertama. Nama akun bisa dirapikan admin setelahnya.
- **No HP siswa**: diisi dari data bila masih kosong.

Data siswa berisi informasi pribadi dan repo ini publik, jadi CSV-nya **tidak ada di git**
(`backend/csv/*.csv` di-gitignore). Salin manual ke server:

```bash
# dari laptop (folder project)
scp backend/csv/penempatan-pkl-2026-2027.csv user@<ip-proxmox>:~/<folder-project>/backend/csv/
```

Format kolom: `instansi,alamat,pembimbing,nama_siswa,kelas,telp`

## Otomatis saat deploy

`deploy/install.sh` (langkah 5b) menjalankan import ini **sekali** bila CSV ada, lalu membuat file penanda
`backend/csv/.penempatan-pkl-2026-2027.imported` supaya deploy berikutnya tidak menimpa perubahan admin:

```bash
PKL_PASSWORD_GURU='<password awal>' APP_DIR=$(pwd) ./deploy/install.sh
```

Tanpa `PKL_PASSWORD_GURU`, import tetap jalan tetapi tanpa membuat akun guru (dan penanda tidak dibuat).
Selain penempatan, skrip juga membuat **pendaftaran PKL berstatus Diterima** agar menu Pendaftaran PKL terisi.

## Menjalankan manual (di server, folder `backend/`)

```bash
# 1. Cek dulu tanpa mengubah apa pun
npm run pkl:import -- --password-guru='<password awal>' --dry-run

# 2. Jalankan sungguhan
npm run pkl:import -- --password-guru='<password awal>'
```

Opsi lain:

| Opsi | Arti |
|---|---|
| `--mulai=YYYY-MM-DD` | Tanggal mulai penempatan baru (default: hari ini). Menentukan tahun pelajaran PKL. |
| `--selesai=YYYY-MM-DD` | Tanggal selesai penempatan baru. |
| `--pindahkan` | Siswa yang sudah punya penempatan lain (tanpa riwayat absensi/laporan) dipindah ke data baru. |
| `--tanpa-akun-guru` | Jangan membuat akun guru; penempatan dibuat tanpa guru pembimbing. |

Skrip aman dijalankan berulang: tidak membuat instansi/penempatan/akun ganda. Baca laporan di akhir output,
terutama bagian **Siswa TIDAK ditemukan**, **nama MIRIP**, dan **Dilewati karena sudah punya penempatan lain**.
