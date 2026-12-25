ALTER TABLE "pengaturan_sistem" ADD COLUMN     "tokenKunjunganPkl" TEXT;

CREATE UNIQUE INDEX "pengaturan_sistem_tokenKunjunganPkl_key" ON "pengaturan_sistem"("tokenKunjunganPkl");

