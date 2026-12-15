"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, X, CalendarClock, CheckCircle, CheckCircle2, UserX, ChevronLeft, ChevronRight, GraduationCap, Tag, Eye, Users } from "lucide-react";
import { Portal } from "@/components/shared/Portal";
import type { TugasItem, TugasSubmisiItem } from "./types";
import { formatTgl, formatTglJam, statusInfo, tipeLabel } from "./types";
import { TugasSpreadsheetViewerModal } from "./TugasSpreadsheetViewerModal";
import { TugasJawabanViewerModal } from "./TugasJawabanViewerModal";
import { TugasFileViewerModal } from "./TugasFileViewerModal";
import { useToast } from "@/components/shared/ToastSystem";
import { Avatar } from "@/components/shared/Avatar";
import { avatarColorFor } from "@/components/data-siswa/shared";
import { namaSiswa } from "@/lib/nama";

type Kelas = { id: string; nama: string };
type BelumSiswa = { id: string; nama: string | null; kelas: Kelas | null; user: { id: string; nama: string; fotoProfil?: string | null } | null };
type SubmisiRow = TugasSubmisiItem & { siswa?: TugasSubmisiItem["siswa"] & { kelasId?: string | null; kelas?: Kelas | null } };

const SEMUA = "__semua__";

export function TugasSubmisiPage({ tugasId, role, onClose }: { tugasId: string; role: "ADMIN" | "GURU"; onClose?: () => void }) {
  const asModal = !!onClose;
  const toast = useToast();
  const router = useRouter();
  const back = `/${role.toLowerCase()}/materi?tab=tugas`;
  const [tugas, setTugas] = useState<TugasItem | null>(null);
  const [rows, setRows] = useState<SubmisiRow[]>([]);
  const [belum, setBelum] = useState<BelumSiswa[]>([]);
  const [loading, setLoading] = useState(true);
  const [kelasAktif, setKelasAktif] = useState<string>("");
  const [tab, setTab] = useState<"sudah" | "belum">("sudah");
  const [sheetT, setSheetT] = useState<SubmisiRow | null>(null);
  const [jawabanT, setJawabanT] = useState<SubmisiRow | null>(null);
  const [fileT, setFileT] = useState<SubmisiRow | null>(null);
  const [halaman, setHalaman] = useState(0);

  const load = useCallback(async () => {
    try {
      const [t, s, b] = await Promise.all([
        fetch("/api/tugas").then((r) => r.json()),
        fetch("/api/tugas/submisi").then((r) => r.json()),
        fetch(`/api/tugas/${tugasId}/belum-mengumpulkan`).then((r) => r.json()),
      ]);
      const found = (Array.isArray(t) ? t : []).find((x: TugasItem) => x.id === tugasId) ?? null;
      setTugas(found);
      setRows((Array.isArray(s) ? s : []).filter((x: SubmisiRow) => x.tugasId === tugasId));
      setBelum(Array.isArray(b) ? b : []);
    } finally {
      setLoading(false);
    }
  }, [tugasId]);

  useEffect(() => { load(); }, [load]);

  const kelasList: Kelas[] = useMemo(() => {
    if (tugas?.kelasList?.length) return tugas.kelasList;
    const map = new Map<string, Kelas>();
    rows.forEach((r) => { const k = r.siswa?.kelas; if (k) map.set(k.id, k); });
    belum.forEach((b) => { if (b.kelas) map.set(b.kelas.id, b.kelas); });
    return [...map.values()].sort((a, b) => a.nama.localeCompare(b.nama));
  }, [tugas, rows, belum]);

  useEffect(() => {
    if (!kelasAktif && kelasList.length > 0) setKelasAktif(kelasList[0].id);
  }, [kelasList, kelasAktif]);

  const tabs = kelasList.length > 0 ? kelasList : [{ id: SEMUA, nama: "Semua" }];
  const aktif = kelasList.length > 0 ? kelasAktif : SEMUA;
  const inKelas = (kelasId?: string | null) => aktif === SEMUA || kelasId === aktif;
  const sudahK = rows.filter((r) => inKelas(r.siswa?.kelas?.id ?? r.siswa?.kelasId));
  const belumK = belum.filter((b) => inKelas(b.kelas?.id));

  const isSpreadsheet = tugas?.tipe === "SPREADSHEET";
  const isSoal = tugas?.tipe === "PILIHAN_GANDA" || tugas?.tipe === "ESSAY";

  async function simpanNilai(id: string, nilai: number) {
    const res = await fetch(`/api/tugas/submisi/${id}/nilai`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nilai }),
    });
    if (res.ok) { toast.success("Nilai disimpan!", `Nilai ${nilai} tersimpan, tugas otomatis ditandai selesai.`); load(); }
    else toast.error("Gagal menyimpan nilai");
  }

  const namaOf = (s: SubmisiRow) => namaSiswa(s.siswa?.user?.nama || s.siswa?.nama || "Siswa");

  const body = (
    <div className={asModal ? "w-full space-y-5" : "mx-auto w-full max-w-3xl space-y-4 pb-6"}>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => (onClose ? onClose() : router.push(back))} aria-label={asModal ? "Tutup" : "Kembali"}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDECEE] text-[#D7263D]">
          {asModal ? <X size={18} /> : <ArrowLeft size={18} />}
        </button>
        <div className="min-w-0 flex-1">
          <p className={`truncate font-extrabold text-slate-900 dark:text-white text-base`}>{tugas?.judul ?? "Submisi Tugas"}</p>
          {tugas && (
            <p className={`flex flex-wrap items-center gap-x-2 text-slate-600 dark:text-slate-300 ${asModal ? "text-sm" : "text-xs"}`}>
              <span>{tugas.mapel}</span><span>· {tipeLabel(tugas.tipe)}</span>
              <span className="flex items-center gap-1"><CalendarClock size={11} /> {formatTgl(tugas.deadline)}</span>
            </p>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-white dark:bg-slate-800" />)}</div>
      ) : !tugas ? (
        <p className="py-16 text-center text-sm font-semibold text-slate-600">Tugas tidak ditemukan</p>
      ) : (
        <>
          <div className={asModal ? "flex items-center gap-3" : "space-y-2"}>
          <div className={`flex gap-2 overflow-x-auto pb-1 ${asModal ? "min-w-0 flex-1" : ""}`}>
            {tabs.map((k) => {
              const on = aktif === k.id;
              return (
                <button key={k.id} type="button" onClick={() => setKelasAktif(k.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-xl font-bold px-4 py-2 text-xs ${on ? "bg-[#D7263D] text-white" : "bg-white text-[#D7263D] dark:bg-slate-800"}`}>
                  {k.nama}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 gap-2">
            {([["sudah", `Sudah mengumpulkan (${sudahK.length})`, CheckCircle], ["belum", `Belum mengumpulkan (${belumK.length})`, UserX]] as const).map(([k, label, Icon]) => (
              <button key={k} type="button" onClick={() => setTab(k)}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${asModal ? "" : "flex-1"} ${tab === k ? "bg-[#D97706] text-white" : "bg-[#FFF4E0] text-[#B45309]"}`}>
                <Icon size={13} /> {label}
              </button>
            ))}
          </div>
          </div>

          <div className="space-y-2">
            {tab === "belum" ? (
              belumK.length === 0 ? (
                <p className="py-12 text-center text-xs font-semibold text-slate-600">Semua siswa di kelas ini sudah mengumpulkan</p>
              ) : belumK.map((s) => {
                const nama = namaSiswa(s.user?.nama || s.nama || "Siswa");
                return (
                  <div key={s.id} className={`flex items-center gap-3 rounded-2xl bg-white shadow-[0_2px_10px_-3px_rgba(215,38,61,0.14)] dark:bg-slate-800 px-3 py-2.5`}>
                    <Avatar src={s.user?.fotoProfil} nama={nama} sizePx={40} fallbackBg={avatarColorFor(nama)} textClassName="text-xs font-extrabold" />
                    <p className={`min-w-0 flex-1 truncate font-bold text-slate-900 dark:text-white text-sm`}>{nama}</p>
                    <span className="shrink-0 rounded-xl bg-[#FFF4E0] px-2.5 py-1 text-[10px] font-bold text-[#B45309]">Belum kumpul</span>
                  </div>
                );
              })
            ) : sudahK.length === 0 ? (
              <p className="py-12 text-center text-xs font-semibold text-slate-600">Belum ada siswa di kelas ini yang mengumpulkan</p>
            ) : sudahK.map((s) => {
              const sc = statusInfo(s.status);
              const nama = namaOf(s);
              const open = () => (isSpreadsheet ? setSheetT(s) : isSoal ? setJawabanT(s) : setFileT(s));
              return (
                <div key={s.id} className="rounded-2xl bg-white shadow-[0_2px_10px_-3px_rgba(215,38,61,0.14)] dark:bg-slate-800">
                  <button type="button" onClick={open}
                    className={`flex w-full items-center gap-3 text-left active:scale-[0.99] px-3 py-2.5`}>
                    <Avatar src={s.siswa?.user?.fotoProfil} nama={nama} sizePx={40} fallbackBg={avatarColorFor(nama)} textClassName="text-xs font-extrabold" />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate font-bold text-slate-900 dark:text-white text-sm`}>{nama}</span>
                      <span className={`block truncate text-slate-600 dark:text-slate-300 text-[11px]`}>{formatTglJam(s.submittedAt)}</span>
                    </span>
                    {(isSoal || isSpreadsheet) && s.nilai !== null && <span className="shrink-0 rounded-xl bg-[#D7263D] px-2 py-0.5 text-[10px] font-bold text-white">{s.nilai}</span>}
                    <span className="shrink-0 rounded-xl px-2.5 py-1 text-[10px] font-bold" style={{ background: sc.bg, color: sc.color }}>{sc.label}</span>
                    <ChevronRight size={16} className="shrink-0 text-slate-300" />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      <TugasSpreadsheetViewerModal
        open={!!sheetT} onClose={() => setSheetT(null)}
        title={sheetT ? namaOf(sheetT) : "Siswa"} subtitle={tugas?.judul}
        snapshot={sheetT?.submittedSpreadsheet ?? null}
        submisiId={sheetT?.id ?? null}
        nilai={sheetT?.nilai}
        canGrade
        onSaveNilai={async (nilai) => { if (!sheetT) return; await simpanNilai(sheetT.id, nilai); setSheetT(null); }}
      />
      <TugasFileViewerModal
        open={!!fileT} onClose={() => setFileT(null)}
        title={fileT ? namaOf(fileT) : "Siswa"}
        fileUrl={fileT?.fileUrl ?? null} fileName={fileT?.fileName ?? null} catatan={fileT?.catatan ?? null}
        submittedAt={fileT?.submittedAt}
      />
      <TugasJawabanViewerModal
        open={!!jawabanT} onClose={() => setJawabanT(null)}
        judul={jawabanT ? namaOf(jawabanT) : "Siswa"} tipe={tugas?.tipe ?? ""}
        jawaban={jawabanT?.jawaban ?? []} nilai={jawabanT?.nilai} canGrade
        onSaveNilai={async (nilai) => { if (!jawabanT) return; await simpanNilai(jawabanT.id, nilai); setJawabanT(null); }}
      />
    </div>
  );

  if (!onClose) return body;

  const PER = 10;
  const totalBaris = tab === "sudah" ? sudahK.length : belumK.length;
  const jumlahHal = Math.max(1, Math.ceil(totalBaris / PER));
  const hal = Math.min(halaman, jumlahHal - 1);
  const dari = hal * PER;
  const sampai = Math.min(dari + PER, totalBaris);
  const hitungKelas = (id: string) => {
    const di = (k?: string | null) => id === SEMUA || k === id;
    const sudah = new Set(rows.filter((r) => di(r.siswa?.kelas?.id ?? r.siswa?.kelasId)).map((r) => r.siswa?.id)).size;
    return { sudah, total: sudah + belum.filter((b) => di(b.kelas?.id)).length };
  };
  const pilihKelas = (id: string) => { setKelasAktif(id); setHalaman(0); };
  const pilihTab = (k: "sudah" | "belum") => { setTab(k); setHalaman(0); };
  const viewers = (
    <>
      <TugasSpreadsheetViewerModal
        open={!!sheetT} onClose={() => setSheetT(null)}
        title={sheetT ? namaOf(sheetT) : "Siswa"} subtitle={tugas?.judul}
        snapshot={sheetT?.submittedSpreadsheet ?? null}
        submisiId={sheetT?.id ?? null}
        nilai={sheetT?.nilai}
        canGrade
        onSaveNilai={async (nilai) => { if (!sheetT) return; await simpanNilai(sheetT.id, nilai); setSheetT(null); }}
      />
      <TugasFileViewerModal
        open={!!fileT} onClose={() => setFileT(null)}
        title={fileT ? namaOf(fileT) : "Siswa"}
        fileUrl={fileT?.fileUrl ?? null} fileName={fileT?.fileName ?? null} catatan={fileT?.catatan ?? null}
        submittedAt={fileT?.submittedAt}
      />
      <TugasJawabanViewerModal
        open={!!jawabanT} onClose={() => setJawabanT(null)}
        judul={jawabanT ? namaOf(jawabanT) : "Siswa"} tipe={tugas?.tipe ?? ""}
        jawaban={jawabanT?.jawaban ?? []} nilai={jawabanT?.nilai} canGrade
        onSaveNilai={async (nilai) => { if (!jawabanT) return; await simpanNilai(jawabanT.id, nilai); setJawabanT(null); }}
      />
    </>
  );

  return (
    <Portal>
    <div data-plain className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", damping: 26, stiffness: 320 }}
        className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-800">

        <div className="flex shrink-0 items-start gap-4 px-6 pb-4 pt-6 sm:px-8 sm:pt-8">
          <button type="button" onClick={onClose} aria-label="Tutup"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDECEE] text-[#D7263D]">
            <X size={18} />
          </button>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-extrabold leading-tight text-slate-900 dark:text-white">{tugas?.judul ?? "Submisi Tugas"}</h3>
            {tugas && (
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1"><GraduationCap size={12} />{tugas.mapel}</span>
                <span className="flex items-center gap-1">· <Tag size={12} />{tipeLabel(tugas.tipe)}</span>
                <span className="flex items-center gap-1">· <CalendarClock size={12} />{formatTgl(tugas.deadline)}</span>
                {kelasList.length > 0 && <span className="flex items-center gap-1">· <Users size={12} />{kelasList.length} kelas</span>}
              </p>
            )}
          </div>
        </div>

        {loading ? (
          <div className="space-y-2.5 px-4 pb-6 sm:px-8">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-700" />)}</div>
        ) : !tugas ? (
          <p className="py-16 text-center text-sm font-semibold text-slate-600">Tugas tidak ditemukan</p>
        ) : (
          <>
            <div className="flex shrink-0 flex-col gap-2 px-4 pb-3 sm:flex-row sm:items-center sm:gap-3 sm:px-8">
              <div className="flex min-w-0 gap-2 overflow-x-auto pb-1 sm:flex-1 sm:pb-0">
                {tabs.map((k) => {
                  const on = aktif === k.id;
                  const h = hitungKelas(k.id);
                  return (
                    <button key={k.id} type="button" onClick={() => pilihKelas(k.id)}
                      className={`flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${on ? "bg-primary text-white" : "bg-slate-100 text-primary dark:bg-slate-700"}`}>
                      {k.nama}
                      <span className="rounded-xl px-1.5 text-[10px] font-extrabold" style={{ background: "#FFFFFF", color: on ? "#D7263D" : "#334155" }}>{h.sudah}/{h.total}</span>
                    </button>
                  );
                })}
              </div>
              <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
                {([["sudah", "Sudah mengumpulkan", sudahK.length, CheckCircle2], ["belum", "Belum mengumpulkan", belumK.length, UserX]] as const).map(([k, label, n, Icon]) => (
                  <button key={k} type="button" onClick={() => pilihTab(k)}
                    className={`flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[11px] font-bold transition-colors sm:gap-2 sm:px-4 sm:text-xs ${tab === k ? "bg-[#D97706] text-white" : "bg-[#FFF4E0] text-[#B45309] dark:bg-slate-700"}`}>
                    <Icon size={14} className="shrink-0" /> <span className="truncate">{label} ({n})</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto px-4 pb-4 sm:px-8">
              {totalBaris === 0 ? (
                <p className="py-14 text-center text-xs font-semibold text-slate-500">
                  {tab === "sudah" ? "Belum ada siswa di kelas ini yang mengumpulkan" : "Semua siswa di kelas ini sudah mengumpulkan"}
                </p>
              ) : tab === "sudah" ? sudahK.slice(dari, sampai).map((r) => {
                const sc = statusInfo(r.status);
                const nama = namaOf(r);
                const buka = () => (isSpreadsheet ? setSheetT(r) : isSoal ? setJawabanT(r) : setFileT(r));
                return (
                  <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-slate-100 px-4 py-2.5 dark:bg-slate-700/60">
                    <Avatar src={r.siswa?.user?.fotoProfil} nama={nama} sizePx={36} fallbackBg={avatarColorFor(nama)} textClassName="text-[11px] font-extrabold" />
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{nama}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">Dikirim {formatTglJam(r.submittedAt)}</p>
                    </div>
                    {r.nilai !== null && r.nilai !== undefined && (
                      <span className="shrink-0 rounded-xl bg-[#FDECEE] px-2.5 py-0.5 text-[10px] font-bold text-[#D7263D] dark:bg-[#D7263D]/30 dark:text-[#F5A3AE]">Nilai {r.nilai}</span>
                    )}
                    <span className="shrink-0 rounded-xl px-2.5 py-0.5 text-[10px] font-bold" style={{ background: sc.bg, color: sc.color }}>{sc.label}</span>
                    <button type="button" onClick={buka}
                      className="flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-[11px] font-bold text-white">
                      <Eye size={13} /> {isSpreadsheet ? "Lihat spreadsheet" : isSoal ? "Lihat jawaban" : "Lihat berkas"}
                    </button>
                  </div>
                );
              }) : belumK.slice(dari, sampai).map((b) => {
                const nama = namaSiswa(b.user?.nama || b.nama || "Siswa");
                return (
                  <div key={b.id} className="flex items-center gap-3 rounded-2xl bg-slate-100 px-4 py-2.5 dark:bg-slate-700/60">
                    <Avatar src={b.user?.fotoProfil} nama={nama} sizePx={36} fallbackBg={avatarColorFor(nama)} textClassName="text-[11px] font-extrabold" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{nama}</p>
                      <p className="truncate text-xs text-slate-600 dark:text-slate-300">{b.kelas?.nama ?? "-"}</p>
                    </div>
                    <span className="shrink-0 rounded-xl bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#B45309] dark:bg-slate-800">Belum kumpul</span>
                  </div>
                );
              })}
            </div>

            {totalBaris > 0 && (
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pb-6 pt-1 sm:px-8 sm:pb-8">
                <span className="text-xs font-semibold text-slate-600">{dari + 1}–{sampai} dari {totalBaris} siswa</span>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={hal === 0} onClick={() => setHalaman(Math.max(0, hal - 1))} aria-label="Sebelumnya"
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-primary disabled:opacity-40 dark:bg-slate-700"><ChevronLeft size={16} /></button>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{hal + 1}/{jumlahHal}</span>
                  <button type="button" disabled={hal >= jumlahHal - 1} onClick={() => setHalaman(Math.min(jumlahHal - 1, hal + 1))} aria-label="Berikutnya"
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-primary disabled:opacity-40 dark:bg-slate-700"><ChevronRight size={16} /></button>
                </div>
              </div>
            )}
          </>
        )}
      </motion.div>
      {viewers}
    </div>
    </Portal>
  );
}
