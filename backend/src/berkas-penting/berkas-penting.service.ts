import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { extname, join } from 'path';
import * as fs from 'fs';
import { PrismaService } from '../prisma/prisma.service';

export const DIR_BERKAS_PENTING = join(process.cwd(), 'storage', 'berkas-penting');

export type Pengguna = { id: string; role: string };

const pilihBerkas = {
  id: true,
  nama: true,
  fileName: true,
  mime: true,
  ukuran: true,
  link: true,
  unduhan: true,
  createdAt: true,
  uploaderId: true,
  folder: { select: { id: true, nama: true, pengumpulan: true, jenisPengumpulan: true, batas: true, pembuatId: true } },
  uploader: { select: { nama: true, role: true, siswa: { select: { kelas: { select: { nama: true } } } } } },
} as const;

type FolderInfo = { id: string; nama: string; parentId: string | null; pengumpulan: boolean; jenisPengumpulan: string; batas: Date | null; pembuatId: string | null };

const JENIS = ['BERKAS', 'LINK'] as const;

function bacaJenis(v: unknown) {
  if (v === undefined || v === null || v === '') return 'BERKAS';
  if (typeof v !== 'string' || !(JENIS as readonly string[]).includes(v)) throw new BadRequestException('Jenis pengumpulan tidak valid');
  return v;
}

function bacaLink(v: unknown) {
  const teks = typeof v === 'string' ? v.trim() : '';
  if (!teks) throw new BadRequestException('Link wajib diisi');
  if (teks.length > 1000) throw new BadRequestException('Link maksimal 1000 karakter');
  let url: URL;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(teks) ? teks : `https://${teks}`); } catch { throw new BadRequestException('Link tidak valid'); }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new BadRequestException('Link harus diawali http:// atau https://');
  if (!url.hostname.includes('.')) throw new BadRequestException('Link tidak valid');
  return url;
}

function bersihNama(v: unknown, label: string) {
  const nama = typeof v === 'string' ? v.trim().replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ') : '';
  if (!nama) throw new BadRequestException(`${label} wajib diisi`);
  if (nama.length > 150) throw new BadRequestException(`${label} maksimal 150 karakter`);
  return nama;
}

function bacaBatas(v: unknown): Date | null {
  if (v === null || v === undefined || v === '') return null;
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) throw new BadRequestException('Batas waktu tidak valid');
  return d;
}

const isAdmin = (u: Pengguna) => u.role === 'ADMIN';
const isGuru = (u: Pengguna) => u.role === 'GURU';
const isSiswa = (u: Pengguna) => u.role === 'SISWA';
const lewatBatas = (f: { batas: Date | null } | null) => !!f?.batas && f.batas.getTime() < Date.now();

@Injectable()
export class BerkasPentingService {
  constructor(private readonly prisma: PrismaService) {}

  private pilihFolder = { id: true, nama: true, parentId: true, pengumpulan: true, jenisPengumpulan: true, batas: true, pembuatId: true } as const;

  private async pastikanFolder(id?: string | null): Promise<FolderInfo | null> {
    if (!id) return null;
    const f = await this.prisma.folderBerkas.findUnique({ where: { id }, select: this.pilihFolder });
    if (!f) throw new NotFoundException('Folder tidak ditemukan');
    return f;
  }

  private bisaKelolaFolder(u: Pengguna, f: FolderInfo | null) {
    if (isAdmin(u)) return true;
    if (!isGuru(u)) return false;
    return !f || f.pembuatId === u.id;
  }

  private bisaUnggah(u: Pengguna, f: FolderInfo | null) {
    if (isSiswa(u)) return !!f?.pengumpulan && !lewatBatas(f);
    return this.bisaKelolaFolder(u, f);
  }

  private folderLink(f: FolderInfo | null) {
    return !!f?.pengumpulan && f.jenisPengumpulan === 'LINK';
  }

  private izin(u: Pengguna, f: FolderInfo | null) {
    const boleh = this.bisaUnggah(u, f);
    return {
      buatFolder: this.bisaKelolaFolder(u, f),
      unggah: boleh && !(isSiswa(u) && this.folderLink(f)),
      link: boleh && this.folderLink(f),
    };
  }

  private bisaHapusBerkas(u: Pengguna, b: { uploaderId: string; folder: { pengumpulan: boolean; batas: Date | null; pembuatId: string | null } | null }) {
    if (isAdmin(u)) return true;
    if (isSiswa(u)) return b.uploaderId === u.id && !!b.folder?.pengumpulan && !lewatBatas(b.folder);
    if (isGuru(u)) return b.uploaderId === u.id || (!!b.folder && b.folder.pembuatId === u.id);
    return false;
  }

  private filterLihat(u: Pengguna) {
    if (!isSiswa(u)) return {};
    return { OR: [{ uploader: { role: { not: 'SISWA' as const } } }, { uploaderId: u.id }] };
  }

  private async jejak(id: string) {
    const hasil: { id: string; nama: string }[] = [];
    let cur: string | null = id;
    let batas = 0;
    while (cur && batas++ < 30) {
      const f: { id: string; nama: string; parentId: string | null } | null = await this.prisma.folderBerkas.findUnique({ where: { id: cur }, select: { id: true, nama: true, parentId: true } });
      if (!f) break;
      hasil.unshift({ id: f.id, nama: f.nama });
      cur = f.parentId;
    }
    return hasil;
  }

  private async keturunan(id: string) {
    const semua = [id];
    let lapis = [id];
    while (lapis.length) {
      const anak = await this.prisma.folderBerkas.findMany({ where: { parentId: { in: lapis } }, select: { id: true } });
      lapis = anak.map((a) => a.id);
      semua.push(...lapis);
    }
    return semua;
  }

  private bentuk(u: Pengguna, b: {
    id: string; nama: string; fileName: string; mime: string; ukuran: number; link: string | null; unduhan: number; createdAt: Date; uploaderId: string;
    folder: { id: string; nama: string; pengumpulan: boolean; jenisPengumpulan: string; batas: Date | null; pembuatId: string | null } | null;
    uploader: { nama: string; role: string; siswa: { kelas: { nama: string } | null } | null } | null;
  }) {
    const bisaHapus = this.bisaHapusBerkas(u, b);
    return {
      id: b.id,
      nama: b.nama,
      fileName: b.fileName,
      mime: b.mime,
      ukuran: b.ukuran,
      link: b.link,
      unduhan: b.unduhan,
      createdAt: b.createdAt,
      ext: b.link ? 'link' : extname(b.fileName).replace('.', '').toLowerCase(),
      folder: b.folder ? { id: b.folder.id, nama: b.folder.nama } : null,
      uploader: b.uploader ? { nama: b.uploader.nama, role: b.uploader.role, kelas: b.uploader.siswa?.kelas?.nama ?? null } : null,
      uploaderId: b.uploaderId,
      milikSaya: b.uploaderId === u.id,
      bisaHapus,
      bisaUbah: bisaHapus,
    };
  }

  private async bentukFolder(u: Pengguna, folders: (FolderInfo & { updatedAt: Date; _count: { berkas: number; anak: number } })[]) {
    const ids = folders.map((f) => f.id);
    const terlihat = new Map<string, number>();
    const pengirim = new Map<string, number>();
    if (ids.length) {
      if (isSiswa(u)) {
        const g = await this.prisma.berkasPenting.groupBy({ by: ['folderId'], where: { AND: [{ folderId: { in: ids } }, this.filterLihat(u)] }, _count: { _all: true } });
        g.forEach((x) => x.folderId && terlihat.set(x.folderId, x._count._all));
      } else {
        const g = await this.prisma.berkasPenting.groupBy({ by: ['folderId', 'uploaderId'], where: { folderId: { in: ids }, uploader: { role: 'SISWA' } } });
        g.forEach((x) => x.folderId && pengirim.set(x.folderId, (pengirim.get(x.folderId) ?? 0) + 1));
      }
    }
    return folders.map((f) => ({
      id: f.id,
      nama: f.nama,
      jumlahBerkas: isSiswa(u) ? terlihat.get(f.id) ?? 0 : f._count.berkas,
      jumlahFolder: f._count.anak,
      updatedAt: f.updatedAt,
      pengumpulan: f.pengumpulan,
      jenisPengumpulan: f.jenisPengumpulan,
      batas: f.batas,
      ditutup: lewatBatas(f),
      jumlahPengirim: isSiswa(u) ? undefined : pengirim.get(f.id) ?? 0,
      bisaKelola: this.bisaKelolaFolder(u, f),
    }));
  }

  private includeFolder = { _count: { select: { berkas: true, anak: true } } } as const;

  async daftar(u: Pengguna, folderId?: string, q?: string) {
    const cari = q?.trim();
    if (cari) {
      const [folders, berkas] = await Promise.all([
        this.prisma.folderBerkas.findMany({
          where: { nama: { contains: cari, mode: 'insensitive' } },
          orderBy: { nama: 'asc' },
          include: this.includeFolder,
        }),
        this.prisma.berkasPenting.findMany({
          where: { AND: [{ nama: { contains: cari, mode: 'insensitive' } }, this.filterLihat(u)] },
          orderBy: { createdAt: 'desc' },
          select: pilihBerkas,
          take: 200,
        }),
      ]);
      return {
        folder: null,
        jejak: [],
        staf: !isSiswa(u),
      izin: { buatFolder: false, unggah: false, link: false },
        folders: await this.bentukFolder(u, folders),
        berkas: berkas.map((b) => this.bentuk(u, b)),
      };
    }
    const folder = await this.pastikanFolder(folderId);
    const [folders, berkas, jejak] = await Promise.all([
      this.prisma.folderBerkas.findMany({
        where: { parentId: folder?.id ?? null },
        orderBy: { nama: 'asc' },
        include: this.includeFolder,
      }),
      this.prisma.berkasPenting.findMany({
        where: { AND: [{ folderId: folder?.id ?? null }, this.filterLihat(u)] },
        orderBy: folder && !isSiswa(u) ? [{ uploader: { nama: 'asc' } }, { createdAt: 'desc' }] : { createdAt: 'desc' },
        select: pilihBerkas,
      }),
      folder ? this.jejak(folder.id) : Promise.resolve([]),
    ]);
    return {
      folder: folder ? { id: folder.id, nama: folder.nama, parentId: folder.parentId, pengumpulan: folder.pengumpulan, jenisPengumpulan: folder.jenisPengumpulan, batas: folder.batas, ditutup: lewatBatas(folder), bisaKelola: this.bisaKelolaFolder(u, folder) } : null,
      jejak,
      staf: !isSiswa(u),
      izin: this.izin(u, folder),
      folders: await this.bentukFolder(u, folders),
      berkas: berkas.map((b) => this.bentuk(u, b)),
    };
  }

  async ringkasan(u: Pengguna) {
    const umum = { uploader: { role: { not: 'SISWA' as const } } };
    const [agg, folders, terbaru] = await Promise.all([
      this.prisma.berkasPenting.aggregate({ where: umum, _count: { _all: true }, _sum: { ukuran: true } }),
      this.prisma.folderBerkas.findMany({
        where: { parentId: null },
        orderBy: [{ pengumpulan: 'desc' }, { nama: 'asc' }],
        take: 6,
        include: this.includeFolder,
      }),
      this.prisma.berkasPenting.findMany({ where: umum, orderBy: { createdAt: 'desc' }, take: 5, select: pilihBerkas }),
    ]);
    return {
      totalBerkas: agg._count._all,
      totalUkuran: agg._sum.ukuran ?? 0,
      folders: await this.bentukFolder(u, folders),
      terbaru: terbaru.map((b) => this.bentuk(u, b)),
      bisaKelola: !isSiswa(u),
    };
  }

  async buatFolder(u: Pengguna, body: { nama?: unknown; parentId?: string; pengumpulan?: unknown; jenisPengumpulan?: unknown; batas?: unknown }) {
    const parent = await this.pastikanFolder(body.parentId || null);
    if (!this.bisaKelolaFolder(u, parent)) throw new ForbiddenException('Tidak boleh membuat folder di sini');
    const pengumpulan = body.pengumpulan === true;
    return this.prisma.folderBerkas.create({
      data: {
        nama: bersihNama(body.nama, 'Nama folder'),
        parentId: parent?.id ?? null,
        pengumpulan,
        jenisPengumpulan: pengumpulan ? bacaJenis(body.jenisPengumpulan) : 'BERKAS',
        batas: pengumpulan ? bacaBatas(body.batas) : null,
        pembuatId: u.id,
      },
    });
  }

  async ubahFolder(u: Pengguna, id: string, body: { nama?: unknown; pengumpulan?: unknown; jenisPengumpulan?: unknown; batas?: unknown }) {
    const f = await this.pastikanFolder(id);
    if (!this.bisaKelolaFolder(u, f)) throw new ForbiddenException('Folder ini bukan milik Anda');
    const data: { nama: string; pengumpulan?: boolean; jenisPengumpulan?: string; batas?: Date | null } = { nama: bersihNama(body.nama, 'Nama folder') };
    if (typeof body.pengumpulan === 'boolean') {
      data.pengumpulan = body.pengumpulan;
      data.batas = body.pengumpulan ? bacaBatas(body.batas) : null;
      if (!body.pengumpulan) data.jenisPengumpulan = 'BERKAS';
    }
    if (body.jenisPengumpulan !== undefined && (data.pengumpulan ?? f?.pengumpulan)) data.jenisPengumpulan = bacaJenis(body.jenisPengumpulan);
    return this.prisma.folderBerkas.update({ where: { id }, data });
  }

  async hapusFolder(u: Pengguna, id: string) {
    const f = await this.pastikanFolder(id);
    if (!this.bisaKelolaFolder(u, f)) throw new ForbiddenException('Folder ini bukan milik Anda');
    const ids = await this.keturunan(id);
    const berkas = await this.prisma.berkasPenting.findMany({ where: { folderId: { in: ids }, path: { not: '' } }, select: { path: true } });
    await this.prisma.folderBerkas.delete({ where: { id } });
    await Promise.all(berkas.map((b) => fs.promises.unlink(join(DIR_BERKAS_PENTING, b.path)).catch(() => undefined)));
    return { ok: true, terhapus: berkas.length };
  }

  async unggah(u: Pengguna, files: Express.Multer.File[], folderId: string | undefined) {
    try {
      if (!files?.length) throw new BadRequestException('Pilih minimal satu berkas');
      const folder = await this.pastikanFolder(folderId || null);
      if (!this.bisaUnggah(u, folder)) {
        if (isSiswa(u) && folder?.pengumpulan) throw new ForbiddenException('Batas waktu unggah folder ini sudah lewat');
        if (isSiswa(u)) throw new ForbiddenException('Folder ini tidak mengizinkan siswa mengunggah');
        throw new ForbiddenException('Tidak boleh mengunggah ke folder ini');
      }
      if (isSiswa(u) && this.folderLink(folder)) throw new ForbiddenException('Folder ini hanya menerima link, bukan berkas');
      const dibuat = await this.prisma.$transaction(files.map((f) => {
        const asli = Buffer.from(f.originalname, 'latin1').toString('utf8');
        return this.prisma.berkasPenting.create({
          data: {
            nama: asli.slice(0, 150),
            fileName: asli,
            path: f.filename,
            mime: f.mimetype || 'application/octet-stream',
            ukuran: f.size,
            folderId: folder?.id ?? null,
            uploaderId: u.id,
          },
          select: pilihBerkas,
        });
      }));
      return dibuat.map((b) => this.bentuk(u, b));
    } catch (e) {
      await Promise.all((files ?? []).map((f) => fs.promises.unlink(f.path).catch(() => undefined)));
      throw e;
    }
  }

  async kirimLink(u: Pengguna, body: { folderId?: unknown; url?: unknown; nama?: unknown }) {
    const folder = await this.pastikanFolder(typeof body.folderId === 'string' && body.folderId ? body.folderId : null);
    if (!this.folderLink(folder)) throw new BadRequestException('Folder ini tidak menerima link');
    if (!this.bisaUnggah(u, folder)) {
      if (isSiswa(u)) throw new ForbiddenException('Batas waktu pengumpulan folder ini sudah lewat');
      throw new ForbiddenException('Tidak boleh mengirim link ke folder ini');
    }
    const url = bacaLink(body.url);
    const judul = typeof body.nama === 'string' && body.nama.trim() ? bersihNama(body.nama, 'Judul link') : bersihNama(url.hostname.replace(/^www\./, ''), 'Judul link');
    const b = await this.prisma.berkasPenting.create({
      data: { nama: judul, fileName: '', path: '', mime: 'text/uri-list', ukuran: 0, link: url.toString(), folderId: folder!.id, uploaderId: u.id },
      select: pilihBerkas,
    });
    return this.bentuk(u, b);
  }

  private async ambilBerkas(id: string) {
    const b = await this.prisma.berkasPenting.findUnique({
      where: { id },
      select: { path: true, uploaderId: true, folder: { select: { pengumpulan: true, batas: true, pembuatId: true } } },
    });
    if (!b) throw new NotFoundException('Berkas tidak ditemukan');
    return b;
  }

  async ubahBerkas(u: Pengguna, id: string, nama: unknown) {
    const b = await this.ambilBerkas(id);
    if (!this.bisaHapusBerkas(u, b)) throw new ForbiddenException('Tidak boleh mengubah berkas ini');
    const hasil = await this.prisma.berkasPenting.update({ where: { id }, data: { nama: bersihNama(nama, 'Nama berkas') }, select: pilihBerkas });
    return this.bentuk(u, hasil);
  }

  async hapusBerkas(u: Pengguna, id: string) {
    const b = await this.ambilBerkas(id);
    if (!this.bisaHapusBerkas(u, b)) throw new ForbiddenException('Tidak boleh menghapus berkas ini');
    await this.prisma.berkasPenting.delete({ where: { id } });
    if (b.path) await fs.promises.unlink(join(DIR_BERKAS_PENTING, b.path)).catch(() => undefined);
    return { ok: true };
  }

  async ambilUntukUnduh(u: Pengguna, id: string, hitung = true) {
    const b = await this.prisma.berkasPenting.findUnique({
      where: { id },
      select: { nama: true, fileName: true, path: true, mime: true, ukuran: true, link: true, uploaderId: true, uploader: { select: { role: true } } },
    });
    if (!b) throw new NotFoundException('Berkas tidak ditemukan');
    if (isSiswa(u) && b.uploader.role === 'SISWA' && b.uploaderId !== u.id) throw new NotFoundException('Berkas tidak ditemukan');
    if (b.link || !b.path) throw new BadRequestException('Item ini berupa link, buka langsung tautannya');
    const lokasi = join(DIR_BERKAS_PENTING, b.path);
    if (!fs.existsSync(lokasi)) throw new NotFoundException('Berkas tidak ditemukan di server');
    if (hitung) await this.prisma.berkasPenting.update({ where: { id }, data: { unduhan: { increment: 1 } } });
    const ext = extname(b.fileName);
    const nama = ext && !b.nama.toLowerCase().endsWith(ext.toLowerCase()) ? `${b.nama}${ext}` : b.nama;
    return { lokasi, nama, mime: b.mime, ukuran: b.ukuran, ext: ext.replace('.', '').toLowerCase() };
  }
}
