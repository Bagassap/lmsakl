"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, FileText, Download, CheckCircle, AlertCircle } from "lucide-react";
import { formatTglJam } from "./types";
import { useIsAppMode } from "@/lib/pwaInstall";

export function TugasFileViewerModal({
  open, onClose, title, subtitle, fileUrl, fileName, catatan, submittedAt, isDone, onTerima, onRevisi,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  fileUrl: string | null;
  fileName: string | null;
  catatan: string | null;
  submittedAt?: string;
  isDone?: boolean;
  onTerima?: () => void;
  onRevisi?: () => void;
}) {
  const app = useIsAppMode();
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: "100%" }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-800 sm:rounded-3xl"
          >
            <div className="relative flex shrink-0 items-center gap-3 overflow-hidden px-6 py-4" style={{ background: app ? "#FDECEE" : "#D7263D" }}>
              <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${app ? "bg-white text-[#D7263D]" : "bg-white/15 text-white"}`}>
                <FileText size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className={`truncate text-base font-extrabold ${app ? "text-slate-900" : "text-white"}`}>{title}</h2>
                {subtitle && <p className={`text-xs ${app ? "text-slate-500" : "text-white/70"}`}>{subtitle}</p>}
              </div>
              <button onClick={onClose}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${app ? "bg-white text-slate-600" : "bg-white/15 text-white hover:bg-white/25"}`}>
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {fileUrl ? (
                <a href={fileUrl} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 px-4 py-4 transition-colors hover:border-[#D7263D]/40 hover:bg-[#D7263D]/5 dark:border-slate-600">
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${app ? "bg-[#FDECEE] text-[#D7263D]" : "bg-[#FDECEE] text-[#D7263D]"}`}>
                    <FileText size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{fileName ?? "File jawaban"}</p>
                    {submittedAt && <p className="text-xs text-slate-400">Dikumpulkan {formatTglJam(submittedAt)}</p>}
                  </div>
                  <Download size={16} className={`shrink-0 ${app ? "text-[#D7263D]" : "text-[#D7263D]"}`} />
                </a>
              ) : (
                <p className="py-6 text-center text-sm text-slate-400">Belum ada file yang diunggah.</p>
              )}
              {catatan && (
                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-slate-400">Catatan Siswa</p>
                  <p className="whitespace-pre-wrap rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:bg-slate-700/40 dark:text-slate-200">
                    {catatan}
                  </p>
                </div>
              )}
            </div>

            {!isDone && (onTerima || onRevisi) && (
              <div className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-100 px-5 py-4 dark:border-slate-700">
                {onRevisi && (
                  <button onClick={onRevisi}
                    className="flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm transition-transform hover:scale-[1.03]"
                    style={{ background: "#D7263D", color: "#0F172A" }}>
                    <AlertCircle size={14} /> Minta Revisi
                  </button>
                )}
                {onTerima && (
                  <button onClick={onTerima}
                    className="flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-black shadow-sm transition-transform hover:scale-[1.03]"
                    style={{ background: "#D7263D" }}>
                    <CheckCircle size={14} /> Terima
                  </button>
                )}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
