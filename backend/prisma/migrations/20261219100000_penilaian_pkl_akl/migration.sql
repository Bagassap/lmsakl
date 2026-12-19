-- Penilaian PKL format AKL: divisi/pekerjaan dan kehadiran per siswa,
-- jabatan/NIP pembimbing DU/DI dan data pimpinan instansi (untuk sertifikat).
ALTER TABLE "penilaian_pkl" ADD COLUMN "divisi" TEXT,
ADD COLUMN "sakit" INTEGER,
ADD COLUMN "izin" INTEGER,
ADD COLUMN "alpa" INTEGER;

ALTER TABLE "instruktur_pkl" ADD COLUMN "jabatan" TEXT,
ADD COLUMN "nip" TEXT,
ADD COLUMN "namaPimpinan" TEXT,
ADD COLUMN "jabatanPimpinan" TEXT,
ADD COLUMN "nipPimpinan" TEXT;
