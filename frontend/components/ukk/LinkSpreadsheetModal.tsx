"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Search, Download, Upload, ExternalLink, Check, Loader2, Sheet, Trash2 } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { Avatar } from "@/components/shared/Avatar";
import { avatarColorFor } from "@/components/data-siswa/shared";
import { useIsAppMode } from "@/lib/pwaInstall";

type SiswaLink = { id: string; nama: string; nis: string; fotoProfil: string | null; url: string | null; updatedAt: string | null };
type KelasLink = { id: string; nama: string; siswa: SiswaLink[] };
type ImporHasil = { disimpan: number; dihapus: number; gagal: { baris: number; nis: string; alasan: string }[] };

const POLA = /^https:\/\/(docs|drive)\.google\.com\//;

function BarisSiswa({ tahapanId, s, onTersimpan }: { tahapanId: string; s: SiswaLink; onTersimpan: (url: string | null) => void }) {
  const toast = useToast();
  const [nilai, setNilai] = useState(s.url ?? "");
  const [simpan, setSimpan] = useState(false);
  useEffect(() => { setNilai(s.url ?? ""); }, [s.url]);
  const berubah = nilai.trim() !== (s.url ?? "");
  const salah = !!nilai.trim() && !POLA.test(nilai.trim());

  async function kirim(url: string) {
    if (url && !POLA.test(url)) { toast.error("Link tidak valid", "Gunakan link dari docs.google.com atau drive.google.com"); return; }
    setSimpan(true);
    try {
      const r = await fetch(`/api/ujian-ukk/tahapan/${tahapanId}/link-spreadsheet/${s.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { toast.error("Gagal menyimpan", typeof d?.message === "string" ? d.message : "Coba lagi"); return; }
      onTersimpan(d?.url ?? null);
    } catch {
      toast.error("Server tidak dapat dijangkau", "Periksa koneksi lalu coba lagi");
    } finally {
      setSimpan(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-slate-100 px-3 py-2.5 dark:bg-slate-700/60">
      <Avatar src={s.fotoProfil} nama={s.nama} sizePx={36} fallbackBg={avatarColorFor(s.nama)} textClassName="text-xs font-extrabold" />
      <div className="min-w-0 flex-1 basis-36">
        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{s.nama}</p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">NIS {s.nis}</p>
      </div>
      <form className="flex min-w-0 flex-[2] basis-64 items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (berubah) kirim(nilai.trim()); }}>
        <input value={nilai} onChange={(e) => setNilai(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/..."
          className={`min-w-0 flex-1 rounded-xl border bg-white px-3 py-2 text-xs text-slate-700 outline-none dark:bg-slate-800 dark:text-slate-200 ${salah ? "border-[#D97706]" : "border-slate-200 focus:border-primary dark:border-slate-600"}`} />
        {berubah ? (
          <button type="submit" disabled={simpan || salah} aria-label="Simpan link"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-white disabled:opacity-50">
            {simpan ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          </button>
        ) : s.url ? (
          <>
            <a href={s.url} target="_blank" rel="noopener noreferrer" aria-label="Buka link"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-primary dark:bg-slate-800"><ExternalLink size={14} /></a>
            <button type="button" onClick={() => kirim("")} disabled={simpan} aria-label="Hapus link"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-slate-400 hover:text-[#D7263D] disabled:opacity-50 dark:bg-slate-800">
              {simpan ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
            </button>
          </>
        ) : null}
      </form>
    </div>
  );
}

export function LinkSpreadsheetModal({ tahapan, onClose }: { tahapan: { id: string; judul: string } | null; onClose: () => void }) {
  const toast = useToast();
  const app = useIsAppMode();
  const [kelas, setKelas] = useState<KelasLink[]>([]);
  const [muat, setMuat] = useState(true);
  const [aktif, setAktif] = useState("");
  const [cari, setCari] = useState("");
  const [impor, setImpor] = useState(false);
  const [hasil, setHasil] = useState<ImporHasil | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const toastRef = useRef(toast);
  useEffect(() => { toastRef.current = toast; }, [toast]);

  const load = useCallback(async (id: string) => {
    setMuat(true);
    try {
      const r = await fetch(`/api/ujian-ukk/tahapan/${id}/link-spreadsheet`, { cache: "no-store" });
      const d = await r.json().catch(() => null);
      if (!r.ok) { toastRef.current.error("Gagal memuat", typeof d?.message === "string" ? d.message : "Coba lagi"); return; }
      const list: KelasLink[] = Array.isArray(d?.kelas) ? d.kelas : [];
      setKelas(list);
      setAktif((cur) => (list.some((k) => k.id === cur) ? cur : list[0]?.id ?? ""));
    } finally {
      setMuat(false);
    }
  }, []);

  useEffect(() => {
    if (!tahapan) return;
    setHasil(null); setCari("");
    load(tahapan.id);
  }, [tahapan, load]);

  const semua = useMemo(() => kelas.flatMap((k) => k.siswa), [kelas]);
  const terisi = semua.filter((s) => s.url).length;
  const kelasAktif = kelas.find((k) => k.id === aktif);
  const q = cari.trim().toLowerCase();
  const tampil = (q ? semua : kelasAktif?.siswa ?? []).filter((s) => !q || s.nama.toLowerCase().includes(q) || s.nis.includes(q));

  function perbarui(siswaId: string, url: string | null) {
    setKelas((list) => list.map((k) => ({ ...k, siswa: k.siswa.map((s) => (s.id === siswaId ? { ...s, url } : s)) })));
  }

  async function unggah(file: File) {
    if (!tahapan) return;
    setImpor(true); setHasil(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch(`/api/ujian-ukk/tahapan/${tahapan.id}/link-spreadsheet/impor`, { method: "POST", body: fd });
      const d = await r.json().catch(() => null);
      if (!r.ok) { toast.error("Impor gagal", typeof d?.message === "string" ? d.message : "Coba lagi"); return; }
      setHasil(d);
      toast.success("Impor selesai", `${d?.disimpan ?? 0} link disimpan`);
      load(tahapan.id);
    } catch {
      toast.error("Server tidak dapat dijangkau", "Periksa koneksi lalu coba lagi");
    } finally {
      setImpor(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <AnimatePresence>
      {tahapan && (
        <motion.div key="link-spreadsheet-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className={`fixed inset-0 z-50 flex justify-center bg-black/50 backdrop-blur-sm ${app ? "items-end" : "items-center p-4"}`}
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
            className={`flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden bg-white shadow-2xl dark:bg-slate-800 ${app ? "rounded-t-[28px]" : "rounded-3xl"}`}>

            <div className="flex shrink-0 items-start gap-4 px-4 pb-3 pt-5 sm:px-8 sm:pt-8">
              <button type="button" onClick={onClose} aria-label="Tutup"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDECEE] text-[#D7263D]"><X size={18} /></button>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400"><Sheet size={12} /> Link spreadsheet siswa</p>
                <h3 className="text-base font-extrabold leading-tight text-slate-900 dark:text-white">{tahapan.judul}</h3>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{terisi} dari {semua.length} siswa kelas XII sudah punya link</p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 px-4 pb-3 sm:px-8">
              <a href={`/api/ujian-ukk/tahapan/${tahapan.id}/link-spreadsheet/template`}
                className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-[11px] font-bold text-primary dark:bg-slate-700">
                <Download size={13} /> Unduh template Excel
              </a>
              <input ref={fileRef} type="file" accept=".xlsx" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) unggah(f); }} />
              <button type="button" onClick={() => fileRef.current?.click()} disabled={impor}
                className="flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-[11px] font-bold text-white disabled:opacity-60">
                {impor ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} Impor Excel
              </button>
              <p className="w-full text-[11px] text-slate-500 dark:text-slate-400 sm:w-auto sm:flex-1">Template berisi NIS siswa XII. Isi kolom Link Spreadsheet, lalu impor. Link yang dikosongkan akan dihapus.</p>
            </div>

            {hasil && (
              <div className="mx-4 mb-3 shrink-0 rounded-2xl bg-[#FFF4E0] px-4 py-3 text-xs text-[#B45309] sm:mx-8">
                <p className="font-bold">{hasil.disimpan} link disimpan{hasil.dihapus ? `, ${hasil.dihapus} dihapus` : ""}{hasil.gagal.length ? `, ${hasil.gagal.length} baris gagal` : ""}</p>
                {hasil.gagal.length > 0 && (
                  <ul className="mt-1 max-h-24 space-y-0.5 overflow-y-auto">
                    {hasil.gagal.map((g) => <li key={g.baris}>Baris {g.baris}{g.nis ? ` (NIS ${g.nis})` : ""}: {g.alasan}</li>)}
                  </ul>
                )}
              </div>
            )}

            <div className="flex shrink-0 flex-col gap-2 px-4 pb-3 sm:flex-row sm:items-center sm:px-8">
              {!q && kelas.length > 0 && (
                <div className="flex min-w-0 gap-2 overflow-x-auto pb-1 sm:flex-1 sm:pb-0">
                  {kelas.map((k) => {
                    const on = k.id === aktif;
                    const n = k.siswa.filter((s) => s.url).length;
                    return (
                      <button key={k.id} type="button" onClick={() => setAktif(k.id)}
                        className={`flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${on ? "bg-primary text-white" : "bg-slate-100 text-primary dark:bg-slate-700"}`}>
                        {k.nama}
                        <span className={`rounded-xl px-1.5 text-[10px] ${on ? "bg-white text-primary" : "bg-white text-slate-600"}`}>{n}/{k.siswa.length}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div className={`relative ${q ? "flex-1" : "sm:w-60"}`}>
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama atau NIS"
                  className="w-full rounded-xl bg-slate-100 py-2 pl-9 pr-3 text-xs text-slate-700 outline-none focus:ring-2 focus:ring-primary dark:bg-slate-700 dark:text-slate-200" />
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto px-4 pb-5 sm:px-8">
              {muat ? (
                <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500"><Loader2 size={18} className="animate-spin text-primary" /> Memuat…</div>
              ) : tampil.length === 0 ? (
                <p className="py-14 text-center text-xs font-semibold text-slate-500">{q ? "Tidak ada siswa yang cocok" : "Belum ada siswa kelas XII"}</p>
              ) : (
                tampil.map((s) => <BarisSiswa key={s.id} tahapanId={tahapan.id} s={s} onTersimpan={(url) => perbarui(s.id, url)} />)
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
