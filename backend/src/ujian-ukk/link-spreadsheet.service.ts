import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { PrismaService } from '../prisma/prisma.service';

export const POLA_LINK_GOOGLE = /^https:\/\/(docs|drive)\.google\.com\//;

export type ImporLinkHasil = { disimpan: number; dihapus: number; gagal: { baris: number; nis: string; alasan: string }[] };

@Injectable()
export class LinkSpreadsheetService {
  constructor(private readonly prisma: PrismaService) {}

  private async tahapanOrFail(id: string) {
    const t = await this.prisma.tahapanUKK.findUnique({ where: { id }, select: { id: true, judul: true, hariKe: true } });
    if (!t || t.hariKe === 0) throw new NotFoundException('Task tidak ditemukan');
    return t;
  }

  private kelasXII() {
    return this.prisma.kelas
      .findMany({
        where: { nama: { startsWith: 'XII', mode: 'insensitive' } },
        orderBy: { nama: 'asc' },
        select: {
          id: true,
          nama: true,
          siswa: {
            where: { status: 'AKTIF' },
            orderBy: { nama: 'asc' },
            select: { id: true, nama: true, nis: true, user: { select: { nama: true, fotoProfil: true } } },
          },
        },
      })
      .then((list) => list.filter((k) => /^XII(\s|$)/i.test(k.nama)));
  }

  private normalisasi(url: string | undefined | null) {
    const bersih = (url ?? '').trim();
    if (bersih && !POLA_LINK_GOOGLE.test(bersih)) {
      throw new BadRequestException('Link harus dari Google Spreadsheet/Drive (docs.google.com atau drive.google.com)');
    }
    return bersih;
  }

  async daftar(tahapanId: string) {
    const task = await this.tahapanOrFail(tahapanId);
    const [kelas, links] = await Promise.all([
      this.kelasXII(),
      this.prisma.linkSpreadsheetUKK.findMany({ where: { tahapanId }, select: { siswaId: true, url: true, updatedAt: true } }),
    ]);
    const peta = new Map(links.map((l) => [l.siswaId, l]));
    return {
      task,
      kelas: kelas.map((k) => ({
        id: k.id,
        nama: k.nama,
        siswa: k.siswa.map((s) => ({
          id: s.id,
          nama: s.user?.nama || s.nama,
          nis: s.nis,
          fotoProfil: s.user?.fotoProfil ?? null,
          url: peta.get(s.id)?.url ?? null,
          updatedAt: peta.get(s.id)?.updatedAt ?? null,
        })),
      })),
    };
  }

  async simpan(tahapanId: string, siswaId: string, url: string | undefined) {
    await this.tahapanOrFail(tahapanId);
    const siswa = await this.prisma.siswa.findUnique({ where: { id: siswaId }, select: { id: true } });
    if (!siswa) throw new NotFoundException('Siswa tidak ditemukan');
    const bersih = this.normalisasi(url);
    if (!bersih) {
      await this.prisma.linkSpreadsheetUKK.deleteMany({ where: { tahapanId, siswaId } });
      return { siswaId, url: null };
    }
    const row = await this.prisma.linkSpreadsheetUKK.upsert({
      where: { tahapanId_siswaId: { tahapanId, siswaId } },
      create: { tahapanId, siswaId, url: bersih },
      update: { url: bersih },
    });
    return { siswaId, url: row.url };
  }

  async template(tahapanId: string): Promise<{ buffer: Buffer; namaFile: string }> {
    const { task, kelas } = await this.daftar(tahapanId);
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('Link Spreadsheet');
    sheet.columns = [{ width: 5 }, { width: 16 }, { width: 32 }, { width: 14 }, { width: 70 }];
    const header = sheet.addRow(['No', 'NIS', 'Nama', 'Kelas', 'Link Spreadsheet']);
    header.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD7263D' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });
    let no = 1;
    for (const k of kelas) {
      for (const s of k.siswa) sheet.addRow([no++, s.nis, s.nama, k.nama, s.url ?? '']);
    }
    sheet.getColumn(2).numFmt = '@';
    const bersih = task.judul.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, '_').trim();
    const arrayBuffer = await wb.xlsx.writeBuffer();
    return { buffer: Buffer.from(arrayBuffer), namaFile: `Link_Spreadsheet_${bersih || 'Task'}.xlsx` };
  }

  async impor(tahapanId: string, buffer: Buffer | undefined): Promise<ImporLinkHasil> {
    await this.tahapanOrFail(tahapanId);
    if (!buffer) throw new BadRequestException('File Excel wajib diunggah');
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.load(buffer as any);
    } catch {
      throw new BadRequestException('File tidak bisa dibaca, pastikan formatnya .xlsx dan tidak rusak');
    }
    const sheet = wb.worksheets[0];
    if (!sheet) throw new BadRequestException('File Excel tidak punya sheet yang bisa dibaca');

    let kolomNis = 2;
    let kolomLink = 5;
    sheet.getRow(1).eachCell((cell, col) => {
      const t = cell.text.trim().toLowerCase();
      if (t === 'nis') kolomNis = col;
      if (t.includes('link')) kolomLink = col;
    });

    const kelas = await this.kelasXII();
    const siswaByNis = new Map(kelas.flatMap((k) => k.siswa.map((s) => [s.nis.trim(), s.id] as const)));

    const hasil: ImporLinkHasil = { disimpan: 0, dihapus: 0, gagal: [] };
    const baris: { nomor: number; nis: string; url: string }[] = [];
    sheet.eachRow((row, nomor) => {
      if (nomor === 1) return;
      const nis = row.getCell(kolomNis).text.trim();
      const sel = row.getCell(kolomLink);
      const hyper = typeof sel.value === 'object' && sel.value && 'hyperlink' in sel.value ? String((sel.value as { hyperlink: string }).hyperlink) : '';
      const url = (hyper || sel.text).trim();
      if (!nis && !url) return;
      baris.push({ nomor, nis, url });
    });

    for (const b of baris) {
      const siswaId = siswaByNis.get(b.nis);
      if (!siswaId) {
        hasil.gagal.push({ baris: b.nomor, nis: b.nis, alasan: 'NIS tidak ditemukan di kelas XII' });
        continue;
      }
      if (b.url && !POLA_LINK_GOOGLE.test(b.url)) {
        hasil.gagal.push({ baris: b.nomor, nis: b.nis, alasan: 'Link bukan dari docs.google.com / drive.google.com' });
        continue;
      }
      if (!b.url) {
        const del = await this.prisma.linkSpreadsheetUKK.deleteMany({ where: { tahapanId, siswaId } });
        hasil.dihapus += del.count;
        continue;
      }
      await this.prisma.linkSpreadsheetUKK.upsert({
        where: { tahapanId_siswaId: { tahapanId, siswaId } },
        create: { tahapanId, siswaId, url: b.url },
        update: { url: b.url },
      });
      hasil.disimpan++;
    }
    return hasil;
  }

  async milikSaya(userId: string) {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId }, select: { id: true } });
    const pakai = await this.prisma.linkSpreadsheetUKK.findMany({ distinct: ['tahapanId'], select: { tahapanId: true } });
    const milik = siswa
      ? await this.prisma.linkSpreadsheetUKK.findMany({ where: { siswaId: siswa.id }, select: { tahapanId: true, url: true } })
      : [];
    return {
      tahapanPakaiLink: pakai.map((p) => p.tahapanId),
      link: Object.fromEntries(milik.map((m) => [m.tahapanId, m.url])),
    };
  }

  async linkUntukSubmit(userId: string, tahapanId: string | undefined) {
    if (!tahapanId) return null;
    const siswa = await this.prisma.siswa.findUnique({ where: { userId }, select: { id: true } });
    if (!siswa) return null;
    const siswaId = siswa.id;
    const ada = await this.prisma.linkSpreadsheetUKK.findFirst({ where: { tahapanId }, select: { id: true } });
    if (!ada) return null;
    const milik = await this.prisma.linkSpreadsheetUKK.findUnique({
      where: { tahapanId_siswaId: { tahapanId, siswaId } },
      select: { url: true },
    });
    if (!milik) throw new BadRequestException('Link spreadsheet kamu untuk task ini belum disiapkan admin. Hubungi admin/pengawas.');
    return milik.url;
  }
}
