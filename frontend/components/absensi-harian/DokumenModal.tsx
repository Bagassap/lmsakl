"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, MapPin, Download, Camera, PenTool, ExternalLink,
} from "lucide-react";
import type { SiswaAbsensi, StatusAbsensi } from "./types";
import { STATUS_CFG, PULANG_CFG, BRAND_GRADIENT, formatTgl, avatarColor, parseLokasi, resolveMediaSrc } from "./shared";
import { Avatar } from "@/components/shared/Avatar";
import { MobileDetailModal } from "@/components/shared/MobileDetailModal";
import { useSheetHeader } from "@/components/app/AppUI";
import { AppSheet } from "@/components/app/AppSheet";

function DocumentCards({ fotoSrc, fotoLabel, ttdSrc, lokasi, rawLokasi, onOpenImg }: {
  fotoSrc: string | null; fotoLabel: string; ttdSrc: string | null;
  lokasi: { lat: string; lng: string } | null; rawLokasi: string | null | undefined;
  onOpenImg: (src: string) => void;
}) {
  return (
    <>
      {fotoSrc && (
        <div className="overflow-hidden rounded-2xl border border-slate-100 dark:border-slate-700/50 bg-white dark:bg-slate-800/60 shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-700/50 px-4 py-2.5 sm:py-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background: "#D9770618" }}>
              <Camera size={13} style={{ color: "#D7263D" }} />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{fotoLabel}</span>
          </div>
          <button onClick={() => onOpenImg(fotoSrc)} className="group block w-full overflow-hidden">
            <img src={fotoSrc} alt={fotoLabel} className="h-32 w-full object-cover group-hover:brightness-90 transition-all duration-200" />
          </button>
        </div>
      )}
      {ttdSrc && (
        <div className="overflow-hidden rounded-2xl border border-slate-100 dark:border-slate-700/50 bg-white dark:bg-slate-800/60 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/50 px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background: "#D7263D18" }}>
                <PenTool size={13} style={{ color: "#D7263D" }} />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Tanda Tangan</span>
            </div>
            <button onClick={() => onOpenImg(ttdSrc)}
              className="flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 px-2.5 py-1 text-[10px] font-bold text-slate-500 dark:text-slate-300 hover:bg-slate-200">
              <Download size={10} /> Simpan
            </button>
          </div>
          <div className="flex h-32 items-center justify-center bg-white dark:bg-slate-900/40 p-2.5">
            <button onClick={() => onOpenImg(ttdSrc)}
              className="group relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 hover:shadow-md transition-shadow">
              <img src={ttdSrc} alt="TTD" className="h-full w-full object-contain group-hover:scale-105 transition-transform duration-300" />
            </button>
          </div>
        </div>
      )}
      {lokasi && (
        <div className="overflow-hidden rounded-2xl border border-slate-100 dark:border-slate-700/50 bg-white dark:bg-slate-800/60 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/50 px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background: "#D7263D18" }}>
                <MapPin size={13} style={{ color: "#D7263D" }} />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Lokasi</span>
            </div>
            <a href={`https://maps.google.com/maps?q=${lokasi.lat},${lokasi.lng}`} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10px] font-bold hover:opacity-80 bg-[#FDECEE] dark:bg-[#D7263D]/30 text-[#D7263D] dark:text-[#F5A3AE]">
              <ExternalLink size={10} /> Maps
            </a>
          </div>
          <iframe src={`https://maps.google.com/maps?q=${lokasi.lat},${lokasi.lng}&output=embed`}
            className="h-32 w-full border-0" loading="lazy" title="Lokasi" />
          <div className="flex items-center gap-2 px-4 py-2">
            <MapPin size={11} className="shrink-0 text-[#00AAFA] dark:text-[#F07A8A]" />
            <span className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">{lokasi.lat}, {lokasi.lng}</span>
          </div>
        </div>
      )}
      {rawLokasi && !lokasi && (
        <div className="overflow-hidden rounded-2xl border border-slate-100 dark:border-slate-700/50 bg-white dark:bg-slate-800/60 shadow-sm p-4 sm:col-span-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Lokasi Absensi</p>
          <p className="text-sm text-slate-600 dark:text-slate-300">{rawLokasi}</p>
        </div>
      )}
      {!fotoSrc && !ttdSrc && !rawLokasi && (
        <div className="flex flex-col items-center gap-2 py-8 text-center sm:col-span-3 sm:gap-3 sm:py-16">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 sm:h-14 sm:w-14">
            <PenTool size={20} className="text-slate-300 dark:text-slate-600" />
          </div>
          <p className="text-sm text-slate-400 dark:text-slate-500">Tidak ada dokumen pendukung</p>
        </div>
      )}
    </>
  );
}


function DocumentCardsApp({ fotoSrc, fotoLabel, ttdSrc, lokasi, rawLokasi, onOpenImg }: {
  fotoSrc: string | null; fotoLabel: string; ttdSrc: string | null;
  lokasi: { lat: string; lng: string } | null; rawLokasi: string | null | undefined;
  onOpenImg: (src: string) => void;
}) {
  const box = "rounded-2xl bg-[#FDECEE] p-3";
  const cap = "mb-2 flex items-center justify-between gap-2 text-xs font-bold text-slate-800";
  return (
    <div className="space-y-3">
      {fotoSrc && (
        <div className={box}>
          <p className={cap}><span className="flex items-center gap-1.5"><Camera size={13} className="text-[#D7263D]" /> {fotoLabel}</span></p>
          <button onClick={() => onOpenImg(fotoSrc)} className="block w-full overflow-hidden rounded-xl">
            <img src={fotoSrc} alt={fotoLabel} className="h-40 w-full object-cover" />
          </button>
        </div>
      )}
      {ttdSrc && (
        <div className={box}>
          <p className={cap}>
            <span className="flex items-center gap-1.5"><PenTool size={13} className="text-[#D7263D]" /> Tanda Tangan</span>
            <button onClick={() => onOpenImg(ttdSrc)} className="flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#D7263D]"><Download size={11} /> Simpan</button>
          </p>
          <button onClick={() => onOpenImg(ttdSrc)} className="flex h-28 w-full items-center justify-center rounded-xl bg-white p-2">
            <img src={ttdSrc} alt="TTD" className="h-full w-full object-contain" />
          </button>
        </div>
      )}
      {lokasi && (
        <div className={box}>
          <p className={cap}>
            <span className="flex items-center gap-1.5"><MapPin size={13} className="text-[#D7263D]" /> Lokasi</span>
            <a href={`https://maps.google.com/maps?q=${lokasi.lat},${lokasi.lng}`} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#D7263D]"><ExternalLink size={11} /> Maps</a>
          </p>
          <iframe src={`https://maps.google.com/maps?q=${lokasi.lat},${lokasi.lng}&output=embed`} className="h-36 w-full rounded-xl border-0" loading="lazy" title="Lokasi" />
          <p className="mt-2 truncate font-mono text-[11px] text-slate-600">{lokasi.lat}, {lokasi.lng}</p>
        </div>
      )}
      {rawLokasi && !lokasi && (
        <div className={box}>
          <p className={cap}>Lokasi Absensi</p>
          <p className="text-sm text-slate-700">{rawLokasi}</p>
        </div>
      )}
      {!fotoSrc && !ttdSrc && !rawLokasi && (
        <p className="py-8 text-center text-sm font-semibold text-slate-600">Tidak ada dokumen pendukung</p>
      )}
    </div>
  );
}

export function DokumenModal({ siswa, tanggal, kelas, onClose, source = "hadir" }: {
  siswa: SiswaAbsensi; tanggal: string; kelas: string; onClose: () => void; source?: "hadir" | "pulang";
}) {
  const h = useSheetHeader(BRAND_GRADIENT);
  const [imgOverlay, setImgOverlay] = useState<string | null>(null);
  const isPulang = source === "pulang";
  const rawLokasi = isPulang ? siswa.lokasiPulang : siswa.lokasi;
  const lokasi = parseLokasi(rawLokasi);
  const fotoSrc = resolveMediaSrc(isPulang ? siswa.fotoPulang : siswa.foto);
  const ttdSrc = (isPulang ? siswa.ttdPulang : siswa.ttd) ?? null;
  const waktu = isPulang ? siswa.waktuPulang : siswa.waktuAbsen;
  const catatan = isPulang ? siswa.catatanPulang : siswa.catatan;
  const status = (siswa.status ?? "HADIR") as StatusAbsensi;
  const fotoLabel = !isPulang && (status === "IZIN" || status === "SAKIT") ? "Foto Surat Izin/Sakit" : "Foto Selfie";
  const theme = isPulang ? PULANG_CFG : STATUS_CFG[status];
  const ThemeIcon = theme.icon;
  const ac = avatarColor(siswa.nama);

  if (typeof document === "undefined") return null;

  if (h.app as boolean) {
    return createPortal(
      <>
        <AppSheet open onClose={onClose} title={siswa.nama} subtitle={`${kelas} · ${formatTgl(tanggal)}`}
          footer={<button onClick={onClose} className="h-12 w-full rounded-full bg-[#D7263D] text-sm font-bold text-white">Tutup</button>}>
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-[#FDECEE] p-3">
            <Avatar src={siswa.fotoProfil} nama={siswa.nama} sizePx={44} fallbackBg={ac} textClassName="text-sm font-extrabold" />
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold" style={{ background: theme.bg, color: theme.clr }}>
                <ThemeIcon size={11} /> {theme.label}
              </span>
              {catatan && <p className="mt-1 text-xs text-slate-700">{catatan}</p>}
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[10px] font-bold text-slate-600">{isPulang ? "Pulang" : "Absen"}</p>
              <p className="font-digital text-base font-bold tracking-wider text-[#D7263D]">{waktu ?? "—"}</p>
            </div>
          </div>
          <DocumentCardsApp fotoSrc={fotoSrc} fotoLabel={fotoLabel} ttdSrc={ttdSrc} lokasi={lokasi} rawLokasi={rawLokasi} onOpenImg={setImgOverlay} />
        </AppSheet>
        <AnimatePresence>
          {imgOverlay && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-110 flex flex-col items-center justify-center bg-black/90 p-4"
              onClick={() => setImgOverlay(null)}>
              <img src={imgOverlay} alt="Dokumen" onClick={(e) => e.stopPropagation()} className="max-h-[75vh] max-w-full rounded-2xl object-contain" />
              <button onClick={() => setImgOverlay(null)} className="mt-4 h-11 rounded-full bg-white px-6 text-sm font-bold text-[#D7263D]">Tutup</button>
            </motion.div>
          )}
        </AnimatePresence>
      </>,
      document.body,
    );
  }

  return createPortal(
    <>
      <AnimatePresence>
        {imgOverlay && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-110 flex flex-col items-center justify-center bg-black/90 p-4"
            onClick={() => setImgOverlay(null)}>
            <motion.div initial={{ scale: 0.88, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.88, opacity: 0 }}
              transition={{ type: "spring", damping: 24, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[85vh] max-w-3xl flex-col items-center gap-4">
              <img src={imgOverlay} alt="Dokumen" className="max-h-[75vh] max-w-full rounded-2xl object-contain shadow-2xl" />
              <div className="flex gap-3">
                <button onClick={() => { const a = document.createElement("a"); a.href = imgOverlay; a.download = "dok-" + siswa.nama + ".png"; a.click(); }}
                  className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20">
                  <Download size={14} /> Download
                </button>
                <button onClick={() => setImgOverlay(null)}
                  className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20">
                  <X size={14} /> Tutup
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="fixed inset-0 z-100 hidden items-center justify-center p-4 lg:flex">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
        <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }}
          transition={{ type: "spring", damping: 26, stiffness: 300 }}
          className="relative z-10 mx-4 flex max-h-[90vh] w-full max-w-5xl flex-col overflow-y-auto rounded-3xl shadow-2xl sm:mx-0 sm:flex-row sm:overflow-hidden">

          <button onClick={onClose}
            className="absolute right-4 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-500 shadow-md transition-colors hover:bg-white dark:bg-slate-800/90 dark:text-slate-300 dark:hover:bg-slate-800">
            <X size={15} />
          </button>

          <div className="relative flex shrink-0 flex-col overflow-hidden sm:w-60"
            style={{ background: BRAND_GRADIENT }}>
            <div className="pointer-events-none absolute -right-10 -top-10 hidden h-44 w-44 rounded-full bg-white/10 sm:block" />

            <div className="relative hidden flex-1 flex-col items-center justify-center px-5 pb-8 pt-10 text-center sm:flex">
              <div className="relative" style={{ boxShadow: "0 0 0 4px rgba(255,255,255,0.25),0 12px 24px rgba(0,0,0,0.2)", borderRadius: "9999px" }}>
                <Avatar
                  src={siswa.fotoProfil}
                  nama={siswa.nama}
                  sizePx={80}
                  fallbackBg={ac}
                  textClassName="text-xl font-extrabold"
                />
                <div className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white/40 bg-white/20 shadow-lg">
                  <ThemeIcon size={13} className="text-white" />
                </div>
              </div>
              <h2 className="mt-4 text-sm font-extrabold leading-tight text-white">{siswa.nama}</h2>
              <div className="mt-2 rounded-lg px-3 py-1 text-xs font-extrabold text-white" style={{ background: "rgba(255,255,255,0.22)" }}>
                {theme.label}
              </div>
              <div className="mt-1 rounded-lg px-2.5 py-0.5 text-[10px] font-semibold text-white/80" style={{ background: "rgba(255,255,255,0.12)" }}>
                {kelas}
              </div>
              <div className="my-4 h-px w-full bg-white/20" />
              <div className="w-full text-left space-y-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/55">Tanggal</p>
                  <p className="mt-0.5 text-sm font-bold text-white">{formatTgl(tanggal)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/55">{isPulang ? "Waktu Pulang" : "Waktu Absen"}</p>
                  <p className="mt-0.5 font-mono text-2xl font-extrabold text-white">{waktu ?? "—"}</p>
                </div>
                {catatan && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-white/55">Keterangan</p>
                    <p className="mt-0.5 text-xs text-white/90 leading-relaxed">{catatan}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col bg-slate-50 dark:bg-[#1E293B]">
            <div className="sticky top-0 z-10 shrink-0 border-b border-slate-100 bg-slate-50 px-4 py-2.5 dark:border-slate-700/40 dark:bg-[#1E293B] sm:px-5 sm:py-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Dokumen Kehadiran</p>
            </div>
            <div className="flex-1 sm:min-h-0 sm:overflow-y-auto">
              <div className="grid grid-cols-1 gap-2.5 p-3 sm:grid-cols-3 sm:gap-3 sm:p-4">
                <DocumentCards fotoSrc={fotoSrc} fotoLabel={fotoLabel} ttdSrc={ttdSrc} lokasi={lokasi} rawLokasi={rawLokasi} onOpenImg={setImgOverlay} />
              </div>
            </div>
            <div className="sticky bottom-0 z-10 shrink-0 border-t border-slate-100 bg-white px-4 py-2.5 dark:border-slate-700/40 dark:bg-[#1E293B] sm:py-3">
              <button onClick={onClose} className="w-full rounded-xl py-2.5 text-sm font-bold text-white"
                style={{ background: BRAND_GRADIENT }}>
                Tutup
              </button>
            </div>
          </div>
        </motion.div>
      </div>

      <AnimatePresence>
        <MobileDetailModal onClose={onClose} accent={h.app ? h.bg : BRAND_GRADIENT} className="lg:hidden">
          <div className="relative flex items-center gap-3 px-4 pb-4 pt-10">
            <div className="relative shrink-0" style={{ boxShadow: "0 0 0 3px rgba(255,255,255,0.25)", borderRadius: "9999px" }}>
              <Avatar src={siswa.fotoProfil} nama={siswa.nama} sizePx={48} fallbackBg={ac} textClassName="text-sm font-extrabold" />
              <div className={`absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 ${h.app ? "border-white bg-white text-[#D7263D]" : "border-white/40 bg-white/20 text-white"}`}>
                <ThemeIcon size={10} />
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className={`truncate text-base font-extrabold leading-tight ${h.title}`}>{siswa.nama}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className={`rounded-lg px-2 py-0.5 text-[9px] font-extrabold ${h.app ? "text-[#D7263D]" : "text-white"}`} style={{ background: h.app ? "#FFFFFF" : "rgba(255,255,255,0.22)" }}>
                  {theme.label}
                </span>
                <span className={`text-[10px] ${h.app ? "text-slate-500" : "text-white/70"}`}>{kelas} · {formatTgl(tanggal)}</span>
              </div>
            </div>
            <div className="shrink-0 pr-6 text-right">
              <p className={`text-[8px] font-bold uppercase tracking-wide ${h.app ? "text-slate-400" : "text-white/55"}`}>{isPulang ? "Pulang" : "Absen"}</p>
              <p className={`text-sm font-extrabold ${h.app ? "font-digital tracking-wider text-[#D7263D]" : "font-mono text-white"}`}>{waktu ?? "—"}</p>
            </div>
          </div>
          {catatan && (
            <p className={`relative -mt-2 px-4 pb-4 text-[11px] leading-snug ${h.app ? "text-slate-600" : "text-white/85"}`}>{catatan}</p>
          )}

          <div className="relative -mt-4 rounded-t-3xl bg-white pb-6 pt-5 dark:bg-slate-900">
            <p className="px-4 pb-3 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Dokumen Kehadiran</p>
            <div className="grid grid-cols-1 gap-2.5 px-4">
              <DocumentCards fotoSrc={fotoSrc} fotoLabel={fotoLabel} ttdSrc={ttdSrc} lokasi={lokasi} rawLokasi={rawLokasi} onOpenImg={setImgOverlay} />
            </div>
            <div className="px-4 pt-4">
              <button onClick={onClose} className={`w-full py-3 text-sm font-bold text-white shadow-sm ${h.app ? "rounded-full" : "rounded-xl"}`}
                style={{ background: h.app ? "#D7263D" : BRAND_GRADIENT }}>
                Tutup
              </button>
            </div>
          </div>
        </MobileDetailModal>
      </AnimatePresence>
    </>,
    document.body
  );
}
