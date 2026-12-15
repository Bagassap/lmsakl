ALTER TABLE "pengaturan_sistem" ADD COLUMN "aspekPenilaianPkl" JSONB;

CREATE TABLE "penilaian_pkl" (
    "id" TEXT NOT NULL,
    "penempatanId" TEXT NOT NULL,
    "skor" JSONB NOT NULL,
    "catatan" TEXT,
    "dinilaiOleh" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "penilaian_pkl_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "instruktur_pkl" (
    "id" TEXT NOT NULL,
    "tempatMagangId" TEXT NOT NULL,
    "nama" TEXT,
    "ttl" TEXT,
    "alamat" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "instruktur_pkl_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "penilaian_pkl_penempatanId_key" ON "penilaian_pkl"("penempatanId");
CREATE UNIQUE INDEX "instruktur_pkl_tempatMagangId_key" ON "instruktur_pkl"("tempatMagangId");

ALTER TABLE "penilaian_pkl" ADD CONSTRAINT "penilaian_pkl_penempatanId_fkey" FOREIGN KEY ("penempatanId") REFERENCES "penempatan_magang"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "instruktur_pkl" ADD CONSTRAINT "instruktur_pkl_tempatMagangId_fkey" FOREIGN KEY ("tempatMagangId") REFERENCES "tempat_magang"("id") ON DELETE CASCADE ON UPDATE CASCADE;
