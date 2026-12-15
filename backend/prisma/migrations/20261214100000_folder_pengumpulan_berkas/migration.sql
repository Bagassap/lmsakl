ALTER TABLE "folder_berkas" ADD COLUMN "pengumpulan" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "folder_berkas" ADD COLUMN "batas" TIMESTAMP(3);
ALTER TABLE "folder_berkas" ADD COLUMN "pembuatId" TEXT;
ALTER TABLE "folder_berkas" ADD CONSTRAINT "folder_berkas_pembuatId_fkey" FOREIGN KEY ("pembuatId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
