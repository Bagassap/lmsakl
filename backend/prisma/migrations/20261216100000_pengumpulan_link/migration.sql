ALTER TABLE "folder_berkas" ADD COLUMN "jenisPengumpulan" TEXT NOT NULL DEFAULT 'BERKAS';
ALTER TABLE "berkas_penting" ADD COLUMN "link" TEXT;
