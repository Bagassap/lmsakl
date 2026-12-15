"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookOpen, AlertCircle, Loader2, Download, FileText, X } from "lucide-react";
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { Portal } from "@/components/shared/Portal";
import type { MateriItem } from "./MateriFormModal";
import { useIsAppMode } from "@/lib/pwaInstall";
import { GRADIEN_APP } from "./AppMateriTugasUI";

const MateriPdfContinuous = dynamic(
  () => import("./MateriPdfContinuous").then((m) => m.MateriPdfContinuous),
  { ssr: false, loading: () => (
    <div className="flex items-center justify-center gap-3 py-20">
      <Loader2 size={28} className="animate-spin text-[#00AAFA]" />
    </div>
  ) },
);

function isPdf(fileUrl: string | null, fileName: string | null) {
  return (fileName ?? fileUrl ?? "").toLowerCase().endsWith(".pdf");
}

export function MateriViewerPage({ materiId, backHref, onClose }: { materiId: string; backHref?: string; onClose?: () => void }) {
  const router = useRouter();
  const app = useIsAppMode() && !onClose;
  const kembali = () => (onClose ? onClose() : router.push(backHref ?? "/"));
  const Kembali = onClose ? X : ArrowLeft;
  const [materi, setMateri] = useState<MateriItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);

  const handlePageChange = useCallback((current: number, total: number) => {
    setCurrentPage(current);
    setTotalPages(total);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    fetch(`/api/materi/${materiId}`, { cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((d) => { if (!cancelled) setMateri(d); })
      .catch(() => { if (!cancelled) setNotFound(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [materiId]);

  const fileUrl = materi?.fileUrl ?? null;
  const proxyUrl = fileUrl ? `/api${fileUrl}` : null;
  const pdf = fileUrl ? isPdf(fileUrl, materi?.fileName ?? null) : false;

  useEffect(() => {
    setBlobUrl((prev) => { if (prev) URL.revokeObjectURL(prev); return null; });
    setPdfError(false);
    if (!proxyUrl || !pdf) return;
    let cancelled = false;
    let createdUrl: string | null = null;
    fetch(proxyUrl, { credentials: "include" })
      .then((r) => { if (!r.ok) throw new Error(); return r.blob(); })
      .then((blob) => { if (cancelled) return; createdUrl = URL.createObjectURL(blob); setBlobUrl(createdUrl); })
      .catch(() => { if (!cancelled) setPdfError(true); });
    return () => { cancelled = true; if (createdUrl) URL.revokeObjectURL(createdUrl); };
  }, [proxyUrl, pdf]);

  const TopBar = materi ? (
    <div className="relative flex shrink-0 items-center gap-3 overflow-hidden px-4 py-3 sm:px-6 sm:py-4" style={{ background: app ? GRADIEN_APP : "#D7263D", paddingTop: app ? "max(0.75rem, env(safe-area-inset-top))" : undefined }}>
      <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
      <button onClick={kembali} aria-label={onClose ? "Tutup" : "Kembali"}
        className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${app ? "rounded-2xl text-white" : "bg-white/15 text-white hover:bg-white/25"}`} style={app ? { background: "rgba(255,255,255,0.16)" } : undefined}>
        <Kembali size={17} />
      </button>
      <div className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${app ? "rounded-2xl text-white" : "bg-white/15 text-white"}`} style={app ? { background: "rgba(255,255,255,0.16)" } : undefined}>
        <BookOpen size={18} />
      </div>
      <div className="relative min-w-0 flex-1">
        <h2 className={`truncate text-base font-extrabold text-white`}>{materi.judul}</h2>
      </div>
      {fileUrl && (
        <a href={fileUrl} target="_blank" rel="noopener noreferrer"
          className={`relative flex shrink-0 items-center gap-2 px-3 py-2 text-sm font-bold transition-colors sm:px-4 ${app ? "rounded-2xl" : "rounded-xl bg-white/15 text-white hover:bg-white/25"}`}
          style={app ? { background: "rgba(255,255,255,0.96)", color: "#A61B2E" } : undefined}>
          <Download size={14} /> <span className="hidden sm:inline">Unduh</span>
        </a>
      )}
    </div>
  ) : (
    <div className="relative flex shrink-0 items-center gap-3 overflow-hidden px-4 py-3 sm:px-6 sm:py-4" style={{ background: app ? GRADIEN_APP : "#D7263D", paddingTop: app ? "max(0.75rem, env(safe-area-inset-top))" : undefined }}>
      <button onClick={kembali} aria-label={onClose ? "Tutup" : "Kembali"}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${app ? "rounded-2xl text-white" : "bg-white/15 text-white hover:bg-white/25"}`} style={app ? { background: "rgba(255,255,255,0.16)" } : undefined}>
        <Kembali size={17} />
      </button>
      <h2 className={`text-base font-extrabold text-white`}>Materi</h2>
    </div>
  );

  const bungkus = (isi: ReactNode) => onClose ? (
    <Portal>
      <div data-plain className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
        <motion.div initial={{ opacity: 0, scale: 0.96, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: "spring", damping: 26, stiffness: 300 }}
          className="relative z-10 flex h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900">
          {isi}
        </motion.div>
      </div>
    </Portal>
  ) : (
    <div data-plain className="fixed inset-0 z-[9999] flex flex-col bg-slate-50 dark:bg-[#0F172A]">{isi}</div>
  );

  if (loading) {
    return bungkus(<>
        {TopBar}
        <div className="flex flex-1 items-center justify-center text-sm font-semibold text-slate-400">Memuat…</div>
      </>);
  }

  if (notFound || !materi) {
    return bungkus(<>
        {TopBar}
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <AlertCircle size={36} className="mx-auto mb-3 text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-semibold text-slate-400">Materi tidak ditemukan.</p>
        </div>
      </>);
  }

  return bungkus(<>
      {TopBar}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!fileUrl ? (
          <div className="flex min-h-full flex-col items-center justify-center gap-4 p-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white dark:bg-slate-800">
              <AlertCircle size={28} className="text-[#5D900F] dark:text-[#F5A3AE]" />
            </div>
            <p className="font-bold text-gray-700 dark:text-slate-200">Materi ini belum punya file</p>
          </div>
        ) : !pdf ? (
          <div className="flex min-h-full flex-col items-center justify-center gap-4 p-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FDECEE] dark:bg-slate-700">
              <FileText size={28} className="text-[#00AAFA]" />
            </div>
            <div>
              <p className="font-bold text-gray-700 dark:text-slate-200">{materi.fileName ?? "File modul"}</p>
              <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">File ini bukan PDF, jadi tidak bisa ditampilkan di sini</p>
            </div>
            <a href={fileUrl} target="_blank" rel="noopener noreferrer"
              className={`flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white shadow-md ${app ? "rounded-xl" : "rounded-xl"}`} style={{ background: app ? "#D7263D" : "#D7263D" }}>
              <Download size={14} /> Unduh File
            </a>
          </div>
        ) : pdfError ? (
          <div className="flex min-h-full flex-col items-center justify-center gap-4 p-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white dark:bg-slate-800">
              <AlertCircle size={28} className="text-[#5D900F] dark:text-[#F5A3AE]" />
            </div>
            <div>
              <p className="font-bold text-gray-700 dark:text-slate-200">PDF tidak dapat dimuat</p>
              <p className="mt-1 text-sm text-gray-500">Gunakan tombol Unduh untuk mengakses file</p>
            </div>
          </div>
        ) : !blobUrl ? (
          <div className="flex min-h-full items-center justify-center gap-3">
            <Loader2 size={28} className="animate-spin text-[#00AAFA]" />
            <span className="text-sm text-gray-500 dark:text-slate-400">Memuat PDF…</span>
          </div>
        ) : (
          <div className="px-4">
            <MateriPdfContinuous blobUrl={blobUrl} onError={() => setPdfError(true)} onPageChange={handlePageChange} />
          </div>
        )}
      </div>

      {pdf && !pdfError && blobUrl && totalPages > 1 && (
        <div className={`pointer-events-none absolute inset-x-0 bottom-6 flex justify-center ${onClose ? "z-20" : "z-[10000]"}`}>
          <span className="pointer-events-auto rounded-full bg-slate-900/85 px-4 py-2 text-xs font-bold text-white shadow-lg backdrop-blur-sm dark:bg-slate-700">
            Halaman {currentPage} / {totalPages}
          </span>
        </div>
      )}
    </>);
}
