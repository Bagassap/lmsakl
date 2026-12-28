CREATE TABLE "absen_susulan_pkl" (
    "id" TEXT NOT NULL,
    "siswaId" TEXT NOT NULL,
    "tanggal" TEXT NOT NULL,
    "dibuatOleh" TEXT,
    "dipakaiAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "absen_susulan_pkl_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "absen_susulan_pkl_siswaId_tanggal_key" ON "absen_susulan_pkl"("siswaId", "tanggal");

ALTER TABLE "absen_susulan_pkl" ADD CONSTRAINT "absen_susulan_pkl_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "siswa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
