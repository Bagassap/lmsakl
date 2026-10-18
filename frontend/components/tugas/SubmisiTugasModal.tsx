"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ClipboardList, CalendarClock, AlertCircle, CheckCircle, Download, ListChecks, PenLine, Sheet, UserX, RotateCcw, LogOut, PlusCircle } from "lucide-react";
import type { TugasItem, TugasSubmisiItem } from "./types";
import { formatTgl, formatTglJam, statusInfo, LOCKDOWN_TIPE, maksimalPercobaanEfektif } from "./types";
import { TugasJawabanViewerModal } from "./TugasJawabanViewerModal";
import { TugasSpreadsheetViewerModal } from "./TugasSpreadsheetViewerModal";
import { useSheetHeader } from "@/components/app/AppUI";

type BelumSiswa = {
  id: string;
  nama: string | null;
  kelas: { id: string; nama: string } | null;
  user: { id: string; nama: string } | null;
};

export function SubmisiTugasModal({
  tugas, submisi, onClose, onTerima, onRevisi, onSimpanNilai, onResetPercobaan, onTambahPercobaan,
}: {
  tugas: TugasItem | null;
  submisi: TugasSubmisiItem[];
  onClose: () => void;
  onTerima: (id: string) => void;
  onRevisi: (s: TugasSubmisiItem) => void;
  onSimpanNilai: (submisiId: string, nilai: number) => Promise<void>;
  onResetPercobaan?: (submisiId: string) => Promise<void>;
  onTambahPercobaan?: (submisiId: string) => Promise<void>;
}) {
  const h = useSheetHeader("#D7263D");
  const [viewJawabanTarget, setViewJawabanTarget] = useState<TugasSubmisiItem | null>(null);
  const [viewSpreadsheetTarget, setViewSpreadsheetTarget] = useState<TugasSubmisiItem | null>(null);
  const [tab, setTab] = useState<"sudah" | "belum">("sudah");
  const [belumList, setBelumList] = useState<BelumSiswa[]>([]);
  const [belumLoading, setBelumLoading] = useState(false);
  const isSpreadsheet = tugas?.tipe === "SPREADSHEET";
  const isSoalBased = tugas?.tipe === "PILIHAN_GANDA" || tugas?.tipe === "ESSAY";
  const isLockdown = !!tugas && LOCKDOWN_TIPE.has(tugas.tipe);

  useEffect(() => {
    if (!tugas) return;
    setTab("sudah");
    setBelumLoading(true);
    fetch(`/api/tugas/${tugas.id}/belum-mengumpulkan`)
      .then((r) => r.json())
      .then((d) => setBelumList(Array.isArray(d) ? d : []))
      .catch(() => setBelumList([]))
      .finally(() => setBelumLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tugas?.id]);
  return (
    <>
    <AnimatePresence>
      {tugas && (() => {
        const rows = submisi.filter((s) => s.tugasId === tugas.id);
        const cntDiterima = rows.filter((s) => s.status === "DITERIMA").length;
        const cntRevisi = rows.filter((s) => s.status === "REVISI").length;
        const cntMenunggu = rows.filter((s) => s.status === "TERKIRIM").length;
        return (
          <motion.div key="submisi-tugas-overlay"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <motion.div initial={{ y: "100%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "100%", opacity: 0 }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="bg-white dark:bg-slate-800 rounded-t-3xl shadow-2xl w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden sm:rounded-2xl">

              <div className="relative p-6 shrink-0 bg-primary">
                <div className="pointer-events-none absolute -right-8 -top-8 w-40 h-40 rounded-full bg-white/10" />
                <button onClick={onClose} className={`absolute top-4 right-4 p-1.5 rounded-lg transition-colors ${h.app ? "bg-white text-slate-600" : "bg-white/20 hover:bg-white/30 text-white"}`}>
                  <X size={16} />
                </button>
                <div className="flex items-center gap-3 mb-4">
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${h.app ? "bg-white text-[#D7263D]" : "bg-white/20 backdrop-blur-sm text-white"}`}>
                    <ClipboardList size={18} />
                  </div>
                  <div>
                    <p className={`text-[10px] font-bold tracking-widest uppercase ${h.sub}`}>Rekap Pengumpulan</p>
                    <h3 className={`text-lg font-extrabold ${h.title}`}>{tugas.judul}</h3>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold ${h.chip}`}>
                    {tugas.mapel}
                  </span>
                  <span className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold ${h.chip}`}>
                    Kelas: {tugas.kelasList.length ? tugas.kelasList.map((k) => k.nama).join(", ") : "Semua Kelas"}
                  </span>
                  <span className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold ${h.chip}`}>
                    <CalendarClock size={10} /> Deadline {formatTgl(tugas.deadline)}
                  </span>
                </div>
              </div>

              <div className="hidden shrink-0 border-b border-slate-100 dark:border-slate-700 lg:grid lg:grid-cols-5">
                {[
                  { label: "Total", val: rows.length, color: "#D7263D" },
                  { label: "Diterima", val: cntDiterima, color: "#D7263D" },
                  { label: "Revisi", val: cntRevisi, color: "#D7263D" },
                  { label: "Menunggu", val: cntMenunggu, color: "#D7263D" },
                  { label: "Belum Kumpul", val: belumLoading ? "…" : belumList.length, color: "#D7263D" },
                ].map((st, i) => (
                  <div key={i} className="border-r border-slate-100 p-4 text-center last:border-r-0 dark:border-slate-700">
                    <p className="text-2xl font-extrabold" style={{ color: st.color }}>{st.val}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">{st.label}</p>
                  </div>
                ))}
              </div>

              <div className="flex shrink-0 gap-1 border-b border-slate-100 px-4 pt-3 dark:border-slate-700">
                <button onClick={() => setTab("sudah")}
                  className={`flex items-center gap-1.5 rounded-t-xl px-4 py-2 text-xs font-bold transition-colors ${
                    tab === "sudah" ? "bg-primary/10 text-primary" : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  }`}>
                  <CheckCircle size={13} /> Sudah Mengumpulkan ({rows.length})
                </button>
                <button onClick={() => setTab("belum")}
                  className={`flex items-center gap-1.5 rounded-t-xl px-4 py-2 text-xs font-bold transition-colors ${
                    tab === "belum" ? "bg-[#F6FEE8] text-[#5D900F] dark:text-[#A1F919] dark:bg-[#48700B]/20" : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  }`}>
                  <UserX size={13} /> Belum Mengumpulkan ({belumLoading ? "…" : belumList.length})
                </button>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-50 dark:divide-slate-700/30">
                {tab === "belum" ? (
                  belumLoading ? (
                    <div className="py-16 text-center">
                      <p className="text-sm font-semibold text-slate-400">Memuat…</p>
                    </div>
                  ) : belumList.length === 0 ? (
                    <div className="py-16 text-center">
                      <CheckCircle size={36} className="mx-auto mb-3 text-[#F6FEE8]" />
                      <p className="text-sm font-semibold text-slate-400">Semua siswa sudah mengumpulkan tugas ini</p>
                    </div>
                  ) : belumList.map((s) => {
                    const nama = s.user?.nama || s.nama || "Siswa";
                    return (
                      <div key={s.id} className="flex flex-wrap items-center gap-3 px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-700/20 transition-colors">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F6FEE8] text-sm font-bold text-[#5D900F] dark:text-[#A1F919] dark:bg-[#48700B]/30">
                          {nama[0]?.toUpperCase() ?? "?"}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{nama}</p>
                          {s.kelas && <p className="text-xs text-slate-400">{s.kelas.nama}</p>}
                        </div>
                        <span className="shrink-0 rounded-lg bg-[#F6FEE8] px-2.5 py-1 text-[11px] font-bold text-[#5D900F] dark:text-[#A1F919] dark:bg-[#48700B]/20">
                          Belum Kumpul
                        </span>
                      </div>
                    );
                  })
                ) : rows.length === 0 ? (
                  <div className="py-16 text-center">
                    <AlertCircle size={36} className="mx-auto mb-3 text-slate-200" />
                    <p className="text-sm font-semibold text-slate-400">Belum ada siswa yang mengumpulkan</p>
                  </div>
                ) : rows.map((s) => {
                  const sc = statusInfo(s.status);
                  const nama = s.siswa?.user?.nama || s.siswa?.nama || "Siswa";
                  const isDone = s.status === "DITERIMA";
                  const lihatBtn = isSpreadsheet
                    ? { icon: <Sheet size={12} />, label: "Lihat Spreadsheet", cls: "text-[#D7263D] bg-[#A1F919]/10", onClick: () => setViewSpreadsheetTarget(s) }
                    : isSoalBased
                    ? { icon: tugas.tipe === "PILIHAN_GANDA" ? <ListChecks size={12} /> : <PenLine size={12} />, label: "Lihat Jawaban", cls: "text-primary bg-primary/10", onClick: () => setViewJawabanTarget(s) }
                    : s.fileUrl
                    ? { icon: <Download size={12} />, label: "File", cls: "text-primary bg-primary/10", onClick: () => window.open(s.fileUrl!, "_blank", "noopener,noreferrer") }
                    : null;
                  const badges = (
                    <>
                      {(tugas.tipe === "PILIHAN_GANDA" || tugas.tipe === "ESSAY" || tugas.tipe === "SPREADSHEET") && s.nilai !== null && (
                        <span className="shrink-0 rounded-lg bg-[#FDECEE] px-2.5 py-1 text-[11px] font-bold text-[#A61B2E] dark:bg-[#A61B2E]/20 dark:text-[#F0566A]">
                          Nilai {s.nilai}
                        </span>
                      )}
                      {isLockdown && !!s.jumlahPercobaan && (
                        <span className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          s.terkunci ? "bg-[#F6FEE8] text-[#5D900F] dark:text-[#A1F919] dark:bg-[#48700B]/20" : "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400"
                        }`}>
                          Percobaan {s.jumlahPercobaan}/{maksimalPercobaanEfektif(s)}
                        </span>
                      )}
                      {s.dipaksaKeluar && (
                        <span className="flex shrink-0 items-center gap-1 rounded-lg bg-[#FDECEE] px-2 py-1 text-[10px] font-bold text-[#A61B2E] dark:bg-[#A61B2E]/20">
                          <LogOut size={10} /> Dipaksa keluar
                        </span>
                      )}
                    </>
                  );
                  const percobaanBtns = isLockdown && !!s.jumlahPercobaan && (onTambahPercobaan || onResetPercobaan) && (
                    <>
                      {onTambahPercobaan && (
                        <button onClick={() => onTambahPercobaan(s.id)} title="Tambah 1x percobaan tanpa reset riwayat"
                          className="flex shrink-0 items-center gap-1 rounded-xl bg-primary-light/40 px-2.5 py-1.5 text-[11px] font-semibold text-primary transition-colors hover:bg-primary-light/60 dark:bg-primary/10 dark:hover:bg-primary/20">
                          <PlusCircle size={11} /> +1 Percobaan
                        </button>
                      )}
                      {onResetPercobaan && (
                        <button onClick={() => onResetPercobaan(s.id)} title="Reset jatah percobaan siswa"
                          className="flex shrink-0 items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 transition-colors hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-400 dark:hover:bg-slate-600">
                          <RotateCcw size={11} /> Reset
                        </button>
                      )}
                    </>
                  );
                  return (
                    <div key={s.id}>
                      <div className="hidden flex-wrap items-center gap-3 px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-700/20 transition-colors lg:flex">
                        <div className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0"
                          style={{ backgroundColor: isDone ? "#D7263D" : sc.color }}>
                          {nama[0]?.toUpperCase() ?? "?"}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{nama}</p>
                          <p className="text-xs text-slate-400 truncate">{formatTglJam(s.submittedAt)}{s.catatan ? ` · ${s.catatan}` : ""}</p>
                        </div>
                        {badges}
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg shrink-0" style={{ backgroundColor: sc.bg, color: sc.color }}>
                          {isDone ? "✓ Diterima" : s.status === "REVISI" ? "⚠ Perlu Revisi" : "⏳ Menunggu Review"}
                        </span>
                        {percobaanBtns}
                        {lihatBtn && (
                          <button onClick={lihatBtn.onClick}
                            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl shrink-0 ${lihatBtn.cls}`}>
                            {lihatBtn.icon} {lihatBtn.label}
                          </button>
                        )}
                        {isDone ? (
                          <span className="text-xs font-bold text-[#5D900F] dark:text-[#A1F919] shrink-0">Selesai ✓</span>
                        ) : (
                          <div className="flex gap-2 shrink-0">
                            <button onClick={() => onTerima(s.id)}
                              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl text-black shadow-sm transition-transform hover:scale-105"
                              style={{ background: "#A1F919" }}>
                              <CheckCircle size={12} /> Terima
                            </button>
                            <button onClick={() => onRevisi(s)}
                              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl text-white shadow-sm transition-transform hover:scale-105"
                              style={{ background: "#D7263D" }}>
                              <AlertCircle size={12} /> Revisi
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-3 px-4 py-4 lg:hidden">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0"
                            style={{ backgroundColor: isDone ? "#D7263D" : sc.color }}>
                            {nama[0]?.toUpperCase() ?? "?"}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{nama}</p>
                            <p className="truncate text-[11px] text-slate-400">{formatTglJam(s.submittedAt)}{s.catatan ? ` · ${s.catatan}` : ""}</p>
                          </div>
                          {(isDone || s.status === "REVISI") && (
                            <span className="shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold" style={{ backgroundColor: sc.bg, color: sc.color }}>
                              {isDone ? "Diterima" : "Revisi"}
                            </span>
                          )}
                        </div>

                        {(((tugas.tipe === "PILIHAN_GANDA" || tugas.tipe === "ESSAY" || tugas.tipe === "SPREADSHEET") && s.nilai !== null) || (isLockdown && !!s.jumlahPercobaan) || s.dipaksaKeluar) && (
                          <div className="flex flex-wrap items-center gap-1.5 pl-[52px]">{badges}</div>
                        )}

                        {percobaanBtns && <div className="flex flex-wrap gap-2">{percobaanBtns}</div>}

                        {lihatBtn && (
                          <button onClick={lihatBtn.onClick}
                            className={`flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold ${lihatBtn.cls}`}>
                            {lihatBtn.icon} {lihatBtn.label}
                          </button>
                        )}

                        {isDone ? (
                          <p className="text-center text-xs font-bold text-[#5D900F] dark:text-[#A1F919]">Selesai ✓</p>
                        ) : (
                          <div className="flex gap-2">
                            <button onClick={() => onTerima(s.id)}
                              className="flex flex-1 items-center justify-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl text-black shadow-sm"
                              style={{ background: "#A1F919" }}>
                              <CheckCircle size={12} /> Terima
                            </button>
                            <button onClick={() => onRevisi(s)}
                              className="flex flex-1 items-center justify-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl text-white shadow-sm"
                              style={{ background: "#D7263D" }}>
                              <AlertCircle size={12} /> Revisi
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="px-6 py-4 shrink-0 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-4 bg-slate-50 dark:bg-slate-800/60">
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  <span className="font-semibold text-[#D7263D]">Revisi</span> → siswa kirim ulang ·{" "}
                  <span className="font-semibold text-[#5D900F] dark:text-[#A1F919]">Terima</span> → tugas selesai
                </p>
                <button onClick={onClose}
                  className="px-5 py-2 text-sm font-semibold rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600 shrink-0 transition-colors">
                  Tutup
                </button>
              </div>
            </motion.div>
          </motion.div>
        );
      })()}
    </AnimatePresence>
    <TugasJawabanViewerModal
      open={!!viewJawabanTarget}
      onClose={() => setViewJawabanTarget(null)}
      judul={(viewJawabanTarget?.siswa?.user?.nama || viewJawabanTarget?.siswa?.nama) ?? "Siswa"}
      tipe={tugas?.tipe ?? ""}
      jawaban={viewJawabanTarget?.jawaban ?? []}
      nilai={viewJawabanTarget?.nilai}
      canGrade
      onSaveNilai={async (nilai) => {
        if (!viewJawabanTarget) return;
        await onSimpanNilai(viewJawabanTarget.id, nilai);
        setViewJawabanTarget((prev) => (prev ? { ...prev, nilai, status: "DITERIMA", pesanRevisi: null } : prev));
      }}
    />
    <TugasSpreadsheetViewerModal
      open={!!viewSpreadsheetTarget}
      onClose={() => setViewSpreadsheetTarget(null)}
      title={(viewSpreadsheetTarget?.siswa?.user?.nama || viewSpreadsheetTarget?.siswa?.nama) ?? "Siswa"}
      subtitle={tugas?.judul}
      snapshot={viewSpreadsheetTarget?.submittedSpreadsheet ?? null}
      submisiId={viewSpreadsheetTarget?.id ?? null}
      nilai={viewSpreadsheetTarget?.nilai}
      canGrade
      onSaveNilai={async (nilai) => {
        if (!viewSpreadsheetTarget) return;
        await onSimpanNilai(viewSpreadsheetTarget.id, nilai);
        setViewSpreadsheetTarget((prev) => (prev ? { ...prev, nilai, status: "DITERIMA", pesanRevisi: null } : prev));
      }}
    />
    </>
  );
}
