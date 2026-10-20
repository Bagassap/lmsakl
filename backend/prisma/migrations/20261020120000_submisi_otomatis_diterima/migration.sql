-- Pengumpulan tugas otomatis diterima (tanpa review guru).
-- AKL: tugas lembar pengerjaan (PG, Essay, Spreadsheet) tidak ikut, agar batas percobaan tetap berlaku.
UPDATE "tugas_submisi" SET "status" = 'DITERIMA', "pesanRevisi" = NULL
WHERE "status" <> 'DITERIMA'
  AND "tugasId" IN (SELECT "id" FROM "tugas" WHERE "tipe" NOT IN ('PILIHAN_GANDA', 'ESSAY', 'SPREADSHEET'));
