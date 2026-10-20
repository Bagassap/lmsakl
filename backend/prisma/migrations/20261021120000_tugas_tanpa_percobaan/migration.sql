-- Fitur percobaan tugas dihapus (mengikuti LMS PPLG): pengumpulan yang sudah selesai langsung diterima.
-- Lembar yang masih dikerjakan (waktuMulai terisi) tidak diubah. Kolom jumlahPercobaan/bonusPercobaan/terkunci dibiarkan (tidak dipakai lagi).
UPDATE "tugas_submisi" SET "status" = 'DITERIMA', "pesanRevisi" = NULL
WHERE "status" <> 'DITERIMA' AND "waktuMulai" IS NULL;
