"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarCheck2, CalendarDays, CalendarRange, Download, FileSpreadsheet, FileText, Loader2, Users, User, X } from "lucide-react";
import { Portal } from "@/components/shared/Portal";
import { DateInputID } from "@/components/shared/DateInputID";
import { useToast } from "@/components/shared/ToastSystem";
import { MONTH_NAMES, type ExportRangeMode } from "./shared";
import { useExportRange } from "./useExportRange";
import { SiswaPickerModal } from "./ExportButtons";
import { downloadAbsensiExcel, downloadAbsensiExcelSiswa, downloadAbsensiPdf, downloadAbsensiPdfSiswa } from "./downloadAbsensiPdf";
import { downloadAbsensiMagangExcel, downloadAbsensiMagangExcelSiswa, downloadAbsensiMagangPdf, downloadAbsensiMagangPdfSiswa } from "@/components/absensi-magang/downloadAbsensiMagang";
import type { SiswaAbsensi } from "./types";

type Jenis = "pdf-kelas" | "pdf-siswa" | "excel-kelas" | "excel-siswa";

const PERIODE: { key: ExportRangeMode; label: string; icon: typeof CalendarDays }[] = [
  { key: "harian", label: "Harian", icon: CalendarDays },
  { key: "mingguan", label: "Mingguan", icon: CalendarRange },
  { key: "bulanan", label: "Bulanan", icon: CalendarCheck2 },
];

const PILIHAN: { key: Jenis; label: string; ikon: typeof FileText; sasaran: typeof Users; warna: string; latar: string }[] = [
  { key: "pdf-kelas", label: "PDF semua siswa", ikon: FileText, sasaran: Users, warna: "#DC2626", latar: "#FEE2E2" },
  { key: "pdf-siswa", label: "PDF per siswa", ikon: FileText, sasaran: User, warna: "#DC2626", latar: "#FEE2E2" },
  { key: "excel-kelas", label: "Excel semua siswa", ikon: FileSpreadsheet, sasaran: Users, warna: "#16A34A", latar: "#DCFCE7" },
  { key: "excel-siswa", label: "Excel per siswa", ikon: FileSpreadsheet, sasaran: User, warna: "#16A34A", latar: "#DCFCE7" },
];

const inputCls = "h-10 w-full rounded-xl border-0 bg-slate-50 px-3 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary dark:bg-slate-800 dark:text-slate-100";

export function UnduhLaporanButton({ tanggal, kelasId, kelasNama, siswaList, sumber }: {
  tanggal: string; kelasId: string; kelasNama: string; siswaList: SiswaAbsensi[]; sumber?: "pkl";
}) {
  const pkl = sumber === "pkl";
  const toast = useToast();
  const exportRange = useExportRange(tanggal, pkl);
  const [buka, setBuka] = useState(false);
  const [proses, setProses] = useState<Jenis | null>(null);
  const [picker, setPicker] = useState<"pdf" | "excel" | null>(null);
  const kosong = !kelasId || siswaList.length === 0;
  const tahunIni = new Date().getFullYear();

  async function unduhKelas(jenis: "pdf-kelas" | "excel-kelas") {
    setProses(jenis);
    try {
      const range = exportRange.range;
      const hasil = pkl
        ? jenis === "pdf-kelas"
          ? await downloadAbsensiMagangPdf({ tempatMagangId: kelasId, range, tempatNama: kelasNama })
          : await downloadAbsensiMagangExcel({ tempatMagangId: kelasId, range, tempatNama: kelasNama })
        : jenis === "pdf-kelas"
          ? await downloadAbsensiPdf({ kelasId, range, kelasNama })
          : await downloadAbsensiExcel({ kelasId, range, kelasNama });
      if (!hasil.ok) toast.error(jenis === "pdf-kelas" ? "Gagal membuat PDF" : "Gagal membuat Excel", hasil.message);
    } finally {
      setProses(null);
    }
  }

  async function unduhSiswa(jenis: "pdf-siswa" | "excel-siswa", s: SiswaAbsensi) {
    setPicker(null);
    setProses(jenis);
    try {
      const args = { siswaId: s.siswaId, range: exportRange.range, siswaNama: s.nama };
      const hasil = jenis === "pdf-siswa"
        ? await (pkl ? downloadAbsensiMagangPdfSiswa : downloadAbsensiPdfSiswa)(args)
        : await (pkl ? downloadAbsensiMagangExcelSiswa : downloadAbsensiExcelSiswa)(args);
      if (!hasil.ok) toast.error(jenis === "pdf-siswa" ? "Gagal membuat PDF" : "Gagal membuat Excel", hasil.message);
    } finally {
      setProses(null);
    }
  }

  function pilih(jenis: Jenis) {
    if (kosong || proses) return;
    if (jenis === "pdf-kelas" || jenis === "excel-kelas") unduhKelas(jenis);
    else setPicker(jenis === "pdf-siswa" ? "pdf" : "excel");
  }

  return (
    <>
      <button type="button" onClick={() => setBuka(true)}
        className="flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-white hover:brightness-110">
        <Download size={14} /> Unduh Laporan
      </button>

      <Portal>
        <AnimatePresence>
          {buka && (
            <div data-plain className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                onClick={() => setBuka(false)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
              <motion.div initial={{ opacity: 0, scale: 0.94, y: 24 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: 24 }}
                transition={{ type: "spring", damping: 26, stiffness: 300 }}
                className="relative z-10 flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900">
                <div className="flex shrink-0 items-center gap-3 px-5 pb-3 pt-5">
                  <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: "#FDECEE" }}><Download size={18} /></span>
                  <h2 className="min-w-0 flex-1 truncate text-base font-extrabold text-slate-900 dark:text-white">Unduh Laporan · {kelasNama}</h2>
                  <button type="button" onClick={() => setBuka(false)} aria-label="Tutup"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDECEE] text-[#D7263D] dark:bg-slate-700 dark:text-[#F5A3AE]"><X size={16} /></button>
                </div>

                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-5">
                  <div>
                    <p className="mb-2 text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">Periode</p>
                    <div className="grid grid-cols-3 gap-2">
                      {PERIODE.map(({ key, label, icon: Ikon }) => {
                        const aktif = exportRange.rangeMode === key;
                        return (
                          <button key={key} type="button" onClick={() => exportRange.setRangeMode(key)}
                            className={`flex h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-bold transition-colors ${aktif ? "bg-primary text-white" : "bg-slate-50 text-slate-600 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"}`}>
                            <Ikon size={15} /> {label}
                          </button>
                        );
                      })}
                    </div>
                    {exportRange.rangeMode === "mingguan" && (
                      <DateInputID value={exportRange.weekAnchor} onChange={(v) => exportRange.setWeekAnchor(v)} className={`mt-2 ${inputCls}`} />
                    )}
                    {exportRange.rangeMode === "bulanan" && (
                      <div className="mt-2 flex gap-2">
                        <select value={exportRange.bulan} onChange={(e) => exportRange.setBulan(Number(e.target.value))} className={inputCls}>
                          {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                        </select>
                        <select value={exportRange.tahun} onChange={(e) => exportRange.setTahun(Number(e.target.value))} className={`${inputCls} w-32`}>
                          {[tahunIni - 1, tahunIni, tahunIni + 1].map((y) => <option key={y} value={y}>{y}</option>)}
                        </select>
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">Pilih unduhan</p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {PILIHAN.map(({ key, label, ikon: Ikon, sasaran: Sasaran, warna, latar }) => (
                        <button key={key} type="button" onClick={() => pilih(key)} disabled={kosong || !!proses}
                          className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3.5 text-left transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-800 dark:hover:bg-slate-700">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: latar, color: warna }}>
                            {proses === key ? <Loader2 size={18} className="animate-spin" /> : <Ikon size={18} />}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm font-bold text-slate-800 dark:text-slate-100">{label}</span>
                          <Sasaran size={14} className="shrink-0 text-slate-400" />
                        </button>
                      ))}
                    </div>
                    {kosong && (
                      <p className="mt-2 text-xs font-semibold text-[#C2410C] dark:text-[#FDBA74]">{pkl ? "Belum ada siswa PKL di tempat ini" : "Belum ada siswa di kelas ini"}</p>
                    )}
                  </div>
                </div>
              </motion.div>
            </div>
          )}
          {picker && (
            <div key="picker" className="relative z-[110]">
              <SiswaPickerModal siswaList={siswaList} title={picker === "pdf" ? "Pilih Siswa — PDF" : "Pilih Siswa — Excel"} accent="#D7263D"
                onPick={(s) => unduhSiswa(picker === "pdf" ? "pdf-siswa" : "excel-siswa", s)} onClose={() => setPicker(null)} />
            </div>
          )}
        </AnimatePresence>
      </Portal>
    </>
  );
}
