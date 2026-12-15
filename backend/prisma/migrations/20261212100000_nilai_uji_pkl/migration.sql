ALTER TABLE "pengaturan_sistem" ADD COLUMN "komponenUjiPkl" JSONB;

CREATE TABLE "nilai_uji_pkl" (
    "id" TEXT NOT NULL,
    "penempatanId" TEXT NOT NULL,
    "komponen" TEXT NOT NULL,
    "skor" JSONB NOT NULL,
    "tanggalUji" DATE,
    "catatan" TEXT,
    "dinilaiOleh" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "nilai_uji_pkl_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "nilai_uji_pkl_penempatanId_komponen_key" ON "nilai_uji_pkl"("penempatanId", "komponen");

ALTER TABLE "nilai_uji_pkl" ADD CONSTRAINT "nilai_uji_pkl_penempatanId_fkey" FOREIGN KEY ("penempatanId") REFERENCES "penempatan_magang"("id") ON DELETE CASCADE ON UPDATE CASCADE;
