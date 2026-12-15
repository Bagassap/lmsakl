"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { Download, FileQuestion, Loader2, X } from "lucide-react";
import { Portal } from "@/components/shared/Portal";

const MateriPdfContinuous = dynamic(() => import("@/components/materi/MateriPdfContinuous").then((m) => m.MateriPdfContinuous), {
  ssr: false,
  loading: () => <div className="flex justify-center py-20"><Loader2 size={26} className="animate-spin text-[#2962FF]" /></div>,
});

const GAMBAR = ["jpg", "jpeg", "jfif", "png", "webp", "gif"];

export type JenisPratinjau = "gambar" | "pdf" | "video" | "audio" | "teks" | "word" | null;

export function jenisPratinjau(ext: string): JenisPratinjau {
  const e = ext.toLowerCase();
  if (GAMBAR.includes(e)) return "gambar";
  if (e === "pdf") return "pdf";
  if (e === "mp4") return "video";
  if (e === "mp3" || e === "wav") return "audio";
  if (e === "txt" || e === "csv") return "teks";
  if (e === "docx") return "word";
  return null;
}

type Berkas = { id: string; nama: string; ext: string; ukuran: number };

export function PratinjauBerkas({ berkas, keterangan, onClose }: { berkas: Berkas; keterangan?: string; onClose: () => void }) {
  const jenis = jenisPratinjau(berkas.ext);
  const urlLihat = `/api/berkas-penting/${encodeURIComponent(berkas.id)}/lihat`;
  const urlUnduh = `/api/berkas-penting/${encodeURIComponent(berkas.id)}/unduh`;
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [teks, setTeks] = useState<string | null>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const perluAmbil = jenis === "pdf" || jenis === "teks" || jenis === "word";

  useEffect(() => {
    if (!perluAmbil) return;
    let batal = false;
    let url: string | null = null;
    (async () => {
      try {
        const res = await fetch(urlLihat, { cache: "no-store" });
        if (!res.ok) {
          const d = await res.json().catch(() => null);
          throw new Error(d?.message ?? "Berkas gagal dibuka");
        }
        const blob = await res.blob();
        if (batal) return;
        if (jenis === "pdf") {
          url = URL.createObjectURL(blob);
          setBlobUrl(url);
        } else if (jenis === "teks") {
          const t = await blob.text();
          if (!batal) setTeks(t.length > 500000 ? `${t.slice(0, 500000)}\n…` : t);
        } else {
          const mammoth = await import("mammoth");
          const hasil = await mammoth.convertToHtml({ arrayBuffer: await blob.arrayBuffer() });
          if (!batal) setHtml((hasil.value || "<p>Dokumen kosong</p>").replace(/\s(href|src)\s*=\s*"\s*javascript:[^"]*"/gi, "").replace(/\son\w+\s*=\s*"[^"]*"/gi, ""));
        }
      } catch (e) {
        if (!batal) setGalat((e as Error).message || "Berkas gagal dibuka");
      }
    })();
    return () => { batal = true; if (url) URL.revokeObjectURL(url); };
  }, [urlLihat, jenis, perluAmbil]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const memuat = <div className="flex justify-center py-20"><Loader2 size={26} className="animate-spin text-[#2962FF]" /></div>;

  let isi: React.ReactNode;
  if (galat) {
    isi = <Kosong judul="Berkas gagal dibuka" pesan={galat} urlUnduh={urlUnduh} />;
  } else if (jenis === "gambar") {
    isi = (
      <div className="flex min-h-full items-center justify-center p-4">
        <img src={urlLihat} alt={berkas.nama} onError={() => setGalat("Gambar gagal dimuat")} className="max-h-[78dvh] max-w-full rounded-xl object-contain shadow-lg" />
      </div>
    );
  } else if (jenis === "video") {
    isi = (
      <div className="flex min-h-full items-center justify-center p-4">
        <video src={urlLihat} controls playsInline className="max-h-[78dvh] w-full max-w-4xl rounded-xl bg-black" />
      </div>
    );
  } else if (jenis === "audio") {
    isi = (
      <div className="flex min-h-full items-center justify-center p-6">
        <audio src={urlLihat} controls className="w-full max-w-md" />
      </div>
    );
  } else if (jenis === "pdf") {
    isi = blobUrl ? <div className="px-2"><MateriPdfContinuous blobUrl={blobUrl} onError={() => setGalat("PDF gagal dibuka")} /></div> : memuat;
  } else if (jenis === "teks") {
    isi = teks === null ? memuat : (
      <pre className="mx-auto max-w-4xl whitespace-pre-wrap break-words p-4 font-mono text-[12.5px] leading-relaxed text-slate-800 dark:text-slate-100">{teks}</pre>
    );
  } else if (jenis === "word") {
    isi = html === null ? memuat : (
      <div className="mx-auto my-4 max-w-3xl rounded-2xl bg-white p-5 text-[14px] leading-relaxed text-slate-800 shadow-sm sm:p-8 [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-extrabold [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h3]:font-bold [&_img]:my-2 [&_img]:max-w-full [&_li]:ml-5 [&_ol]:list-decimal [&_p]:mb-2 [&_table]:my-3 [&_table]:w-full [&_td]:border [&_td]:border-slate-200 [&_td]:p-1.5 [&_ul]:list-disc"
        dangerouslySetInnerHTML={{ __html: html }} />
    );
  } else {
    isi = <Kosong judul="Pratinjau tidak tersedia" pesan={`Berkas .${berkas.ext || "ini"} belum bisa dibuka langsung. Unduh untuk membukanya.`} urlUnduh={urlUnduh} />;
  }

  return (
    <Portal>
    <div data-plain className="fixed inset-0 z-[96] flex items-end justify-center lg:items-center lg:p-6">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose} className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" />
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", damping: 26, stiffness: 320 }}
        className="relative z-10 flex h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-[28px] bg-slate-100 shadow-2xl dark:bg-slate-900 lg:h-[90dvh] lg:rounded-[28px]">
        <div className="flex shrink-0 items-center gap-3 px-4 py-3 lg:px-5" style={{ background: "linear-gradient(140deg, #A61B2E 0%, #D7263D 50%, #F0566A 100%)", color: "#FFFFFF" }}>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-extrabold" style={{ color: "#FFFFFF" }} title={berkas.nama}>{berkas.nama}</p>
            {keterangan && <p className="truncate text-[11px] font-semibold" style={{ color: "rgba(255,255,255,0.75)" }}>{keterangan}</p>}
          </div>
          <a href={urlUnduh} download aria-label="Unduh"
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-bold" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>
            <Download size={14} /><span className="hidden sm:inline">Unduh</span>
          </a>
          <button type="button" data-keep-style onClick={onClose} aria-label="Tutup"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto">{isi}</div>
      </motion.div>
    </div>
    </Portal>
  );
}

function Kosong({ judul, pesan, urlUnduh }: { judul: string; pesan: string; urlUnduh: string }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-3 p-8 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><FileQuestion size={28} /></span>
      <p className="text-base font-extrabold text-slate-900 dark:text-white">{judul}</p>
      <p className="max-w-sm text-xs text-slate-500 dark:text-slate-400">{pesan}</p>
      <a href={urlUnduh} download className="mt-1 flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold text-white" style={{ background: "linear-gradient(140deg, #A61B2E 0%, #D7263D 50%, #F0566A 100%)" }}>
        <Download size={15} /> Unduh Berkas
      </a>
    </div>
  );
}
