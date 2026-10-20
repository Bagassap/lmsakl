"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, X, CalendarClock, CheckCircle, Download, ListChecks, PenLine, Sheet, UserX, ChevronRight, LogOut, PlusCircle, RotateCcw } from "lucide-react";
import type { TugasItem, TugasSubmisiItem } from "./types";
import { formatTgl, formatTglJam, statusInfo, tipeLabel, LOCKDOWN_TIPE, maksimalPercobaanEfektif } from "./types";
import { TugasSpreadsheetViewerModal } from "./TugasSpreadsheetViewerModal";
import { TugasJawabanViewerModal } from "./TugasJawabanViewerModal";
import { TugasFileViewerModal } from "./TugasFileViewerModal";
import { useToast } from "@/components/shared/ToastSystem";

type Kelas = { id: string; nama: string };
type BelumSiswa = { id: string; nama: string | null; kelas: Kelas | null; user: { id: string; nama: string } | null };
type SubmisiRow = TugasSubmisiItem & { siswa?: TugasSubmisiItem["siswa"] & { kelasId?: string | null; kelas?: Kelas | null } };

const SEMUA = "__semua__";

/**
 * Submisi Tugas, mengikuti LMS PPLG: halaman sendiri di aplikasi mobile, modal besar di web desktop (prop onClose); tiap kelas punya tab sendiri
 * supaya satu tugas untuk beberapa kelas tidak tercampur. Versi AKL tetap memuat penampil Spreadsheet
 * dan kontrol batas percobaan (+1 percobaan / reset) untuk tugas yang dikerjakan di LMS.
 */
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

  // Daftar kelas: dari target tugas; kalau "semua kelas", dari siswa yang muncul di data.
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
  const isLockdown = !!tugas && LOCKDOWN_TIPE.has(tugas.tipe);

  async function simpanNilai(id: string, nilai: number) {
    const res = await fetch(`/api/tugas/submisi/${id}/nilai`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nilai }),
    });
    if (res.ok) { toast.success("Nilai disimpan!", `Nilai ${nilai} tersimpan, tugas otomatis ditandai selesai.`); load(); }
    else toast.error("Gagal menyimpan nilai");
  }
  async function resetPercobaan(submisiId: string) {
    if (!await toast.confirm("Reset percobaan siswa ini?", "Jatah percobaan akan kembali menjadi 0 dan siswa bisa mengerjakan dari awal lagi.")) return;
    const res = await fetch(`/api/tugas/submisi/${submisiId}/reset-percobaan`, { method: "PUT" });
    if (res.ok) { toast.success("Percobaan direset", ""); load(); }
    else toast.error("Gagal mereset percobaan");
  }
  async function tambahPercobaan(submisiId: string) {
    if (!await toast.confirm("Tambah 1x percobaan?", "Siswa akan dapat 1 kesempatan lagi mengerjakan, tanpa menghapus riwayat percobaan sebelumnya. Cocok untuk kasus HP mati/keluar tanpa sengaja.")) return;
    const res = await fetch(`/api/tugas/submisi/${submisiId}/tambah-percobaan`, { method: "PUT" });
    if (res.ok) { toast.success("1x percobaan ditambahkan", ""); load(); }
    else toast.error("Gagal menambah percobaan");
  }

  const namaOf = (s: SubmisiRow) => s.siswa?.user?.nama || s.siswa?.nama || "Siswa";

  const body = (
    <div className={asModal ? "w-full space-y-5" : "mx-auto w-full max-w-3xl space-y-4 pb-6"}>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => (onClose ? onClose() : router.push(back))} aria-label={asModal ? "Tutup" : "Kembali"}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FDECEE] text-[#D7263D]">
          {asModal ? <X size={18} /> : <ArrowLeft size={18} />}
        </button>
        <div className="min-w-0 flex-1">
          <p className={`truncate font-extrabold text-slate-900 dark:text-white ${asModal ? "text-xl sm:text-2xl" : "text-base"}`}>{tugas?.judul ?? "Submisi Tugas"}</p>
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
          <div className="flex gap-2 overflow-x-auto pb-1">
            {tabs.map((k) => {
              const on = aktif === k.id;
              return (
                <button key={k.id} type="button" onClick={() => setKelasAktif(k.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full font-bold ${asModal ? "px-5 py-2.5 text-sm" : "px-4 py-2 text-xs"} ${on ? "bg-[#D7263D] text-white" : "bg-white text-[#D7263D] dark:bg-slate-800"}`}>
                  {k.nama}
                </button>
              );
            })}
          </div>

          <div className="flex gap-2">
            {([["sudah", `Sudah mengumpulkan (${sudahK.length})`, CheckCircle], ["belum", `Belum mengumpulkan (${belumK.length})`, UserX]] as const).map(([k, label, Icon]) => (
              <button key={k} type="button" onClick={() => setTab(k)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full font-bold ${asModal ? "py-3 text-sm" : "py-2 text-xs"} ${tab === k ? "bg-[#D7263D] text-white" : "bg-[#FDECEE] text-[#D7263D]"}`}>
                <Icon size={13} /> {label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {tab === "belum" ? (
              belumK.length === 0 ? (
                <p className="py-12 text-center text-sm font-semibold text-slate-600">Semua siswa di kelas ini sudah mengumpulkan</p>
              ) : belumK.map((s) => {
                const nama = s.user?.nama || s.nama || "Siswa";
                return (
                  <div key={s.id} className={`flex items-center gap-3 rounded-2xl bg-white shadow-[0_2px_10px_-3px_rgba(215,38,61,0.14)] dark:bg-slate-800 ${asModal ? "px-5 py-4" : "px-3 py-2.5"}`}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF4E0] text-sm font-bold text-[#B45309]">{nama[0]?.toUpperCase()}</span>
                    <p className={`min-w-0 flex-1 truncate font-bold text-slate-900 dark:text-white ${asModal ? "text-base" : "text-sm"}`}>{nama}</p>
                    <span className="shrink-0 rounded-full bg-[#FFF4E0] px-2.5 py-1 text-[10px] font-bold text-[#B45309]">Belum kumpul</span>
                  </div>
                );
              })
            ) : sudahK.length === 0 ? (
              <p className="py-12 text-center text-sm font-semibold text-slate-600">Belum ada siswa di kelas ini yang mengumpulkan</p>
            ) : sudahK.map((s) => {
              const sc = statusInfo(s.status);
              const nama = namaOf(s);
              const open = () => (isSpreadsheet ? setSheetT(s) : isSoal ? setJawabanT(s) : setFileT(s));
              const Icon = isSpreadsheet ? Sheet : isSoal ? (tugas.tipe === "PILIHAN_GANDA" ? ListChecks : PenLine) : Download;
              const adaPercobaan = isLockdown && !!s.jumlahPercobaan;
              return (
                <div key={s.id} className="rounded-2xl bg-white shadow-[0_2px_10px_-3px_rgba(215,38,61,0.14)] dark:bg-slate-800">
                  <button type="button" onClick={open}
                    className={`flex w-full items-center gap-3 text-left active:scale-[0.99] ${asModal ? "px-5 py-4" : "px-3 py-2.5"}`}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FDECEE] text-[#D7263D]"><Icon size={17} /></span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate font-bold text-slate-900 dark:text-white ${asModal ? "text-base" : "text-sm"}`}>{nama}</span>
                      <span className={`block truncate text-slate-600 dark:text-slate-300 ${asModal ? "text-sm" : "text-[11px]"}`}>{formatTglJam(s.submittedAt)}</span>
                    </span>
                    {(isSoal || isSpreadsheet) && s.nilai !== null && <span className="shrink-0 rounded-full bg-[#D7263D] px-2 py-0.5 text-[10px] font-bold text-white">{s.nilai}</span>}
                    <span className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold" style={{ background: sc.bg, color: sc.color }}>{sc.label}</span>
                    <ChevronRight size={16} className="shrink-0 text-slate-300" />
                  </button>
                  {(adaPercobaan || s.dipaksaKeluar) && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 px-3 py-2 dark:border-slate-700">
                      {adaPercobaan && (
                        <span className={`rounded-lg px-2 py-1 text-[10px] font-bold ${s.terkunci ? "bg-[#FFF4E0] text-[#D97706]" : "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300"}`}>
                          Percobaan {s.jumlahPercobaan}/{maksimalPercobaanEfektif(s)}
                        </span>
                      )}
                      {s.dipaksaKeluar && (
                        <span className="flex items-center gap-1 rounded-lg bg-[#FDECEE] px-2 py-1 text-[10px] font-bold text-[#A61B2E]">
                          <LogOut size={10} /> Dipaksa keluar
                        </span>
                      )}
                      {adaPercobaan && (
                        <span className="ml-auto flex gap-1.5">
                          <button type="button" onClick={() => tambahPercobaan(s.id)} title="Tambah 1x percobaan tanpa reset riwayat"
                            className="flex items-center gap-1 rounded-lg bg-[#E0F2FE] px-2.5 py-1 text-[10px] font-bold text-[#0284C7]">
                            <PlusCircle size={11} /> +1 Percobaan
                          </button>
                          <button type="button" onClick={() => resetPercobaan(s.id)} title="Reset jatah percobaan siswa"
                            className="flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                            <RotateCcw size={11} /> Reset
                          </button>
                        </span>
                      )}
                    </div>
                  )}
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
        title={fileT ? namaOf(fileT) : "Siswa"} subtitle={tugas?.judul}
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
  return (
    <div className="fixed inset-0 z-70 flex items-end justify-center sm:items-center sm:p-6">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", damping: 26, stiffness: 320 }}
        className="relative z-10 flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-800 sm:rounded-3xl">
        <div className="overflow-y-auto p-6 sm:p-8">{body}</div>
      </motion.div>
    </div>
  );
}
