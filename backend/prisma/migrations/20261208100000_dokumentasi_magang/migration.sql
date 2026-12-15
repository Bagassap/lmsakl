CREATE TABLE "dokumentasi_magang" (
    "id" TEXT NOT NULL,
    "siswaId" TEXT NOT NULL,
    "penempatanId" TEXT NOT NULL,
    "tempatMagangId" TEXT NOT NULL,
    "tanggal" TEXT NOT NULL,
    "waktuKirim" TEXT NOT NULL,
    "foto" TEXT NOT NULL,
    "deskripsi" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dokumentasi_magang_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "dokumentasi_magang_penempatanId_tanggal_key" ON "dokumentasi_magang"("penempatanId", "tanggal");

CREATE INDEX "dokumentasi_magang_siswaId_tanggal_idx" ON "dokumentasi_magang"("siswaId", "tanggal");

ALTER TABLE "dokumentasi_magang" ADD CONSTRAINT "dokumentasi_magang_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "siswa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "dokumentasi_magang" ADD CONSTRAINT "dokumentasi_magang_penempatanId_fkey" FOREIGN KEY ("penempatanId") REFERENCES "penempatan_magang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "dokumentasi_magang" ADD CONSTRAINT "dokumentasi_magang_tempatMagangId_fkey" FOREIGN KEY ("tempatMagangId") REFERENCES "tempat_magang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
