ALTER TABLE "pengaturan_sistem" ADD COLUMN "absensiHarianXIIAktif" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "pengaturan_sistem" ADD COLUMN "dokumentasiBebas" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "pengaturan_sistem" ADD COLUMN "dokumentasiMulai" INTEGER NOT NULL DEFAULT 660;
ALTER TABLE "pengaturan_sistem" ADD COLUMN "dokumentasiSelesai" INTEGER NOT NULL DEFAULT 780;
