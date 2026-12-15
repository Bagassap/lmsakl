CREATE TABLE "folder_berkas" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "parentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "folder_berkas_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "berkas_penting" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "ukuran" INTEGER NOT NULL,
    "unduhan" INTEGER NOT NULL DEFAULT 0,
    "folderId" TEXT,
    "uploaderId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "berkas_penting_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "folder_berkas_parentId_idx" ON "folder_berkas"("parentId");
CREATE INDEX "berkas_penting_folderId_idx" ON "berkas_penting"("folderId");

ALTER TABLE "folder_berkas" ADD CONSTRAINT "folder_berkas_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "folder_berkas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "berkas_penting" ADD CONSTRAINT "berkas_penting_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "folder_berkas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "berkas_penting" ADD CONSTRAINT "berkas_penting_uploaderId_fkey" FOREIGN KEY ("uploaderId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
