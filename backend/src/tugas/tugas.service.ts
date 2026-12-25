import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { NotificationType } from '../../generated/prisma/client';
import { CreateTugasDto } from './dto/create-tugas.dto';
import { UpdateTugasDto } from './dto/update-tugas.dto';
import { SubmitTugasDto } from './dto/submit-tugas.dto';
import { SpreadsheetImportService } from './spreadsheet-import.service';

type Actor = { id: string; role: string };

interface SoalInput {
  pertanyaan: string;
  pilihanA?: string;
  pilihanB?: string;
  pilihanC?: string;
  pilihanD?: string;
  jawabanBenar?: string;
}

interface JawabanInput {
  soalId: string;
  jawabanPilihan?: string;
  jawabanEssay?: string;
}

interface SpreadsheetStarterLinkInput {
  siswaId: string;
  url: string;
}

const INCLUDE_KELAS_LIST = { select: { id: true, nama: true }, orderBy: { nama: 'asc' as const } };
const INCLUDE_CREATED_BY = { select: { id: true, nama: true, role: true } } as const;
const SOAL_ORDER = { orderBy: { urutan: 'asc' as const } };

function parseJsonArray<T>(raw: string | undefined, label: string): T[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new BadRequestException(`Format ${label} tidak valid`);
  }
  if (!Array.isArray(parsed)) throw new BadRequestException(`Format ${label} tidak valid`);
  return parsed as T[];
}

const NEEDS_SOAL = new Set(['PILIHAN_GANDA', 'ESSAY']);
const TOLERANSI_MS = 90 * 1000;

function aturKuis(dto: { durasiMenit?: string; acakSoal?: string; mulaiAt?: string }, tipe: string) {
  const hasil: { durasiMenit?: number | null; acakSoal?: boolean; mulaiAt?: Date | null } = {};
  if (dto.durasiMenit !== undefined) {
    const n = dto.durasiMenit === '' ? null : Number(dto.durasiMenit);
    if (n !== null && (!Number.isInteger(n) || n < 1 || n > 600)) throw new BadRequestException('Durasi kuis 1 sampai 600 menit');
    hasil.durasiMenit = NEEDS_SOAL.has(tipe) ? n : null;
  }
  if (dto.acakSoal !== undefined) hasil.acakSoal = NEEDS_SOAL.has(tipe) && (dto.acakSoal === 'true' || dto.acakSoal === '1');
  if (dto.mulaiAt !== undefined) {
    const d = dto.mulaiAt ? new Date(dto.mulaiAt) : null;
    if (d && Number.isNaN(d.getTime())) throw new BadRequestException('Waktu mulai tidak valid');
    hasil.mulaiAt = NEEDS_SOAL.has(tipe) ? d : null;
  }
  return hasil;
}

function acak<T>(arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

@Injectable()
export class TugasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly spreadsheetImportService: SpreadsheetImportService,
  ) {}

  private async siswaKelasId(userId: string): Promise<string | null> {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId }, select: { kelasId: true } });
    return siswa?.kelasId ?? null;
  }

  private async notifySiswaBaru(kelasIds: string[], title: string, message: string) {
    const siswaUsers = await this.prisma.siswa.findMany({
      where: { userId: { not: null }, ...(kelasIds.length ? { kelasId: { in: kelasIds } } : {}) },
      select: { userId: true },
    });
    await this.notificationService.createMany(
      siswaUsers.map((s) => s.userId!),
      { title, message, type: NotificationType.TUGAS, link: '/materi?tab=tugas' },
    );
  }

  private async assertGuruMapel(actor: Actor, mapel: string) {
    if (actor.role !== 'GURU') return;
    const guru = await this.prisma.guru.findUnique({ where: { userId: actor.id } });
    const allowed = guru
      ? await this.prisma.guruMapel.findMany({ where: { guruId: guru.id }, select: { nama: true } })
      : [];
    if (!allowed.some((a) => a.nama === mapel)) {
      throw new ForbiddenException('Anda tidak terdaftar sebagai pengampu mata pelajaran ini');
    }
  }

  private assertOwnerOrAdmin(actor: Actor, createdById: string) {
    if (actor.role === 'GURU' && createdById !== actor.id) {
      throw new ForbiddenException('Anda hanya bisa mengubah tugas buatan sendiri');
    }
  }

  private async replaceSoal(tugasId: string, tipe: string, soalJson: string | undefined) {
    if (!NEEDS_SOAL.has(tipe)) return;
    const soal = parseJsonArray<SoalInput>(soalJson, 'soal');

    const existing = await this.prisma.tugasSoal.findMany({ where: { tugasId }, orderBy: { urutan: 'asc' } });

    const updateCount = Math.min(existing.length, soal.length);
    for (let i = 0; i < updateCount; i++) {
      const s = soal[i];
      await this.prisma.tugasSoal.update({
        where: { id: existing[i].id },
        data: {
          urutan: i,
          pertanyaan: s.pertanyaan,
          pilihanA: s.pilihanA,
          pilihanB: s.pilihanB,
          pilihanC: s.pilihanC,
          pilihanD: s.pilihanD,
          jawabanBenar: s.jawabanBenar,
        },
      });
    }

    if (soal.length > existing.length) {
      await this.prisma.tugasSoal.createMany({
        data: soal.slice(existing.length).map((s, i) => ({
          tugasId,
          urutan: existing.length + i,
          pertanyaan: s.pertanyaan,
          pilihanA: s.pilihanA,
          pilihanB: s.pilihanB,
          pilihanC: s.pilihanC,
          pilihanD: s.pilihanD,
          jawabanBenar: s.jawabanBenar,
        })),
      });
    } else if (existing.length > soal.length) {
      await this.prisma.tugasSoal.deleteMany({
        where: { id: { in: existing.slice(soal.length).map((s) => s.id) } },
      });
    }
  }

  private async replaceSpreadsheetStarters(tugasId: string, tipe: string, linksJson: string | undefined) {
    if (tipe !== 'SPREADSHEET' || linksJson === undefined) return [];
    const links = parseJsonArray<SpreadsheetStarterLinkInput>(linksJson, 'spreadsheetStarterLinks');

    const withUrl = links.filter((l) => l.siswaId && l.url && l.url.trim());
    const siswaIdsWithUrl = new Set(withUrl.map((l) => l.siswaId));

    await this.prisma.tugasSpreadsheetStarter.deleteMany({
      where: { tugasId, siswaId: { notIn: withUrl.length ? Array.from(siswaIdsWithUrl) : ['__none__'] } },
    });

    const errors: { siswaId: string; message: string }[] = [];
    for (const link of withUrl) {
      try {
        const snapshot = await this.spreadsheetImportService.importFromGoogleSheetsUrl(link.url.trim());
        await this.prisma.tugasSpreadsheetStarter.upsert({
          where: { tugasId_siswaId: { tugasId, siswaId: link.siswaId } },
          create: { tugasId, siswaId: link.siswaId, snapshot, sourceUrl: link.url.trim() },
          update: { snapshot, sourceUrl: link.url.trim() },
        });
      } catch (e) {
        errors.push({ siswaId: link.siswaId, message: e instanceof BadRequestException ? e.message : 'Gagal mengimpor link' });
      }
    }
    return errors;
  }

  private async simpanJawabanSoal(tugasId: string, submisiId: string, tipe: string, jawabanJson: string | undefined) {
    const jawaban = parseJsonArray<JawabanInput>(jawabanJson, 'jawaban');
    const soalList = await this.prisma.tugasSoal.findMany({
      where: { tugasId },
      select: { id: true, jawabanBenar: true },
    });
    const soalIds = new Set(soalList.map((s) => s.id));
    const jawabanValid = jawaban.filter((j) => j.soalId && soalIds.has(j.soalId));

    await this.prisma.tugasJawaban.deleteMany({ where: { submisiId } });
    if (jawabanValid.length > 0) {
      await this.prisma.tugasJawaban.createMany({
        data: jawabanValid.map((j) => ({
          submisiId,
          soalId: j.soalId,
          jawabanPilihan: j.jawabanPilihan,
          jawabanEssay: j.jawabanEssay,
        })),
      });
    }

    if (tipe === 'PILIHAN_GANDA') {
      const totalSoal = soalList.length;
      const jumlahBenar = soalList.filter((s) => {
        const j = jawabanValid.find((x) => x.soalId === s.id);
        return !!s.jawabanBenar && j?.jawabanPilihan === s.jawabanBenar;
      }).length;
      const nilai = totalSoal > 0 ? Math.round((jumlahBenar / totalSoal) * 100) : 0;
      await this.prisma.tugasSubmisi.update({ where: { id: submisiId }, data: { nilai } });
    }
  }

  async findAll(actor: Actor) {
    if (actor.role === 'SISWA') {
      const kelasId = await this.siswaKelasId(actor.id);
      const siswa = await this.prisma.siswa.findUnique({ where: { userId: actor.id }, select: { id: true } });
      const list = await this.prisma.tugas.findMany({
        where: {
          OR: [
            { kelasList: { none: {} } },
            ...(kelasId ? [{ kelasList: { some: { id: kelasId } } }] : []),
          ],
        },
        orderBy: [{ deadline: 'asc' }],
        include: {
          kelasList: INCLUDE_KELAS_LIST,
          createdBy: INCLUDE_CREATED_BY,
          submisi: siswa ? { where: { siswaId: siswa.id }, include: { jawaban: { include: { soal: true } } } } : false,
          soal: {
            ...SOAL_ORDER,
            select: { id: true, urutan: true, pertanyaan: true, pilihanA: true, pilihanB: true, pilihanC: true, pilihanD: true },
          },
          _count: { select: { submisi: true } },
          sesi: siswa ? { where: { siswaId: siswa.id } } : false,
        },
      });
      return list.map((t) => {
        const sesi = Array.isArray(t.sesi) ? t.sesi[0] : undefined;
        const sudah = Array.isArray(t.submisi) && t.submisi.length > 0;
        return {
          ...t,
          soal: this.perluMulai(t) && !sesi && !sudah ? [] : this.urutkan(t.soal, sesi?.urutan),
          sesi: sesi ? { mulaiAt: sesi.mulaiAt, batasAt: this.batasSesi(t, sesi.mulaiAt) } : null,
        };
      });
    }
    return this.prisma.tugas.findMany({
      where: actor.role === 'GURU' ? { createdById: actor.id } : undefined,
      orderBy: [{ deadline: 'asc' }],
      include: {
        kelasList: INCLUDE_KELAS_LIST,
        createdBy: INCLUDE_CREATED_BY,
        soal: SOAL_ORDER,
        _count: { select: { submisi: true } },
      },
    });
  }

  async findOne(id: string, actor: Actor) {
    const tugas = await this.prisma.tugas.findUnique({
      where: { id },
      include: { kelasList: INCLUDE_KELAS_LIST, createdBy: INCLUDE_CREATED_BY, soal: SOAL_ORDER, spreadsheetStarters: { select: { siswaId: true, sourceUrl: true } } },
    });
    if (!tugas) throw new NotFoundException('Tugas tidak ditemukan');

    if (actor.role === 'GURU' && tugas.createdById !== actor.id) {
      throw new ForbiddenException('Tugas ini bukan buatan Anda');
    }
    if (actor.role === 'SISWA' && tugas.kelasList.length > 0) {
      const kelasId = await this.siswaKelasId(actor.id);
      if (!kelasId || !tugas.kelasList.some((k) => k.id === kelasId)) {
        throw new ForbiddenException('Tugas ini bukan untuk kelasmu');
      }
    }
    if (actor.role === 'SISWA') {
      const siswa = await this.prisma.siswa.findUnique({ where: { userId: actor.id }, select: { id: true } });
      const [submisi, sesi] = siswa
        ? await Promise.all([
            this.prisma.tugasSubmisi.findMany({
              where: { tugasId: id, siswaId: siswa.id },
              include: { jawaban: { include: { soal: true } } },
            }),
            this.prisma.tugasSesi.findUnique({ where: { tugasId_siswaId: { tugasId: id, siswaId: siswa.id } } }),
          ])
        : [[], null];
      const personal = siswa && tugas.tipe === 'SPREADSHEET'
        ? await this.prisma.tugasSpreadsheetStarter.findUnique({
            where: { tugasId_siswaId: { tugasId: id, siswaId: siswa.id } },
            select: { snapshot: true },
          })
        : null;
      const soalAman = tugas.soal.map(({ jawabanBenar: _jawabanBenar, ...rest }) => rest);
      const soal = this.perluMulai(tugas) && !sesi && !submisi.length ? [] : this.urutkan(soalAman, sesi?.urutan);
      return {
        ...tugas,
        ...(personal ? { starterSpreadsheet: personal.snapshot } : {}),
        submisi,
        soal,
        sesi: sesi ? { mulaiAt: sesi.mulaiAt, batasAt: this.batasSesi(tugas, sesi.mulaiAt) } : null,
      };
    }
    return tugas;
  }

  private perluMulai(t: { tipe: string; durasiMenit: number | null; mulaiAt: Date | null; acakSoal: boolean }) {
    return NEEDS_SOAL.has(t.tipe) && (!!t.durasiMenit || !!t.mulaiAt || t.acakSoal);
  }

  private urutkan<T extends { id: string }>(soal: T[], urutan: unknown) {
    if (!Array.isArray(urutan)) return soal;
    const posisi = new Map((urutan as string[]).map((id, i) => [id, i]));
    return [...soal].sort((a, b) => (posisi.get(a.id) ?? 9999) - (posisi.get(b.id) ?? 9999));
  }

  private batasSesi(tugas: { durasiMenit: number | null; deadline: Date }, mulaiAt: Date) {
    const batas = tugas.durasiMenit ? new Date(mulaiAt.getTime() + tugas.durasiMenit * 60000) : tugas.deadline;
    return batas < tugas.deadline ? batas : tugas.deadline;
  }

  async mulaiKuis(userId: string, tugasId: string) {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId }, select: { id: true, kelasId: true } });
    if (!siswa) throw new ForbiddenException('Profil siswa tidak ditemukan');
    const tugas = await this.prisma.tugas.findUnique({
      where: { id: tugasId },
      include: { kelasList: { select: { id: true } }, soal: { ...SOAL_ORDER, select: { id: true, urutan: true, pertanyaan: true, pilihanA: true, pilihanB: true, pilihanC: true, pilihanD: true } } },
    });
    if (!tugas) throw new NotFoundException('Tugas tidak ditemukan');
    if (tugas.kelasList.length && !tugas.kelasList.some((k) => k.id === siswa.kelasId)) throw new ForbiddenException('Tugas ini bukan untuk kelasmu');
    if (!NEEDS_SOAL.has(tugas.tipe)) throw new BadRequestException('Tugas ini bukan kuis');
    const sekarang = new Date();
    if (tugas.mulaiAt && tugas.mulaiAt > sekarang) throw new BadRequestException('Kuis belum dibuka');
    const sudah = await this.prisma.tugasSubmisi.findUnique({ where: { tugasId_siswaId: { tugasId, siswaId: siswa.id } }, select: { id: true } });
    let sesi = await this.prisma.tugasSesi.findUnique({ where: { tugasId_siswaId: { tugasId, siswaId: siswa.id } } });
    if (!sesi) {
      if (sudah) throw new BadRequestException('Kuis sudah dikerjakan');
      if (tugas.deadline < sekarang) throw new BadRequestException('Batas waktu kuis sudah lewat');
      const urutan = (tugas.acakSoal ? acak(tugas.soal) : tugas.soal).map((s) => s.id);
      sesi = await this.prisma.tugasSesi.create({ data: { tugasId, siswaId: siswa.id, urutan } });
    }
    return {
      mulaiAt: sesi.mulaiAt,
      batasAt: this.batasSesi(tugas, sesi.mulaiAt),
      soal: this.urutkan(tugas.soal, sesi.urutan),
    };
  }

  async create(dto: CreateTugasDto, fileUrl: string | undefined, fileName: string | undefined, actor: Actor) {
    await this.assertGuruMapel(actor, dto.mapel);
    const tipe = dto.tipe || 'SUBMIT';
    const kelasIds = dto.kelasIds ?? [];
    const tugas = await this.prisma.tugas.create({
      data: {
        mapel: dto.mapel,
        kelasList: kelasIds.length ? { connect: kelasIds.map((id) => ({ id })) } : undefined,
        judul: dto.judul,
        deskripsi: dto.deskripsi,
        deadline: new Date(dto.deadline),
        tipe,
        fileUrl,
        fileName,
        starterSpreadsheet: dto.starterSpreadsheet,
        starterSpreadsheetSourceUrl: dto.starterSpreadsheetSourceUrl,
        ...aturKuis(dto, tipe),
        createdById: actor.id,
      },
    });
    await this.replaceSoal(tugas.id, tipe, dto.soal);
    const spreadsheetStarterErrors = await this.replaceSpreadsheetStarters(tugas.id, tipe, dto.spreadsheetStarterLinks);
    await this.notifySiswaBaru(kelasIds, 'Tugas baru', `${dto.mapel} — ${dto.judul}`);
    const result = await this.prisma.tugas.findUnique({
      where: { id: tugas.id },
      include: { kelasList: INCLUDE_KELAS_LIST, createdBy: INCLUDE_CREATED_BY, soal: SOAL_ORDER, spreadsheetStarters: { select: { siswaId: true, sourceUrl: true } } },
    });
    return { ...result, spreadsheetStarterErrors };
  }

  async update(id: string, dto: UpdateTugasDto, fileUrl: string | undefined, fileName: string | undefined, actor: Actor) {
    const existing = await this.prisma.tugas.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Tugas tidak ditemukan');
    this.assertOwnerOrAdmin(actor, existing.createdById);
    if (dto.mapel !== undefined) await this.assertGuruMapel(actor, dto.mapel);


    const tugas = await this.prisma.tugas.update({
      where: { id },
      data: {
        ...(dto.mapel !== undefined ? { mapel: dto.mapel } : {}),
        ...(dto.kelasIds !== undefined ? { kelasList: { set: dto.kelasIds.map((id) => ({ id })) } } : {}),
        ...(dto.judul !== undefined ? { judul: dto.judul } : {}),
        ...(dto.deskripsi !== undefined ? { deskripsi: dto.deskripsi } : {}),
        ...(dto.deadline !== undefined ? { deadline: new Date(dto.deadline) } : {}),
        ...(dto.tipe !== undefined ? { tipe: dto.tipe } : {}),
        ...(dto.starterSpreadsheet !== undefined ? { starterSpreadsheet: dto.starterSpreadsheet } : {}),
        ...(dto.starterSpreadsheetSourceUrl !== undefined ? { starterSpreadsheetSourceUrl: dto.starterSpreadsheetSourceUrl } : {}),
        ...(fileUrl ? { fileUrl, fileName } : {}),
        ...aturKuis(dto, dto.tipe ?? existing.tipe),
      },
    });
    if (dto.soal !== undefined) {
      await this.replaceSoal(tugas.id, dto.tipe ?? existing.tipe, dto.soal);
    }
    const spreadsheetStarterErrors = await this.replaceSpreadsheetStarters(tugas.id, dto.tipe ?? existing.tipe, dto.spreadsheetStarterLinks);
    const result = await this.prisma.tugas.findUnique({
      where: { id: tugas.id },
      include: { kelasList: INCLUDE_KELAS_LIST, createdBy: INCLUDE_CREATED_BY, soal: SOAL_ORDER, spreadsheetStarters: { select: { siswaId: true, sourceUrl: true } } },
    });
    return { ...result, spreadsheetStarterErrors };
  }

  async remove(id: string, actor: Actor) {
    const existing = await this.prisma.tugas.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Tugas tidak ditemukan');
    this.assertOwnerOrAdmin(actor, existing.createdById);
    return this.prisma.tugas.delete({ where: { id } });
  }

  async findKelasSiswa(kelasIds: string[]) {
    if (kelasIds.length === 0) return [];
    return this.prisma.siswa.findMany({
      where: { kelasId: { in: kelasIds }, status: 'AKTIF' },
      select: { id: true, nama: true, nis: true },
      orderBy: [{ nama: 'asc' }],
    });
  }

  async findBelumMengumpulkan(id: string, actor: Actor) {
    const tugas = await this.prisma.tugas.findUnique({ where: { id }, include: { kelasList: { select: { id: true } } } });
    if (!tugas) throw new NotFoundException('Tugas tidak ditemukan');
    this.assertOwnerOrAdmin(actor, tugas.createdById);
    const kelasIds = tugas.kelasList.map((k) => k.id);

    const [target, submisi] = await Promise.all([
      this.prisma.siswa.findMany({
        where: kelasIds.length ? { kelasId: { in: kelasIds } } : {},
        select: {
          id: true,
          nama: true,
          kelas: { select: { id: true, nama: true } },
          user: { select: { id: true, nama: true, fotoProfil: true } },
        },
        orderBy: [{ kelas: { nama: 'asc' } }, { nama: 'asc' }],
      }),
      this.prisma.tugasSubmisi.findMany({ where: { tugasId: id }, select: { siswaId: true } }),
    ]);
    const sudahMengumpulkan = new Set(submisi.map((s) => s.siswaId));
    return target.filter((s) => !sudahMengumpulkan.has(s.id));
  }

  findAllSubmisi(actor: Actor) {
    return this.prisma.tugasSubmisi.findMany({
      where: actor.role === 'GURU' ? { tugas: { createdById: actor.id } } : undefined,
      orderBy: { submittedAt: 'desc' },
      include: {
        tugas: { select: { id: true, judul: true, tipe: true, mapel: true } },
        siswa: { include: { user: { select: { id: true, nama: true, fotoProfil: true } }, kelas: { select: { id: true, nama: true } } } },
        jawaban: { include: { soal: true } },
      },
    });
  }

  async findMySubmisi(userId: string) {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId } });
    if (!siswa) return [];
    return this.prisma.tugasSubmisi.findMany({
      where: { siswaId: siswa.id },
      orderBy: { submittedAt: 'desc' },
      include: {
        tugas: { select: { id: true, judul: true } },
        jawaban: { include: { soal: true } },
      },
    });
  }

  async submitTugas(userId: string, dto: SubmitTugasDto, fileUrl: string | undefined, fileName: string | undefined) {
    const siswa = await this.prisma.siswa.findUnique({ where: { userId } });
    if (!siswa) throw new ForbiddenException('Profil siswa tidak ditemukan');
    const tugas = await this.prisma.tugas.findUnique({ where: { id: dto.tugasId } });
    if (!tugas) throw new NotFoundException('Tugas tidak ditemukan');

    const isSpreadsheet = tugas.tipe === 'SPREADSHEET';
    const isSoalBased = NEEDS_SOAL.has(tugas.tipe);
    if (isSoalBased && tugas.mulaiAt && tugas.mulaiAt > new Date()) throw new BadRequestException('Kuis belum dibuka');
    if (isSoalBased && tugas.durasiMenit) {
      const sesi = await this.prisma.tugasSesi.findUnique({ where: { tugasId_siswaId: { tugasId: tugas.id, siswaId: siswa.id } } });
      if (!sesi) throw new BadRequestException('Mulai kuis terlebih dahulu');
      const sudah = await this.prisma.tugasSubmisi.findUnique({ where: { tugasId_siswaId: { tugasId: tugas.id, siswaId: siswa.id } }, select: { status: true } });
      if (sudah && sudah.status !== 'REVISI') throw new BadRequestException('Kuis sudah dikumpulkan');
      if (Date.now() > this.batasSesi(tugas, sesi.mulaiAt).getTime() + TOLERANSI_MS) throw new BadRequestException('Waktu kuis sudah habis');
    }
    const linkDrive = dto.driveUrl?.trim();
    if (!isSpreadsheet && !isSoalBased && !fileUrl && linkDrive) {
      if (!/^https:\/\/(drive|docs)\.google\.com\/\S+$/i.test(linkDrive)) {
        throw new BadRequestException('Link harus berupa link Google Drive (drive.google.com atau docs.google.com)');
      }
      fileUrl = linkDrive;
      fileName = 'Link Google Drive';
    }
    if (!isSpreadsheet && !isSoalBased && !fileUrl) throw new BadRequestException('Unggah file jawaban atau kirim link Google Drive');

    const data = isSpreadsheet
      ? {
          submittedSpreadsheet: dto.submittedSpreadsheet ?? '',
          fileUrl: null,
          fileName: null,
        }
      : isSoalBased
      ? { fileUrl: null, fileName: null, submittedSpreadsheet: null }
      : { fileUrl, fileName, submittedSpreadsheet: null };

    const submisi = await this.prisma.tugasSubmisi.upsert({
      where: { tugasId_siswaId: { tugasId: dto.tugasId, siswaId: siswa.id } },
      create: { tugasId: dto.tugasId, siswaId: siswa.id, catatan: dto.catatan, status: 'DITERIMA', ...data },
      update: { catatan: dto.catatan, status: 'DITERIMA', pesanRevisi: null, updatedAt: new Date(), ...data },
    });

    if (isSoalBased) {
      await this.simpanJawabanSoal(tugas.id, submisi.id, tugas.tipe, dto.jawaban);
    }

    await this.notificationService.create({
      userId: tugas.createdById,
      title: 'Tugas dikumpulkan',
      message: `${siswa.nama ?? 'Siswa'} mengumpulkan tugas "${tugas.judul}"`,
      type: NotificationType.TUGAS,
      link: '/materi?tab=tugas',
    });

    return this.prisma.tugasSubmisi.findUnique({
      where: { id: submisi.id },
      include: { tugas: { select: { id: true, judul: true } }, jawaban: { include: { soal: true } } },
    });
  }

  async updateStatusSubmisi(id: string, status: 'TERKIRIM' | 'DITERIMA' | 'REVISI', actor: Actor, pesanRevisi?: string) {
    const submisi = await this.prisma.tugasSubmisi.findUnique({
      where: { id },
      include: { siswa: { select: { userId: true } }, tugas: { select: { judul: true, createdById: true } } },
    });
    if (!submisi) throw new NotFoundException('Submisi tidak ditemukan');
    this.assertOwnerOrAdmin(actor, submisi.tugas.createdById);
    const updated = await this.prisma.tugasSubmisi.update({
      where: { id },
      data: {
        status,
        pesanRevisi: status === 'REVISI' ? (pesanRevisi ?? null) : null,
      },
    });
    if (submisi.siswa.userId) {
      await this.notificationService.create({
        userId: submisi.siswa.userId,
        title: status === 'DITERIMA' ? 'Tugas diterima!' : 'Tugas perlu direvisi',
        message: `Tugas "${submisi.tugas.judul}" ${status === 'DITERIMA' ? 'telah diterima' : 'perlu kamu perbaiki dan kirim ulang'}`,
        type: NotificationType.TUGAS,
        link: '/materi?tab=tugas',
      });
    }
    return updated;
  }

  async updateNilaiSubmisi(id: string, nilai: number, actor: Actor) {
    const submisi = await this.prisma.tugasSubmisi.findUnique({
      where: { id },
      include: { siswa: { select: { userId: true } }, tugas: { select: { judul: true, createdById: true } } },
    });
    if (!submisi) throw new NotFoundException('Submisi tidak ditemukan');
    this.assertOwnerOrAdmin(actor, submisi.tugas.createdById);
    const updated = await this.prisma.tugasSubmisi.update({
      where: { id },
      data: { nilai, status: 'DITERIMA', pesanRevisi: null },
    });
    if (submisi.siswa.userId) {
      await this.notificationService.create({
        userId: submisi.siswa.userId,
        title: 'Tugas dinilai',
        message: `Nilai kamu untuk tugas "${submisi.tugas.judul}" adalah ${nilai}`,
        type: NotificationType.TUGAS,
        link: '/materi?tab=tugas',
      });
    }
    return updated;
  }

  async exportSpreadsheetSubmisi(id: string, actor: Actor) {
    const submisi = await this.prisma.tugasSubmisi.findUnique({
      where: { id },
      include: {
        tugas: { select: { tipe: true, judul: true, createdById: true } },
        siswa: { select: { userId: true, nama: true } },
      },
    });
    if (!submisi) throw new NotFoundException('Submisi tidak ditemukan');
    if (submisi.tugas.tipe !== 'SPREADSHEET') throw new BadRequestException('Tugas ini bukan tipe Spreadsheet');
    if (actor.role === 'SISWA') {
      if (submisi.siswa.userId !== actor.id) throw new ForbiddenException('Ini bukan submisi Anda');
    } else {
      this.assertOwnerOrAdmin(actor, submisi.tugas.createdById);
    }
    if (!submisi.submittedSpreadsheet) throw new BadRequestException('Belum ada jawaban spreadsheet untuk diunduh');
    return {
      snapshotJson: submisi.submittedSpreadsheet,
      filename: `${submisi.tugas.judul}_${submisi.siswa.nama ?? 'Siswa'}.xlsx`,
    };
  }

  async exportSpreadsheetTemplate(id: string, actor: Actor) {
    const tugas = await this.prisma.tugas.findUnique({ where: { id } });
    if (!tugas) throw new NotFoundException('Tugas tidak ditemukan');
    if (tugas.tipe !== 'SPREADSHEET') throw new BadRequestException('Tugas ini bukan tipe Spreadsheet');
    this.assertOwnerOrAdmin(actor, tugas.createdById);
    if (!tugas.starterSpreadsheet) throw new BadRequestException('Tugas ini tidak punya starter spreadsheet');
    return { snapshotJson: tugas.starterSpreadsheet, filename: `${tugas.judul}_Template.xlsx` };
  }
}
