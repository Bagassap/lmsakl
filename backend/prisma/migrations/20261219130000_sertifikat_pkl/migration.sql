CREATE TABLE "sertifikat_pkl" (
    "id" TEXT NOT NULL,
    "penempatanId" TEXT NOT NULL,
    "nomor" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sertifikat_pkl_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "sertifikat_pkl_penempatanId_key" ON "sertifikat_pkl"("penempatanId");

ALTER TABLE "sertifikat_pkl" ADD CONSTRAINT "sertifikat_pkl_penempatanId_fkey" FOREIGN KEY ("penempatanId") REFERENCES "penempatan_magang"("id") ON DELETE CASCADE ON UPDATE CASCADE;
