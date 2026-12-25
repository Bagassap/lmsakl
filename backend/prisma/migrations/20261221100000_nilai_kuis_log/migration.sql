ALTER TABLE "tugas" ADD COLUMN "durasiMenit" INTEGER,
ADD COLUMN "acakSoal" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "mulaiAt" TIMESTAMP(3);

CREATE TABLE "tugas_sesi" (
    "id" TEXT NOT NULL,
    "tugasId" TEXT NOT NULL,
    "siswaId" TEXT NOT NULL,
    "mulaiAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "urutan" JSONB,

    CONSTRAINT "tugas_sesi_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "bank_soal" (
    "id" TEXT NOT NULL,
    "mapel" TEXT NOT NULL,
    "pertanyaan" TEXT NOT NULL,
    "pilihanA" TEXT,
    "pilihanB" TEXT,
    "pilihanC" TEXT,
    "pilihanD" TEXT,
    "jawabanBenar" TEXT,
    "pembuatId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bank_soal_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "log_aktivitas" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "nama" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "loginId" TEXT,
    "diwakiliOleh" TEXT,
    "aksi" TEXT NOT NULL,
    "modul" TEXT NOT NULL,
    "metode" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "status" INTEGER NOT NULL,
    "ip" TEXT,
    "perangkat" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "log_aktivitas_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "tugas_sesi_tugasId_siswaId_key" ON "tugas_sesi"("tugasId", "siswaId");

CREATE INDEX "bank_soal_mapel_idx" ON "bank_soal"("mapel");

CREATE INDEX "log_aktivitas_createdAt_idx" ON "log_aktivitas"("createdAt");

CREATE INDEX "log_aktivitas_userId_idx" ON "log_aktivitas"("userId");

ALTER TABLE "tugas_sesi" ADD CONSTRAINT "tugas_sesi_tugasId_fkey" FOREIGN KEY ("tugasId") REFERENCES "tugas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "tugas_sesi" ADD CONSTRAINT "tugas_sesi_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "siswa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "bank_soal" ADD CONSTRAINT "bank_soal_pembuatId_fkey" FOREIGN KEY ("pembuatId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
