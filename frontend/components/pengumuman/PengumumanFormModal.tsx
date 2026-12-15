"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Megaphone, Loader2, Pin, Type, AlignLeft, Tag, Eye, Check } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { useIsAppMode } from "@/lib/pwaInstall";
import { BagianForm, DaftarCek, FormModalDesktop, INPUT_DESKTOP, LabelDesktop } from "@/components/shared/FormModalDesktop";
import { ChipKategori, ChipPrioritas, ChipSemat, KotakKategori, gayaKategori } from "./gayaPengumuman";

export type PengumumanItem = {
  id: string;
  slug: string;
  judul: string;
  konten: string;
  kategori: string;
  isPinned: boolean;
  prioritas: string;
  author: { id: string; nama: string; role: string; fotoProfil?: string | null };
  _count: { komentar: number };
  createdAt: string;
  updatedAt: string;
};

const KATEGORI_OPTIONS = ["Umum", "Akademik", "Magang", "Ujian", "Lainnya"];
const PRIORITAS_OPTIONS = [
  { value: "NORMAL",   label: "Normal",   cls: "bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-slate-300" },
  { value: "PENTING",  label: "Penting",  cls: "bg-[#FFFFFF] text-[#000000] dark:bg-slate-700 dark:text-[#F5A3AE]" },
  { value: "MENDESAK", label: "Mendesak", cls: "bg-[#F6FEE8] text-[#48700B] dark:bg-slate-700 dark:text-[#F5A3AE]" },
];

const INPUT_CLS = "w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 transition-all focus:border-[#D7263D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D7263D]/15 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#D7263D] dark:focus:bg-slate-700";

export function PengumumanFormModal({
  open,
  pengumuman,
  onClose,
  onSaved,
}: {
  open: boolean;
  pengumuman?: PengumumanItem | null;
  onClose: () => void;
  onSaved: (p: PengumumanItem) => void;
}) {
  const isEdit = !!pengumuman;
  const toast = useToast();
  const app = useIsAppMode();
  const [judul,     setJudul]     = useState("");
  const [konten,    setKonten]    = useState("");
  const [kategori,  setKategori]  = useState("Umum");
  const [prioritas, setPrioritas] = useState("NORMAL");
  const [isPinned,  setIsPinned]  = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [error,     setError]     = useState("");

  useEffect(() => {
    if (open) {
      setJudul(pengumuman?.judul     ?? "");
      setKonten(pengumuman?.konten   ?? "");
      setKategori(pengumuman?.kategori ?? "Umum");
      setPrioritas(pengumuman?.prioritas ?? "NORMAL");
      setIsPinned(pengumuman?.isPinned ?? false);
      setError("");
    }
  }, [open, pengumuman]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!judul.trim() || !konten.trim()) {
      setError("Judul dan konten wajib diisi.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const url    = isEdit ? `/api/pengumuman/${pengumuman!.id}` : "/api/pengumuman";
      const method = isEdit ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ judul, konten, kategori, prioritas, isPinned }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        const msg = d.message ?? "Gagal menyimpan pengumuman.";
        setError(msg);
        toast.error("Gagal menyimpan", msg);
        return;
      }
      const saved = await res.json();
      toast.success(
        isEdit ? "Pengumuman diperbarui!" : "Pengumuman dibuat!",
        judul,
      );
      onSaved(saved);
      onClose();
    } catch {
      const msg = "Server tidak dapat dijangkau.";
      setError(msg);
      toast.error("Koneksi bermasalah", msg);
    } finally {
      setSaving(false);
    }
  }

  const desktop = (
    <FormModalDesktop
      judul={isEdit ? "Edit Pengumuman" : "Buat Pengumuman"}
      ikon={Megaphone}
      onClose={onClose}
      onSimpan={handleSubmit}
      saving={saving}
      labelSimpan={isEdit ? "Simpan Perubahan" : "Publikasikan"}
      error={error}
      lebar="max-w-4xl"
      kiri={<>
        <BagianForm nomor={1} judul="Informasi Pengumuman">
          <label className="block">
            <LabelDesktop wajib ikon={Type}>Judul</LabelDesktop>
            <input type="text" value={judul} onChange={(e) => setJudul(e.target.value)} placeholder="Judul pengumuman yang singkat dan jelas" className={INPUT_DESKTOP} />
          </label>
          <div className="mt-4">
            <LabelDesktop ikon={Tag}>Kategori</LabelDesktop>
            <div className="flex flex-wrap gap-2">
              {KATEGORI_OPTIONS.map((k) => {
                const aktif = kategori === k;
                const g = gayaKategori(k);
                return (
                  <button key={k} type="button" onClick={() => setKategori(k)}
                    className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${aktif ? "text-white shadow-sm" : "hover:brightness-95"}`}
                    style={aktif ? { background: g.warna } : { background: `${g.warna}1A`, color: g.warna }}>
                    {aktif ? <Check size={12} /> : <g.icon size={12} />}{k}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-4">
            <LabelDesktop>Prioritas</LabelDesktop>
            <div className="grid grid-cols-3 gap-2">
              {([["NORMAL", "Normal", "#64748B"], ["PENTING", "Penting", "#D97706"], ["MENDESAK", "Mendesak", "#DC2626"]] as const).map(([v, l, w]) => {
                const aktif = prioritas === v;
                return (
                  <button key={v} type="button" onClick={() => setPrioritas(v)}
                    className={`rounded-xl px-3 py-2.5 text-xs font-bold transition-all ${aktif ? "ring-2" : "bg-slate-50 text-slate-500 hover:bg-slate-100 dark:bg-slate-900/60 dark:text-slate-400"}`}
                    style={aktif ? { background: `${w}1A`, color: w, boxShadow: `inset 0 0 0 2px ${w}` } : undefined}>
                    {l}
                  </button>
                );
              })}
            </div>
          </div>
        </BagianForm>

        <BagianForm nomor={2} judul="Isi Pengumuman">
          <label className="block">
            <LabelDesktop wajib ikon={AlignLeft}>Konten</LabelDesktop>
            <textarea rows={8} value={konten} onChange={(e) => setKonten(e.target.value)} placeholder="Tulis isi pengumuman secara lengkap dan informatif…" className={INPUT_DESKTOP + " resize-none"} />
          </label>
          <button type="button" onClick={() => setIsPinned((v) => !v)}
            className={`mt-3 flex w-full items-center gap-3 rounded-2xl p-3.5 text-left transition-colors ${isPinned ? "bg-[#2962FF]/10 dark:bg-[#2962FF]/20" : "bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/60"}`}>
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isPinned ? "text-white" : "bg-white text-slate-400 dark:bg-slate-800"}`}
              style={isPinned ? { background: "linear-gradient(135deg, #D7263D, #2962FF)" } : undefined}>
              <Pin size={17} />
            </span>
            <span className="min-w-0 flex-1 text-sm font-extrabold text-slate-900 dark:text-white">Sematkan di paling atas</span>
            <span className="relative h-6 w-11 shrink-0 rounded-full transition-colors" style={{ background: isPinned ? "#2962FF" : "#CBD5E1" }}>
              <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all" style={{ left: isPinned ? 22 : 2 }} />
            </span>
          </button>
        </BagianForm>
      </>}
      kanan={<>
        <div className="rounded-2xl bg-white p-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.12)] dark:bg-slate-800">
          <p className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900 dark:text-white"><Eye size={14} className="text-[#2962FF] dark:text-[#F5A3AE]" /> Pratinjau</p>
          <div className="mt-3 rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-900/60">
            <div className="flex items-start gap-3">
              <KotakKategori kategori={kategori} ukuran="h-10 w-10" ikon={17} />
              <p className={`line-clamp-2 min-w-0 flex-1 text-sm font-extrabold ${judul.trim() ? "text-slate-900 dark:text-white" : "text-slate-400"}`}>{judul.trim() || "Judul pengumuman"}</p>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1">
              <ChipKategori kategori={kategori} />
              <ChipPrioritas prioritas={prioritas} />
              {isPinned && <ChipSemat />}
            </div>
            {konten.trim() && <p className="mt-2.5 line-clamp-4 whitespace-pre-wrap text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">{konten}</p>}
          </div>
        </div>
        <DaftarCek items={[
          { label: "Judul pengumuman", ok: !!judul.trim() },
          { label: "Isi pengumuman", ok: !!konten.trim() },
          { label: "Disematkan", ok: isPinned, opsional: true },
        ]} />
      </>}
    />
  );

  return (
    <AnimatePresence>
      {open && !app && desktop}
      {open && app && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.93, y: 16 }}
            animate={{ opacity: 1, scale: 1,    y: 0 }}
            exit={{ opacity: 0, scale: 0.93, y: 16 }}
            transition={{ type: "spring", damping: 22, stiffness: 320 }}
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl dark:bg-slate-800 sm:rounded-3xl"
          >
            <div
              className="app-sheet-header relative flex items-center gap-3 overflow-hidden px-6 py-5"
              style={{ background: "#D7263D" }}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#D7263D]">
                <Megaphone size={18} className="text-white" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-white">
                  {isEdit ? "Edit Pengumuman" : "Buat Pengumuman"}
                </h2>
              </div>
              <button
                onClick={onClose}
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#D7263D] transition-colors hover:bg-[#FDECEE]"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Judul <span className="text-[#5D900F] dark:text-[#F5A3AE]">*</span>
                </label>
                <input
                  type="text"
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder="Judul pengumuman yang singkat dan jelas"
                  className={INPUT_CLS}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">Kategori</label>
                  <select
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value)}
                    className={INPUT_CLS}
                  >
                    {KATEGORI_OPTIONS.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">Prioritas</label>
                  <div className="flex gap-1.5">
                    {PRIORITAS_OPTIONS.map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => setPrioritas(p.value)}
                        className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-bold transition-all ${
                          prioritas === p.value
                            ? `${p.cls} ring-2 ring-offset-1 ring-[#D7263D]`
                            : "bg-gray-100 text-gray-500 hover:bg-gray-200 dark:bg-slate-700 dark:text-slate-400"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Konten <span className="text-[#5D900F] dark:text-[#F5A3AE]">*</span>
                </label>
                <textarea
                  rows={6}
                  value={konten}
                  onChange={(e) => setKonten(e.target.value)}
                  placeholder="Tulis isi pengumuman secara lengkap dan informatif…"
                  className={INPUT_CLS + " resize-none"}
                />
              </div>

              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700 dark:hover:bg-slate-600">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="h-4 w-4 accent-[#D7263D]"
                />
                <Pin size={14} className="text-[#D7263D]" />
                <div>
                  <p className="text-sm font-semibold text-gray-800 dark:text-slate-200">Sematkan pengumuman ini</p>
                  <p className="text-xs text-gray-400 dark:text-slate-500">Akan tampil di paling atas dengan penanda khusus</p>
                </div>
              </label>

              {error && (
                <p className="rounded-xl bg-[#F6FEE8] px-4 py-2.5 text-sm text-[#5D900F] dark:bg-slate-700 dark:text-[#F5A3AE]">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-60"
                  style={{ background: "#D7263D" }}
                >
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  {saving ? "Menyimpan…" : isEdit ? "Simpan Perubahan" : "Publikasikan"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
