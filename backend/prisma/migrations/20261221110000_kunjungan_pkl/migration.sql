CREATE TABLE "kunjungan_pkl" (
    "id" TEXT NOT NULL,
    "tempatMagangId" TEXT NOT NULL,
    "pembuatId" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "jenis" TEXT NOT NULL DEFAULT 'MONITORING',
    "ditemui" TEXT,
    "siswaIds" JSONB NOT NULL DEFAULT '[]',
    "temuan" TEXT NOT NULL,
    "tindakLanjut" TEXT,
    "foto" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kunjungan_pkl_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "kunjungan_pkl_tempatMagangId_idx" ON "kunjungan_pkl"("tempatMagangId");

CREATE INDEX "kunjungan_pkl_pembuatId_idx" ON "kunjungan_pkl"("pembuatId");

ALTER TABLE "kunjungan_pkl" ADD CONSTRAINT "kunjungan_pkl_tempatMagangId_fkey" FOREIGN KEY ("tempatMagangId") REFERENCES "tempat_magang"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "kunjungan_pkl" ADD CONSTRAINT "kunjungan_pkl_pembuatId_fkey" FOREIGN KEY ("pembuatId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

