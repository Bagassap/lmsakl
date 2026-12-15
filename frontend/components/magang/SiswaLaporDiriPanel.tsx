"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import {
  Briefcase, MapPin, AlertCircle, CheckCircle2, Upload, File as FileIcon,
  Download, Loader2, History, CalendarClock,
} from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { useIsAppMode } from "@/lib/pwaInstall";
import type { LaporDiriStatusSaya } from "./lapor-diri-types";
import { GRADIEN_PKL, HeroStatusPkl, KosongPkl, SeksiPkl, TautanBerkasHero } from "./SeksiPkl";

function fmtTgl(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
}

export function SiswaLaporDiriPanel() {
  const toast = useToast();
  const app = useIsAppMode();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<LaporDiriStatusSaya | null>(null);
  const [loading, setLoading] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [catatan, setCatatan] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/magang/lapor-diri/saya", { cache: "no-store" });
      setStatus(await res.json());
    } catch {
      toast.error("Gagal memuat status lapor diri", "");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleSubmit() {
    if (!file) { toast.error("File laporan wajib diunggah", ""); return; }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (catatan.trim()) fd.append("catatan", catatan.trim());
      const res = await fetch("/api/magang/lapor-diri/saya", { method: "POST", body: fd });
      if (res.ok) {
        toast.success("Lapor diri berhasil dikirim!", "");
        setFile(null);
        setCatatan("");
        if (fileInputRef.current) fileInputRef.current.value = "";
        load();
      } else {
        const d = await res.json().catch(() => null);
        toast.error(d?.message ?? "Gagal mengirim lapor diri", "");
      }
    } catch {
      toast.error("Server tidak dapat dijangkau", "");
    } finally {
      setSubmitting(false);
    }
  }

  if (!app) {
    if (loading) {
      return (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex flex-col gap-5 [&>*:last-child]:flex-1">
            <div className="h-40 animate-pulse rounded-3xl bg-[#2962FF]/15" />
            <div className="h-72 animate-pulse rounded-3xl bg-white dark:bg-[#1E293B]" />
          </div>
          <div className="h-64 animate-pulse rounded-3xl bg-white dark:bg-[#1E293B]" />
        </div>
      );
    }
    if (!status?.hasPenempatan) {
      return (
        <KosongPkl ikon={AlertCircle} judul="Belum Ada Penempatan PKL">
          <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">Anda belum memiliki penempatan PKL yang aktif, jadi belum perlu lapor diri.</p>
        </KosongPkl>
      );
    }
    return (
      <div className="grid h-full items-stretch gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-5 [&>*:last-child]:flex-1">
          <HeroStatusPkl ikon={status.sudahLapor ? CheckCircle2 : CalendarClock} kicker="Lapor Diri"
            judul={status.sudahLapor ? `Sudah ${status.history.length}x lapor diri` : "Belum ada lapor diri"} chip={status.sudahLapor && status.current ? `Terakhir ${fmtTgl(status.current.createdAt)}` : "Belum"}>
            {status.sudahLapor && status.current && <TautanBerkasHero href={`/api/uploads${status.current.fileUrl}`} nama={status.current.fileName} />}
          </HeroStatusPkl>

          <SeksiPkl ikon={Upload} judul="Unggah Lapor Diri">
            <div className="space-y-3">
              <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-[#2962FF]/[0.07] px-4 py-4 transition-colors hover:bg-[#2962FF]/[0.12] dark:bg-[#2962FF]/15 dark:hover:bg-[#2962FF]/25">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#A61B2E] shadow-sm dark:bg-slate-800 dark:text-[#F5A3AE]">
                  {file ? <FileIcon size={18} /> : <Upload size={18} />}
                </span>
                <p className={`min-w-0 flex-1 truncate text-sm font-semibold ${file ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`}>
                  {file ? file.name : "Pilih file presentasi (PPT/PPTX)"}
                </p>
                <input ref={fileInputRef} type="file"
                  accept=".ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="hidden" />
              </label>
              <textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} rows={3} placeholder="Catatan (opsional)..."
                className="w-full resize-none rounded-2xl border-0 bg-slate-50 px-4 py-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2962FF]/30 dark:bg-slate-800 dark:text-slate-100" />
              <button type="button" data-keep-style onClick={handleSubmit} disabled={submitting || !file}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold shadow-[0_10px_22px_-12px_rgba(215,38,61,0.8)] disabled:opacity-50"
                style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                {submitting ? "Mengirim..." : "Kirim Lapor Diri"}
              </button>
            </div>
          </SeksiPkl>
        </div>

        <div className="flex flex-col gap-5 [&>*:last-child]:flex-1">
          <SeksiPkl ikon={Briefcase} judul="Tempat PKL">
            <p className="text-sm font-bold text-slate-900 dark:text-white">{status.tempatMagang.namaTempat}</p>
            <p className="mt-1.5 flex items-start gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <MapPin size={12} className="mt-0.5 shrink-0 text-[#2962FF]" /> {status.tempatMagang.alamat}
            </p>
          </SeksiPkl>

          <SeksiPkl ikon={History} judul="Riwayat Lapor Diri" aksi={<span className="rounded-full bg-[#2962FF]/10 px-2.5 py-1 text-[11px] font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">{status.history.length}</span>}>
            {status.history.length === 0 ? (
              <p className="py-6 text-center text-xs font-semibold text-slate-400">Belum ada riwayat</p>
            ) : (
              <div className="-mr-2 max-h-[26rem] space-y-2 overflow-y-auto pr-2">
                {status.history.map((h) => (
                  <div key={h.id} className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3.5 py-3 dark:bg-slate-800">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{fmtTgl(h.createdAt)}</p>
                      <p className="truncate text-[11px] text-slate-400">{h.fileName}</p>
                    </div>
                    <a href={`/api/uploads${h.fileUrl}`} target="_blank" rel="noopener noreferrer" aria-label="Unduh"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] hover:bg-[#2962FF]/20 dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
                      <Download size={14} />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </SeksiPkl>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-3xl shadow-sm bg-white py-16 dark:border-slate-700 dark:bg-slate-800">
        <Loader2 size={24} className={`animate-spin ${app ? "text-[#D7263D]" : "text-[#D7263D]"}`} />
      </div>
    );
  }

  if (!status?.hasPenempatan) {
    return (
      <div className="flex flex-col items-center rounded-3xl shadow-sm bg-white px-6 py-14 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className={`flex h-16 w-16 items-center justify-center rounded-xl ${app ? "" : "bg-[#F6FEE8] dark:bg-slate-700"}`} style={app ? { background: "#FDECEE" } : undefined}>
          <AlertCircle size={26} className={app ? "text-[#D7263D]" : "text-[#5D900F] dark:text-[#F5A3AE]"} />
        </div>
        <h2 className="mt-4 text-lg font-extrabold text-slate-800 dark:text-white">Belum Ada Penempatan PKL</h2>
        <p className="mt-1.5 max-w-sm text-sm text-slate-400 dark:text-slate-500">
          Anda belum memiliki penempatan PKL yang aktif, jadi belum perlu lapor diri.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className={`bg-white p-4 dark:bg-slate-800 ${app ? "rounded-3xl shadow-[0_4px_16px_-6px_rgba(15,23,42,0.14)]" : "rounded-2xl shadow-sm"}`}>
        <p className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-white">
          <Briefcase size={15} className={app ? "text-[#D7263D]" : "text-[#D7263D]"} /> {status.tempatMagang.namaTempat}
        </p>
        <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-400 dark:text-slate-500">
          <MapPin size={12} className="mt-0.5 shrink-0" /> {status.tempatMagang.alamat}
        </p>
      </div>

      {status.sudahLapor && status.current ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          className="overflow-hidden rounded-3xl shadow-lg" style={{ background: "#FDECEE" }}>
          <div className="relative px-6 py-8 text-center">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", damping: 10, delay: 0.1 }}
              className={`relative mx-auto flex h-16 w-16 items-center justify-center rounded-xl shadow-lg ${app ? "bg-white" : "bg-slate-200"}`}>
              <CheckCircle2 size={30} className={app ? "text-[#5D900F]" : "text-black"} />
            </motion.div>
            <h2 className="mt-4 text-lg font-extrabold text-black">Sudah {status.history.length}x Lapor Diri</h2>
            <p className="mt-1 text-sm text-black/70">Terakhir {fmtTgl(status.current.createdAt)}</p>
            <a href={`/api/uploads${status.current.fileUrl}`} target="_blank" rel="noopener noreferrer"
              className="mx-auto mt-5 flex w-fit items-center gap-2 rounded-xl bg-slate-200 px-4 py-2.5 text-sm font-bold text-black backdrop-blur-sm hover:bg-slate-200">
              <FileIcon size={14} /> {status.current.fileName}
            </a>
          </div>
        </motion.div>
      ) : (
        <div className={`px-4 py-3 text-sm font-semibold ${app ? "rounded-3xl text-[#D7263D]" : "rounded-2xl bg-[#D97706]/10 text-[#C2410C] dark:bg-[#D97706]/20 dark:text-[#FDBA74]"}`} style={app ? { background: "#FDECEE" } : undefined}>
          Anda belum pernah lapor diri. Unggah kapan saja di bawah ini.
        </div>
      )}

      <div className={`rounded-3xl bg-white p-5 dark:bg-slate-800 ${app ? "shadow-[0_4px_16px_-6px_rgba(15,23,42,0.14)]" : " shadow-sm"}`}>
        <h2 className="text-sm font-bold text-slate-800 dark:text-white">
          Unggah Lapor Diri
        </h2>

        <div className="mt-4">
          <label className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 px-4 py-3 transition-colors dark:border-slate-600 dark:bg-slate-700 ${app ? "hover:border-[#D7263D]/50 hover:bg-[#FDECEE]" : "hover:border-[#D7263D]/40 hover:bg-slate-100"}`}>
            <Upload size={16} className={`shrink-0 ${app ? "text-[#D7263D]" : "text-[#D7263D]"}`} />
            <div className="min-w-0 flex-1">
              {file ? (
                <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-gray-800 dark:text-slate-200">
                  <FileIcon size={13} className="shrink-0" /> {file.name}
                </p>
              ) : (
                <p className="text-sm font-semibold text-gray-500 dark:text-slate-400">Pilih file presentasi (PPT/PPTX)</p>
              )}
            </div>
            <input ref={fileInputRef} type="file"
              accept=".ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="hidden" />
          </label>
        </div>

        <div className="mt-3">
          <textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} rows={2}
            placeholder="Catatan (opsional)..."
            className={`w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 placeholder:text-slate-400 ${app ? "focus:border-[#D7263D] focus:ring-[#D7263D]/20" : "focus:border-[#D7263D] focus:ring-[#D7263D]/15"} focus:outline-none focus:ring-2 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100`} />
        </div>

        <button type="button" onClick={handleSubmit} disabled={submitting || !file}
          className={`mt-4 flex w-full items-center justify-center gap-2 text-sm font-bold text-white shadow-md disabled:opacity-50 ${app ? "rounded-xl py-4" : "rounded-xl py-3"}`}
          style={{ background: app ? "#D7263D" : "#D7263D" }}>
          {submitting ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
          {submitting ? "Mengirim..." : "Kirim Lapor Diri"}
        </button>
      </div>

      {status.history.length > 0 && (
        <div className={`rounded-3xl bg-white p-5 dark:bg-slate-800 ${app ? "shadow-[0_4px_16px_-6px_rgba(15,23,42,0.14)]" : " shadow-sm"}`}>
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-white">
            <History size={15} className={app ? "text-[#D7263D]" : "text-[#D7263D]"} /> Riwayat Lapor Diri
          </h2>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-700/50">
            {status.history.map((h) => (
              <div key={h.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{fmtTgl(h.createdAt)}</p>
                  <p className="truncate text-xs text-slate-400">{h.fileName}</p>
                </div>
                <a href={`/api/uploads${h.fileUrl}`} target="_blank" rel="noopener noreferrer"
                  className="flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-500 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300">
                  <Download size={11} /> Unduh
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
