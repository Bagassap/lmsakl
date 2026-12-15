"use client";

import { motion } from "framer-motion";
import { ChevronLeft, Download, FileText, Paperclip, Users, type LucideIcon } from "lucide-react";
import { Portal } from "@/components/shared/Portal";
import { GRADIEN_APP, type AppItemMeta } from "./AppMateriTugasUI";

export type InfoDetail = { icon: LucideIcon; label: string; value: string };
export type AksiDetail = { label: string; icon?: LucideIcon; onClick?: () => void; href?: string; danger?: boolean; disabled?: boolean };

function Kartu({ judul, ikon: Ikon, children }: { judul: string; ikon: LucideIcon; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-4 shadow-[0_4px_18px_-10px_rgba(15,23,42,0.25)] dark:bg-slate-800">
      <h2 className="mb-2.5 flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2962FF]/10 text-[#A61B2E] dark:bg-[#2962FF]/25 dark:text-[#F5A3AE]">
          <Ikon size={14} />
        </span>
        {judul}
      </h2>
      {children}
    </section>
  );
}

function TombolAksi({ aksi, utama }: { aksi: AksiDetail; utama?: boolean }) {
  const Ikon = aksi.icon;
  const cls = utama
    ? "flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold text-white shadow-[0_12px_26px_-10px_rgba(215,38,61,0.8)] transition active:scale-[0.98] disabled:opacity-50"
    : `flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-3 text-[13px] font-bold transition active:scale-[0.98] ${aksi.danger
      ? "bg-[#DC2626]/10 text-[#B91C1C] dark:bg-[#DC2626]/20 dark:text-[#FCA5A5]"
      : "bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#BFDBFE]"}`;
  const style = utama ? { background: GRADIEN_APP } : undefined;
  const isi = <>{Ikon && <Ikon size={utama ? 16 : 14} />}{aksi.label}</>;
  if (aksi.href) return <a href={aksi.href} target="_blank" rel="noopener noreferrer" className={cls} style={style}>{isi}</a>;
  return <button type="button" onClick={aksi.onClick} disabled={aksi.disabled} className={cls} style={style}>{isi}</button>;
}

export function LayarDetailApp({
  jenis, icon: Icon, judul, mapel, status, info, deskripsi, kelas = [], lampiran, utama, lainnya = [], onBack,
}: {
  jenis: "materi" | "tugas";
  icon: LucideIcon;
  judul: string;
  mapel: string;
  status?: AppItemMeta;
  info: InfoDetail[];
  deskripsi?: string | null;
  kelas?: string[];
  lampiran?: { nama: string; href: string } | null;
  utama?: AksiDetail;
  lainnya?: AksiDetail[];
  onBack: () => void;
}) {
  const adaKaki = !!utama || lainnya.length > 0;
  return (
    <Portal>
      <motion.div
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 32, stiffness: 320 }}
        data-plain
        className="fixed inset-0 z-[90] flex flex-col bg-slate-50 dark:bg-[#0F172A] lg:hidden">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="relative overflow-hidden rounded-b-[32px] px-5 pb-16 pt-[max(1rem,env(safe-area-inset-top))] text-white" style={{ background: GRADIEN_APP }}>
            <span className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
            <span className="pointer-events-none absolute -bottom-16 left-10 h-36 w-36 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }} />
            <div className="relative flex items-center justify-between">
              <button type="button" onClick={onBack} aria-label="Kembali"
                className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ background: "rgba(255,255,255,0.16)" }}>
                <ChevronLeft size={20} />
              </button>
              <span className="rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider" style={{ background: "rgba(255,255,255,0.16)" }}>
                {jenis === "materi" ? "Materi" : "Tugas"}
              </span>
            </div>
            <div className="relative mt-5 flex items-start gap-3.5">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl" style={{ background: "rgba(255,255,255,0.18)" }}>
                <Icon size={26} />
              </span>
              <div className="min-w-0 flex-1">
                <h1 className="text-lg font-extrabold leading-snug">{judul}</h1>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="max-w-full truncate rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ background: "rgba(255,255,255,0.16)" }}>{mapel}</span>
                  {status && (
                    <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>
                      <status.icon size={11} />{status.text}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="relative -mt-10 space-y-3 px-4 pb-6">
            <div className="grid grid-cols-2 gap-2.5 rounded-3xl bg-white p-3 shadow-[0_12px_30px_-14px_rgba(46,16,101,0.45)] dark:bg-slate-800">
              {info.map((r) => (
                <div key={r.label} className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-slate-50 p-2.5 dark:bg-slate-900/60">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${jenis === "materi"
                    ? "bg-[#2962FF]/12 text-[#A61B2E] dark:bg-[#2962FF]/25 dark:text-[#F5A3AE]"
                    : "bg-[#2563EB]/10 text-[#1D4ED8] dark:bg-[#2563EB]/25 dark:text-[#93C5FD]"}`}>
                    <r.icon size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">{r.label}</span>
                    <span className="block truncate text-[13px] font-extrabold text-slate-900 dark:text-white">{r.value}</span>
                  </span>
                </div>
              ))}
            </div>

            <Kartu judul="Deskripsi" ikon={FileText}>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {deskripsi?.trim() || (jenis === "materi" ? "Belum ada deskripsi untuk materi ini." : "Belum ada deskripsi untuk tugas ini.")}
              </p>
            </Kartu>

            {kelas.length > 0 && (
              <Kartu judul="Kelas" ikon={Users}>
                <div className="flex flex-wrap gap-1.5">
                  {kelas.map((k) => (
                    <span key={k} className="rounded-full bg-[#2962FF]/10 px-3 py-1 text-[11px] font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#BFDBFE]">{k}</span>
                  ))}
                </div>
              </Kartu>
            )}

            {lampiran && (
              <Kartu judul="Lampiran" ikon={Paperclip}>
                <a href={lampiran.href} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3 active:bg-slate-100 dark:bg-slate-900/60">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#A61B2E] dark:bg-[#2962FF]/25 dark:text-[#F5A3AE]">
                    <FileText size={18} />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-slate-800 dark:text-slate-100">{lampiran.nama}</span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white" style={{ background: GRADIEN_APP }}>
                    <Download size={14} />
                  </span>
                </a>
              </Kartu>
            )}
          </div>
        </div>

        {adaKaki && (
          <div className="shrink-0 space-y-2 rounded-t-[28px] bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 shadow-[0_-10px_30px_-18px_rgba(15,23,42,0.4)] dark:bg-slate-800">
            {utama && <TombolAksi aksi={utama} utama />}
            {lainnya.length > 0 && <div className="flex gap-2">{lainnya.map((a) => <TombolAksi key={a.label} aksi={a} />)}</div>}
          </div>
        )}
      </motion.div>
    </Portal>
  );
}
