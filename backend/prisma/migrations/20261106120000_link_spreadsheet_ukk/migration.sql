-- CreateTable
CREATE TABLE "link_spreadsheet_ukk" (
    "id" TEXT NOT NULL,
    "tahapanId" TEXT NOT NULL,
    "siswaId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "link_spreadsheet_ukk_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "link_spreadsheet_ukk_siswaId_idx" ON "link_spreadsheet_ukk"("siswaId");

-- CreateIndex
CREATE UNIQUE INDEX "link_spreadsheet_ukk_tahapanId_siswaId_key" ON "link_spreadsheet_ukk"("tahapanId", "siswaId");

-- AddForeignKey
ALTER TABLE "link_spreadsheet_ukk" ADD CONSTRAINT "link_spreadsheet_ukk_tahapanId_fkey" FOREIGN KEY ("tahapanId") REFERENCES "tahapan_ukk"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "link_spreadsheet_ukk" ADD CONSTRAINT "link_spreadsheet_ukk_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "siswa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

