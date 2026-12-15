"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, BookOpen, Loader2, Upload, File as FileIcon, Check, Type, GraduationCap, AlignLeft, Eye, Paperclip } from "lucide-react";
import { BagianForm, DaftarCek, FormModalDesktop, INPUT_DESKTOP, LabelDesktop } from "@/components/shared/FormModalDesktop";
import { useToast } from "@/components/shared/ToastSystem";
import { useSheetHeader } from "@/components/app/AppUI";

export type MateriItem = {
  id: string;
  judul: string;
  deskripsi: string | null;
  mapel: string;
  kelasList: { id: string; nama: string }[];
  fileUrl: string | null;
  fileName: string | null;
  createdBy: { id: string; nama: string; role: string };
  createdAt: string;
  updatedAt: string;
};

type KelasOption = { id: string; nama: string };

const INPUT_CLS_BASE = "w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 transition-all focus:border-[#D7263D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D7263D]/15 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#00AAFA] dark:focus:bg-slate-700";

const INPUT_CLS_APP = "w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 transition-all focus:border-[#D7263D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D7263D]/15 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-700";

export function MateriFormModal({
  open, materi, onClose, onSaved, mapelOptions,
}: {
  open: boolean;
  materi?: MateriItem | null;
  onClose: () => void;
  onSaved: (m: MateriItem) => void;
  mapelOptions?: string[];
}) {
  const isEdit = !!materi;
  const h = useSheetHeader("#D7263D");
  const INPUT_CLS = h.app ? INPUT_CLS_APP : INPUT_CLS_BASE;
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [judul, setJudul] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [mapel, setMapel] = useState("");
  const [selectedKelasIds, setSelectedKelasIds] = useState<string[]>([]);
  const [kelasOptions, setKelasOptions] = useState<KelasOption[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setJudul(materi?.judul ?? "");
      setDeskripsi(materi?.deskripsi ?? "");
      setMapel(materi?.mapel ?? "");
      setSelectedKelasIds(materi?.kelasList?.map((k) => k.id) ?? []);
      setFile(null);
      setError("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      fetch("/api/kelas").then((r) => r.json()).then((d) => setKelasOptions(Array.isArray(d) ? d : [])).catch(() => {});
    }
  }, [open, materi]);

  function toggleKelas(id: string) {
    setSelectedKelasIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!judul.trim() || !mapel.trim()) {
      setError("Judul dan mata pelajaran wajib diisi.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("judul", judul);
      fd.append("deskripsi", deskripsi);
      fd.append("mapel", mapel);
      fd.append("kelasIds", JSON.stringify(selectedKelasIds));
      if (file) fd.append("file", file);

      const url = isEdit ? `/api/materi/${materi!.id}` : "/api/materi";
      const method = isEdit ? "PUT" : "POST";
      const res = await fetch(url, { method, body: fd });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        const msg = d.message ?? "Gagal menyimpan materi.";
        setError(msg);
        toast.error("Gagal menyimpan", msg);
        return;
      }
      const saved = await res.json();
      toast.success(isEdit ? "Materi diperbarui!" : "Materi ditambahkan!", judul);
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

  const pilihanMapel = mapelOptions ? (mapel && !mapelOptions.includes(mapel) ? [mapel, ...mapelOptions] : mapelOptions) : null;
  const namaBerkas = file?.name ?? materi?.fileName ?? "";
  const kelasTerpilih = kelasOptions.filter((k) => selectedKelasIds.includes(k.id));

  const desktop = (
    <FormModalDesktop
      judul={isEdit ? "Edit Materi" : "Tambah Materi"}
      ikon={BookOpen}
      onClose={onClose}
      onSimpan={handleSubmit}
      saving={saving}
      labelSimpan={isEdit ? "Simpan Perubahan" : "Tambah Materi"}
      error={error}
      kiri={<>
        <BagianForm nomor={1} judul="Informasi Materi">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <LabelDesktop wajib ikon={Type}>Judul</LabelDesktop>
              <input type="text" value={judul} onChange={(e) => setJudul(e.target.value)} placeholder="Contoh: Modul Dasar Akuntansi" className={INPUT_DESKTOP} />
            </label>
            <label className="block">
              <LabelDesktop wajib ikon={GraduationCap}>Mata Pelajaran</LabelDesktop>
              {pilihanMapel ? (
                <select value={mapel} onChange={(e) => setMapel(e.target.value)} className={INPUT_DESKTOP}>
                  <option value="">Pilih mata pelajaran…</option>
                  {pilihanMapel.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              ) : (
                <input type="text" value={mapel} onChange={(e) => setMapel(e.target.value)} placeholder="Contoh: Akuntansi Dasar" className={INPUT_DESKTOP} />
              )}
            </label>
          </div>
          <label className="mt-3 block">
            <LabelDesktop ikon={AlignLeft}>Deskripsi</LabelDesktop>
            <textarea rows={3} value={deskripsi} onChange={(e) => setDeskripsi(e.target.value)} placeholder="Ringkasan singkat isi materi ini…" className={INPUT_DESKTOP + " resize-none"} />
          </label>
        </BagianForm>

        <BagianForm nomor={2} judul="Kelas Target"
          aksi={<span className="rounded-full bg-[#2962FF]/10 px-2.5 py-1 text-[11px] font-bold text-[#2962FF] dark:bg-[#2962FF]/25 dark:text-[#F5A3AE]">{selectedKelasIds.length === 0 ? "Semua kelas" : `${selectedKelasIds.length} kelas`}</span>}>
          <div className="flex flex-wrap gap-2">
            {kelasOptions.length === 0 && <p className="text-sm text-slate-400">Memuat daftar kelas…</p>}
            {kelasOptions.map((k) => {
              const aktif = selectedKelasIds.includes(k.id);
              return (
                <button key={k.id} type="button" onClick={() => toggleKelas(k.id)}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${aktif ? "bg-[#D7263D] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600"}`}>
                  {aktif && <Check size={12} />}{k.nama}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">Tidak memilih kelas berarti materi terlihat oleh semua kelas.</p>
        </BagianForm>

        <BagianForm nomor={3} judul="Berkas Modul">
          <label className="group flex cursor-pointer items-center gap-4 rounded-2xl bg-slate-50 p-4 ring-2 ring-dashed ring-slate-200 transition-all hover:bg-[#2962FF]/5 hover:ring-[#2962FF]/50 dark:bg-slate-900/60 dark:ring-slate-700">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white transition-transform group-hover:scale-105" style={{ background: "linear-gradient(135deg, #D7263D, #2962FF)" }}>
              <Upload size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-extrabold text-slate-900 dark:text-white">{namaBerkas || "Pilih berkas modul"}</span>
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">{file ? "Berkas baru siap diunggah" : materi?.fileName ? "Berkas saat ini, klik untuk mengganti" : "PDF, PPT, atau ZIP, maksimal 20MB"}</span>
            </span>
            <span className="shrink-0 rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#D7263D] shadow-sm dark:bg-slate-800 dark:text-[#F5A3AE]">{namaBerkas ? "Ganti" : "Telusuri"}</span>
            <input ref={fileInputRef} type="file" accept=".pdf,.ppt,.pptx,.zip,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/zip,application/x-zip-compressed"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="hidden" />
          </label>
        </BagianForm>
      </>}
      kanan={<>
        <div className="rounded-2xl bg-white p-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.12)] dark:bg-slate-800">
          <p className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900 dark:text-white"><Eye size={14} className="text-[#2962FF] dark:text-[#F5A3AE]" /> Pratinjau</p>
          <div className="mt-3 rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-900/60">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/12 text-[#2962FF] dark:bg-[#2962FF]/25 dark:text-[#F5A3AE]"><FileIcon size={17} /></span>
              <div className="min-w-0 flex-1">
                <p className={`line-clamp-2 text-sm font-extrabold ${judul.trim() ? "text-slate-900 dark:text-white" : "text-slate-400"}`}>{judul.trim() || "Judul materi"}</p>
                <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">{mapel || "Mata pelajaran"}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1">
              {kelasTerpilih.length === 0
                ? <span className="rounded-md bg-[#3B82F6]/10 px-2 py-0.5 text-[10.5px] font-bold text-[#2563EB] dark:text-[#93C5FD]">Semua kelas</span>
                : kelasTerpilih.slice(0, 4).map((k) => <span key={k.id} className="rounded-md bg-[#3B82F6]/10 px-2 py-0.5 text-[10.5px] font-bold text-[#2563EB] dark:text-[#93C5FD]">{k.nama}</span>)}
              {kelasTerpilih.length > 4 && <span className="rounded-md bg-slate-200 px-1.5 py-0.5 text-[10.5px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-300">+{kelasTerpilih.length - 4}</span>}
            </div>
            {deskripsi.trim() && <p className="mt-2.5 line-clamp-3 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">{deskripsi}</p>}
            <p className="mt-2.5 flex items-center gap-1 truncate text-[11px] font-medium text-slate-500 dark:text-slate-400"><Paperclip size={11} className="shrink-0" /><span className="truncate">{namaBerkas || "Belum ada berkas"}</span></p>
          </div>
        </div>
        <DaftarCek items={[
          { label: "Judul materi", ok: !!judul.trim() },
          { label: "Mata pelajaran", ok: !!mapel.trim() },
          { label: "Berkas modul", ok: !!namaBerkas },
          { label: "Kelas target", ok: selectedKelasIds.length > 0, opsional: true },
          { label: "Deskripsi", ok: !!deskripsi.trim(), opsional: true },
        ]} />
      </>}
    />
  );

  return (
    <AnimatePresence>
      {open && !h.app && desktop}
      {open && h.app && (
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
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.93, y: 16 }}
            transition={{ type: "spring", damping: 22, stiffness: 320 }}
            className="relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-800 sm:rounded-3xl"
          >
            <div
              className="relative flex shrink-0 items-center gap-3 overflow-hidden px-6 py-5"
              style={{ background: h.bg }}
            >
              <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${h.iconBox}`}>
                <BookOpen size={18} />
              </div>
              <div>
                <h2 className={`text-base font-extrabold ${h.title}`}>
                  {isEdit ? "Edit Materi" : "Tambah Materi"}
                </h2>
              </div>
              <button
                onClick={onClose}
                className={`absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${h.close}`}
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">
                    Judul <span className="text-[#5D900F] dark:text-[#F5A3AE]">*</span>
                  </label>
                  <input type="text" value={judul} onChange={(e) => setJudul(e.target.value)}
                    placeholder="Contoh: Modul Dasar Akuntansi Perusahaan Jasa" className={INPUT_CLS} />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">
                    Mata Pelajaran <span className="text-[#5D900F] dark:text-[#F5A3AE]">*</span>
                  </label>
                  {mapelOptions ? (
                    <select value={mapel} onChange={(e) => setMapel(e.target.value)} className={INPUT_CLS}>
                      <option value="">Pilih mata pelajaran…</option>
                      {(mapel && !mapelOptions.includes(mapel) ? [mapel, ...mapelOptions] : mapelOptions).map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  ) : (
                    <input type="text" value={mapel} onChange={(e) => setMapel(e.target.value)}
                      placeholder="Contoh: Akuntansi Dasar" className={INPUT_CLS} />
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Kelas Target
                  <span className="ml-1.5 font-normal text-gray-400">
                    {selectedKelasIds.length === 0 ? "(Semua Kelas)" : `(${selectedKelasIds.length} kelas dipilih)`}
                  </span>
                </label>
                <div className="flex flex-wrap gap-2 rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-slate-600 dark:bg-slate-700">
                  {kelasOptions.length === 0 && (
                    <p className="text-sm text-gray-400 dark:text-slate-500">Memuat daftar kelas…</p>
                  )}
                  {kelasOptions.map((k) => {
                    const active = selectedKelasIds.includes(k.id);
                    return (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => toggleKelas(k.id)}
                        className={
                          "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors " +
                          (active
                            ? (h.app ? "border-[#D7263D] bg-[#D7263D] text-white" : "border-[#D7263D] bg-[#D7263D] text-white")
                            : "border-gray-200 bg-white text-gray-600 hover:border-[#D7263D]/40 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300")
                        }
                      >
                        {active && <Check size={12} />}
                        {k.nama}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[11px] text-gray-400 dark:text-slate-500">
                  Tidak memilih kelas berarti materi ini terlihat oleh semua kelas.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">Deskripsi</label>
                <textarea rows={3} value={deskripsi} onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Ringkasan singkat isi materi ini…" className={INPUT_CLS + " resize-none"} />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  File Modul <span className="text-[#5D900F] dark:text-[#F5A3AE]">*</span>
                </label>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 px-4 py-3 transition-colors hover:border-[#D7263D]/40 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700">
                  <Upload size={16} className="shrink-0 text-[#D7263D]" />
                  <div className="min-w-0 flex-1">
                    {file ? (
                      <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-gray-800 dark:text-slate-200">
                        <FileIcon size={13} className="shrink-0" /> {file.name}
                      </p>
                    ) : materi?.fileName ? (
                      <p className="truncate text-sm font-semibold text-gray-800 dark:text-slate-200">{materi.fileName} <span className="font-normal text-gray-400">(file saat ini, pilih untuk ganti)</span></p>
                    ) : (
                      <p className="text-sm font-semibold text-gray-500 dark:text-slate-400">Klik untuk unggah PDF, PPT, DOC, ZIP, atau RAR (maks. 100MB)</p>
                    )}
                  </div>
                  <input ref={fileInputRef} type="file" accept=".pdf,.ppt,.pptx,.zip,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/zip,application/x-zip-compressed"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="hidden" />
                </label>
              </div>

              {error && (
                <p className="rounded-xl bg-[#F6FEE8] px-4 py-2.5 text-sm text-[#5D900F] dark:bg-slate-700 dark:text-[#F5A3AE]">
                  {error}
                </p>
              )}
            </form>

            <div className="flex shrink-0 justify-end gap-3 border-t border-gray-100 p-6 pt-4 dark:border-slate-700">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={saving}
                className={`flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-60 ${h.app ? "rounded-xl bg-[#D7263D]" : "rounded-xl bg-[#D7263D]"}`}
              >
                {saving && <Loader2 size={14} className="animate-spin" />}
                {saving ? "Menyimpan…" : isEdit ? "Simpan Perubahan" : "Tambah Materi"}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
