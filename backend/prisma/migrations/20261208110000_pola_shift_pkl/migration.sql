ALTER TABLE "tempat_magang" ADD COLUMN "shiftPkl" JSONB;
ALTER TABLE "penempatan_magang" ADD COLUMN "polaShift" JSONB;
ALTER TABLE "penempatan_magang" ADD COLUMN "bolehPilihShift" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "absensi_magang" ADD COLUMN "shift" JSONB;
