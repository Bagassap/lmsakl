ALTER TABLE "penempatan_magang" ADD COLUMN "jadwalMode" TEXT NOT NULL DEFAULT 'NORMAL';
ALTER TABLE "penempatan_magang" ADD COLUMN "hadirMulai" INTEGER;
ALTER TABLE "penempatan_magang" ADD COLUMN "hadirSelesai" INTEGER;
ALTER TABLE "penempatan_magang" ADD COLUMN "pulangMulai" INTEGER;
ALTER TABLE "penempatan_magang" ADD COLUMN "pulangSelesai" INTEGER;
ALTER TABLE "penempatan_magang" ADD COLUMN "catatanJadwal" TEXT;
