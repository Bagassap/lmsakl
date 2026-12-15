"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpCircle, ArrowUpRight, ChevronRight, CreditCard, Download, FileSpreadsheet, FileText, Loader2, NotebookPen, School, Users, type LucideIcon } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { KARTU_PELAJAR_URL } from "@/components/shared/KartuPelajarBanner";
import { downloadDataSiswaExcel, downloadDataSiswaPdf } from "./downloadDataSiswa";
import { kelasShort } from "./shared";

const GRADIEN = "linear-gradient(135deg, #A61B2E 0%, #D7263D 45%, #F0566A 100%)";

function TautanCepat({ href, onClick, ikon: Ikon, warna, judul, keterangan }: {
  href?: string; onClick?: () => void; ikon: LucideIcon; warna: string; judul: string; keterangan: string;
}) {
  const isi = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm" style={{ background: warna }}>
        <Ikon size={19} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-extrabold text-slate-900 dark:text-white">{judul}</span>
        <span className="block truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{keterangan}</span>
      </span>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-slate-400 transition-all group-hover:translate-x-0.5 group-hover:text-[#D7263D] dark:bg-slate-800 dark:group-hover:text-[#F5A3AE]">
        <ChevronRight size={16} />
      </span>
    </>
  );
  const cls = "group flex w-full items-center gap-3 rounded-2xl bg-slate-50 p-3 text-left transition-colors hover:bg-slate-100 dark:bg-slate-900/50 dark:hover:bg-slate-900";
  return href ? <Link href={href} className={cls}>{isi}</Link> : <button type="button" onClick={onClick} className={cls}>{isi}</button>;
}

export function DataSiswaPanelAksi({ role, kelasId, kelasNama, onKenaikan }: {
  role: "admin" | "guru";
  kelasId?: string;
  kelasNama?: string;
  onKenaikan?: () => void;
}) {
  const toast = useToast();
  const [cakupan, setCakupan] = useState<"semua" | "kelas">("semua");
  const [proses, setProses] = useState<"pdf" | "excel" | null>(null);
  const kelasAktif = cakupan === "kelas" && !!kelasId;

  async function unduh(jenis: "pdf" | "excel") {
    if (proses) return;
    setProses(jenis);
    try {
      const args = { kelasId: kelasAktif ? kelasId : undefined, kelasNama: kelasAktif ? kelasNama : undefined };
      const hasil = jenis === "pdf" ? await downloadDataSiswaPdf(args) : await downloadDataSiswaExcel(args);
      if (!hasil.ok) toast.error(jenis === "pdf" ? "Gagal membuat PDF" : "Gagal membuat Excel", hasil.message);
    } finally {
      setProses(null);
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-sm dark:bg-slate-800">
      <a href={KARTU_PELAJAR_URL} target="_blank" rel="noopener noreferrer"
        className="group relative overflow-hidden rounded-2xl p-4 text-white transition-transform hover:-translate-y-0.5" style={{ background: GRADIEN }}>
        <span className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full" style={{ background: "rgba(255,255,255,0.10)" }} />
        <span className="pointer-events-none absolute -bottom-12 right-10 h-24 w-24 rounded-full" style={{ background: "rgba(255,255,255,0.07)" }} />
        <span className="relative flex items-start justify-between gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.18)" }}>
            <CreditCard size={20} />
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full transition-transform group-hover:rotate-45" style={{ background: "#FFFFFF", color: "#D7263D" }}>
            <ArrowUpRight size={15} />
          </span>
        </span>
        <span className="relative mt-4 block text-base font-extrabold">Kartu Pelajar Digital</span>
        <span className="relative mt-0.5 block text-xs font-medium" style={{ color: "rgba(255,255,255,0.78)" }}>Buka dan cetak e-Kartu siswa</span>
      </a>

      <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-900/50">
        <p className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
          <Download size={15} className="text-[#2962FF] dark:text-[#F5A3AE]" /> Unduh Data Siswa
        </p>

        <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-white p-1 dark:bg-slate-800">
          {([["semua", "Semua siswa", Users], ["kelas", kelasNama ? kelasShort(kelasNama) : "Kelas ini", School]] as const).map(([key, label, Ikon]) => {
            const aktif = cakupan === key;
            const mati = key === "kelas" && !kelasId;
            return (
              <button key={key} type="button" disabled={mati} onClick={() => setCakupan(key)}
                className={`flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition-colors disabled:opacity-40 ${aktif ? "text-white shadow-sm" : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"}`}
                style={aktif ? { background: GRADIEN } : undefined}>
                <Ikon size={13} className="shrink-0" /><span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {([["pdf", "PDF", "Siap cetak", FileText, "#DC2626"], ["excel", "Excel", "Bisa diolah", FileSpreadsheet, "#16A34A"]] as const).map(([jenis, label, ket, Ikon, warna]) => (
            <button key={jenis} type="button" onClick={() => unduh(jenis)} disabled={!!proses}
              className="group flex flex-col items-start gap-2 rounded-xl bg-white p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md disabled:opacity-60 dark:bg-slate-800">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg" style={{ background: `${warna}1A`, color: warna }}>
                {proses === jenis ? <Loader2 size={17} className="animate-spin" /> : <Ikon size={17} />}
              </span>
              <span>
                <span className="block text-sm font-extrabold text-slate-900 dark:text-white">{label}</span>
                <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">{ket}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="mt-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Mengunduh: <span className="font-bold text-slate-700 dark:text-slate-200">{kelasAktif && kelasNama ? kelasShort(kelasNama) : "semua kelas"}</span>
        </p>
      </div>

      <div className="space-y-2">
        {onKenaikan && (
          <TautanCepat onClick={onKenaikan} ikon={ArrowUpCircle} warna="#D97706" judul="Kenaikan & Kelulusan" keterangan="Naikkan kelas atau luluskan siswa" />
        )}
        <TautanCepat href={`/${role}/catatan-siswa`} ikon={NotebookPen} warna="#0EA5E9" judul="Catatan Siswa" keterangan="Poin dan catatan perilaku" />
      </div>
    </div>
  );
}
