ALTER TABLE "instruktur_pkl" ADD COLUMN "token" TEXT;
ALTER TABLE "instruktur_pkl" ADD COLUMN "tokenDibuat" TIMESTAMP(3);
ALTER TABLE "instruktur_pkl" ADD COLUMN "diisiAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "instruktur_pkl_token_key" ON "instruktur_pkl"("token");
