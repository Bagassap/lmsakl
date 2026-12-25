"use client";

import { tglDMY } from "@/lib/tanggal";
import { TanggalDMY } from "@/components/shared/TanggalDMY";
import { DateInputID } from "@/components/shared/DateInputID";
import { TimeInput24 } from "@/components/shared/TimeInput24";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, ClipboardList, Loader2, Upload, File as FileIcon, CalendarClock, Send,
  ListChecks, PenLine, Plus, Trash2, CheckCircle2, Check, Sheet, FileDown, FileUp, Type, GraduationCap, AlignLeft, Eye, Library, Save, Timer, Shuffle,
} from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { formatTglJam } from "./types";
import type { TugasItem, TugasTipe, KelasSiswaItem } from "./types";
import { useSheetHeader } from "@/components/app/AppUI";
import type { UniverSpreadsheetHandle } from "./UniverSpreadsheet";

const UniverSpreadsheet = dynamic(() => import("./UniverSpreadsheet").then((m) => m.UniverSpreadsheet), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] items-center justify-center rounded-xl border border-gray-200 dark:border-slate-600">
      <Loader2 size={20} className="animate-spin text-gray-400" />
    </div>
  ),
});
import { BagianForm, DaftarCek, FormModalDesktop, INPUT_DESKTOP, LabelDesktop } from "@/components/shared/FormModalDesktop";
import { downloadTemplateSoal, parseSoalDocx } from "@/lib/soalWord";
import { PilihBankSoal, simpanKeBank } from "./BankSoal";

type KelasOption = { id: string; nama: string };

type SoalDraft = {
  pertanyaan: string;
  pilihanA: string;
  pilihanB: string;
  pilihanC: string;
  pilihanD: string;
  jawabanBenar: string;
};

function emptySoal(): SoalDraft {
  return { pertanyaan: "", pilihanA: "", pilihanB: "", pilihanC: "", pilihanD: "", jawabanBenar: "" };
}

const INPUT_CLS = "w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 transition-all focus:border-[#D7263D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D7263D]/15 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#00AAFA] dark:focus:bg-slate-700";

function toLocalInputValue(iso?: string | null) {
  const d = iso ? new Date(iso) : new Date(Date.now() + 24 * 3600 * 1000);
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const parts = fmt.formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

function wibInputToIso(value: string) {
  return new Date(`${value}:00+07:00`).toISOString();
}

const TIPE_OPTIONS: { value: TugasTipe; label: string; icon: typeof Send; gradient: string; onLight?: boolean; desc: string }[] = [
  { value: "SUBMIT", label: "Kirim File", icon: Send, gradient: "#D7263D", desc: "Siswa mengunggah file jawaban (PDF/PPT/ZIP) atau mengirim link Google Drive." },
  { value: "PILIHAN_GANDA", label: "Pilihan Ganda", icon: ListChecks, gradient: "#A1F919", onLight: true, desc: "Siswa memilih jawaban A–D untuk tiap soal." },
  { value: "ESSAY", label: "Essay", icon: PenLine, gradient: "#0EA5E9", desc: "Siswa mengetik jawaban esai untuk tiap soal." },
  { value: "SPREADSHEET", label: "Spreadsheet", icon: Sheet, gradient: "#A1F919", desc: "Siswa mengisi lembar kerja mirip Excel (rumus, multi-sheet, format sel) langsung di LMS." },
];

export function TugasFormModal({
  open, tugas, onClose, onSaved, mapelOptions,
}: {
  open: boolean;
  tugas?: TugasItem | null;
  onClose: () => void;
  onSaved: (t: TugasItem) => void;
  mapelOptions?: string[];
}) {
  const isEdit = !!tugas;
  const h = useSheetHeader("#D7263D");
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mapel, setMapel] = useState("");
  const [selectedKelasIds, setSelectedKelasIds] = useState<string[]>([]);
  const [kelasOptions, setKelasOptions] = useState<KelasOption[]>([]);
  const [judul, setJudul] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [deadline, setDeadline] = useState(toLocalInputValue());
  const [tipe, setTipe] = useState<TugasTipe>("SUBMIT");
  const [file, setFile] = useState<File | null>(null);
  const [starterSpreadsheet, setStarterSpreadsheet] = useState<string | null>(null);
  const [spreadsheetKey, setSpreadsheetKey] = useState(0);
  const spreadsheetRef = useRef<UniverSpreadsheetHandle>(null);
  const [importLinkUrl, setImportLinkUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [spreadsheetMode, setSpreadsheetMode] = useState<"SAMA" | "PER_SISWA">("SAMA");
  const [kelasSiswaList, setKelasSiswaList] = useState<KelasSiswaItem[]>([]);
  const [kelasSiswaLoading, setKelasSiswaLoading] = useState(false);
  const [perSiswaLinks, setPerSiswaLinks] = useState<Record<string, string>>({});
  const [starterErrors, setStarterErrors] = useState<{ siswaId: string; message: string }[]>([]);
  const [soalList, setSoalList] = useState<SoalDraft[]>([emptySoal()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [durasi, setDurasi] = useState("");
  const [acakSoal, setAcakSoal] = useState(false);
  const [mulaiAt, setMulaiAt] = useState("");
  const [bukaBank, setBukaBank] = useState(false);
  const [simpanBank, setSimpanBank] = useState(false);

  const isSoalBased = tipe === "PILIHAN_GANDA" || tipe === "ESSAY";

  useEffect(() => {
    if (open) {
      setMapel(tugas?.mapel ?? "");
      setSelectedKelasIds(tugas?.kelasList?.map((k) => k.id) ?? []);
      setJudul(tugas?.judul ?? "");
      setDeskripsi(tugas?.deskripsi ?? "");
      setDeadline(toLocalInputValue(tugas?.deadline));
      setTipe((tugas?.tipe as TugasTipe) ?? "SUBMIT");
      setFile(null);
      setStarterSpreadsheet(tugas?.starterSpreadsheet ?? null);
      setSpreadsheetKey((k) => k + 1);
      setImportLinkUrl(tugas?.starterSpreadsheetSourceUrl ?? "");
      setImportError("");
      const existingStarters = tugas?.spreadsheetStarters ?? [];
      setSpreadsheetMode(existingStarters.length > 0 ? "PER_SISWA" : "SAMA");
      setPerSiswaLinks(Object.fromEntries(existingStarters.map((s) => [s.siswaId, s.sourceUrl ?? ""])));
      setStarterErrors([]);
      setSoalList(
        tugas?.soal?.length
          ? tugas.soal.map((s) => ({
              pertanyaan: s.pertanyaan,
              pilihanA: s.pilihanA ?? "",
              pilihanB: s.pilihanB ?? "",
              pilihanC: s.pilihanC ?? "",
              pilihanD: s.pilihanD ?? "",
              jawabanBenar: s.jawabanBenar ?? "",
            }))
          : [emptySoal()]
      );
      setError("");
      setDurasi(tugas?.durasiMenit ? String(tugas.durasiMenit) : "");
      setAcakSoal(!!tugas?.acakSoal);
      setMulaiAt(tugas?.mulaiAt ? toLocalInputValue(tugas.mulaiAt) : "");
      if (fileInputRef.current) fileInputRef.current.value = "";
      fetch("/api/kelas").then((r) => r.json()).then((d) => setKelasOptions(Array.isArray(d) ? d : [])).catch(() => {});
    }
  }, [open, tugas]);

  useEffect(() => {
    if (!open || tipe !== "SPREADSHEET" || spreadsheetMode !== "PER_SISWA" || selectedKelasIds.length === 0) {
      setKelasSiswaList([]);
      return;
    }
    setKelasSiswaLoading(true);
    fetch(`/api/tugas/kelas-siswa?kelasIds=${selectedKelasIds.join(",")}`)
      .then((r) => r.json())
      .then((d) => setKelasSiswaList(Array.isArray(d) ? d : []))
      .catch(() => setKelasSiswaList([]))
      .finally(() => setKelasSiswaLoading(false));
  }, [open, tipe, spreadsheetMode, selectedKelasIds.join(",")]);

  function toggleKelas(id: string) {
    setSelectedKelasIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleImportLink() {
    if (!importLinkUrl.trim()) return;
    setImporting(true);
    setImportError("");
    try {
      const res = await fetch("/api/tugas/import-spreadsheet-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: importLinkUrl.trim() }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setImportError(d.message ?? "Gagal mengimpor spreadsheet.");
        return;
      }
      setStarterSpreadsheet(d.snapshot ?? null);
      setSpreadsheetKey((k) => k + 1);
      toast.success("Berhasil diimpor", "Isi Google Sheets sudah dimuat ke lembar kerja.");
    } catch {
      setImportError("Server tidak dapat dijangkau.");
    } finally {
      setImporting(false);
    }
  }

  function updateSoal(idx: number, patch: Partial<SoalDraft>) {
    setSoalList((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  }
  function addSoal() {
    setSoalList((prev) => [...prev, emptySoal()]);
  }
  const isKosong = (x: SoalDraft) => !x.pertanyaan.trim() && !x.pilihanA && !x.pilihanB && !x.pilihanC && !x.pilihanD && !x.jawabanBenar.trim();

  const [bulk, setBulk] = useState("");
  function addMany() {
    const n = Math.min(100, Math.max(0, parseInt(bulk, 10) || 0));
    if (n < 1) return;
    setSoalList((prev) => [...prev, ...Array.from({ length: n }, () => emptySoal())]);
    setBulk("");
    toast.success(`${n} soal ditambahkan`, "Tinggal isi pertanyaan dan jawabannya.");
  }

  const wordRef = useRef<HTMLInputElement>(null);
  const [wordBusy, setWordBusy] = useState(false);
  async function handleWord(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!/\.docx$/i.test(f.name)) { toast.error("Berkas harus .docx", "Simpan dokumen Word sebagai .docx lalu coba lagi."); return; }
    setWordBusy(true);
    try {
      const hasil = await parseSoalDocx(f, tipe);
      if (hasil.length === 0) {
        toast.warning("Soal tidak terbaca", "Pakai templat Word: tiap soal diawali nomor (1. 2. 3.) dan jawabannya di baris 'Jawaban:' / 'Kunci:'.");
        return;
      }
      setSoalList((prev) => (prev.every(isKosong) ? hasil : [...prev.filter((x) => !isKosong(x)), ...hasil]));
      const tanpaJawaban = hasil.filter((x) => !x.jawabanBenar.trim()).length;
      toast.success(`${hasil.length} soal dibaca dari Word`, tanpaJawaban ? `${tanpaJawaban} soal belum ada jawaban/kunci, lengkapi di bawah.` : "Periksa lalu simpan tugas.");
    } catch {
      toast.error("Gagal membaca berkas Word", "Pastikan berkasnya tidak rusak dan berformat .docx.");
    } finally {
      setWordBusy(false);
    }
  }
  function ambilDariBank(hasil: SoalDraft[]) {
    if (!hasil.length) return;
    setSoalList((prev) => (prev.every(isKosong) ? hasil : [...prev.filter((x) => !isKosong(x)), ...hasil]));
    toast.success(`${hasil.length} soal dari bank soal ditambahkan`);
  }

  async function simpanSoalKeBank() {
    const isi = soalList.filter((s) => s.pertanyaan.trim());
    if (!mapel.trim()) { toast.warning("Pilih mata pelajaran dulu"); return; }
    if (!isi.length) { toast.warning("Belum ada soal untuk disimpan"); return; }
    setSimpanBank(true);
    try {
      const h = await simpanKeBank(mapel, isi, tipe === "PILIHAN_GANDA");
      toast.success(`${h.ditambah} soal disimpan ke bank soal`, h.dilewati ? `${h.dilewati} soal sudah ada sebelumnya` : mapel);
    } catch (e) {
      toast.error("Gagal menyimpan ke bank soal", e instanceof Error ? e.message : "Coba lagi");
    } finally {
      setSimpanBank(false);
    }
  }

  function removeSoal(idx: number) {
    setSoalList((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!judul.trim() || !mapel.trim() || !deadline) {
      setError("Mata pelajaran, judul, dan deadline wajib diisi.");
      return;
    }
    if (isSoalBased && durasi.trim() && !(Number(durasi) >= 1 && Number(durasi) <= 600 && Number.isInteger(Number(durasi)))) {
      setError("Durasi kuis harus 1 sampai 600 menit, atau kosongkan untuk tanpa batas waktu.");
      return;
    }
    if (isSoalBased && mulaiAt && deadline && mulaiAt >= deadline) {
      setError("Waktu kuis dibuka harus sebelum deadline.");
      return;
    }
    if (isSoalBased && soalList.every((s) => !s.pertanyaan.trim())) {
      setError("Minimal 1 soal dengan pertanyaan wajib diisi.");
      return;
    }
    if (tipe === "PILIHAN_GANDA" && soalList.some((s) => s.pertanyaan.trim() && !s.jawabanBenar)) {
      setError("Setiap soal pilihan ganda wajib punya jawaban benar — klik salah satu huruf di samping pilihan.");
      return;
    }
    if (tipe === "ESSAY" && soalList.some((s) => s.pertanyaan.trim() && !s.jawabanBenar.trim())) {
      setError("Setiap soal essay wajib punya kunci jawaban sebagai acuan penilaian.");
      return;
    }
    if (tipe === "SPREADSHEET" && spreadsheetMode === "PER_SISWA" && selectedKelasIds.length === 0) {
      setError("Pilih minimal 1 kelas dulu untuk memberi starter berbeda per siswa.");
      return;
    }
    setSaving(true);
    setError("");
    setStarterErrors([]);
    try {
      const fd = new FormData();
      fd.append("mapel", mapel);
      fd.append("kelasIds", JSON.stringify(selectedKelasIds));
      fd.append("judul", judul);
      fd.append("deskripsi", deskripsi);
      fd.append("deadline", wibInputToIso(deadline));
      fd.append("tipe", tipe);
      if (tipe === "SPREADSHEET") {
        fd.append("starterSpreadsheet", spreadsheetRef.current?.getSnapshot() ?? starterSpreadsheet ?? "");
        fd.append("starterSpreadsheetSourceUrl", importLinkUrl.trim());
        if (spreadsheetMode === "PER_SISWA") {
          const links = Object.entries(perSiswaLinks).filter(([, u]) => u.trim()).map(([siswaId, url]) => ({ siswaId, url: url.trim() }));
          fd.append("spreadsheetStarterLinks", JSON.stringify(links));
        }
      }
      if (isSoalBased) {
        const payload = soalList
          .filter((s) => s.pertanyaan.trim())
          .map((s) =>
            tipe === "PILIHAN_GANDA"
              ? { pertanyaan: s.pertanyaan, pilihanA: s.pilihanA, pilihanB: s.pilihanB, pilihanC: s.pilihanC, pilihanD: s.pilihanD, jawabanBenar: s.jawabanBenar }
              : { pertanyaan: s.pertanyaan, jawabanBenar: s.jawabanBenar }
          );
        fd.append("soal", JSON.stringify(payload));
        fd.append("durasiMenit", durasi.trim());
        fd.append("acakSoal", acakSoal ? "true" : "false");
        fd.append("mulaiAt", mulaiAt ? wibInputToIso(mulaiAt) : "");
      }
      if (file) fd.append("file", file);

      const url = isEdit ? `/api/tugas/${tugas!.id}` : "/api/tugas";
      const method = isEdit ? "PUT" : "POST";
      const res = await fetch(url, { method, body: fd });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        const msg = Array.isArray(d.message) ? d.message.join(", ") : (d.message ?? "Gagal menyimpan tugas.");
        setError(msg);
        toast.error("Gagal menyimpan", msg);
        return;
      }
      const saved = await res.json();
      toast.success(isEdit ? "Tugas diperbarui!" : "Tugas ditambahkan!", judul);
      const failedLinks: { siswaId: string; message: string }[] = Array.isArray(saved.spreadsheetStarterErrors) ? saved.spreadsheetStarterErrors : [];
      if (failedLinks.length > 0) {
        const names = failedLinks.map((f) => kelasSiswaList.find((s) => s.id === f.siswaId)?.nama ?? f.siswaId).join(", ");
        toast.error("Sebagian link gagal diimpor", `Cek kembali link untuk: ${names}`);
      }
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

  const bagianSpreadsheet = tipe === "SPREADSHEET" ? (
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">
                    Starter Spreadsheet <span className="font-normal text-gray-400">(opsional, tampil sebagai starter untuk siswa)</span>
                  </label>

                  <div className="mb-3 flex gap-1.5">
                    <button type="button" onClick={() => setSpreadsheetMode("SAMA")}
                      className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                        spreadsheetMode === "SAMA" ? "bg-[#A1F919] text-white" : "bg-gray-100 text-gray-500 dark:bg-slate-700 dark:text-slate-400"
                      }`}>
                      Sama untuk Semua
                    </button>
                    <button type="button" onClick={() => setSpreadsheetMode("PER_SISWA")}
                      className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                        spreadsheetMode === "PER_SISWA" ? "bg-[#A1F919] text-white" : "bg-gray-100 text-gray-500 dark:bg-slate-700 dark:text-slate-400"
                      }`}>
                      Beda per Siswa
                    </button>
                  </div>

                  {spreadsheetMode === "SAMA" ? (
                    <>
                      <div className="mb-2 flex flex-col gap-2 sm:flex-row">
                        <input type="url" value={importLinkUrl} onChange={(e) => setImportLinkUrl(e.target.value)}
                          placeholder="Tempel link Google Sheets (harus dibagikan: Siapa saja yang memiliki link)"
                          className={INPUT_CLS + " sm:flex-1"} />
                        <button type="button" onClick={handleImportLink} disabled={importing || !importLinkUrl.trim()}
                          className="flex items-center justify-center gap-1.5 rounded-xl bg-[#A1F919] px-4 py-2.5 text-xs font-bold text-[#000000] shadow-sm disabled:opacity-60">
                          {importing ? <Loader2 size={14} className="animate-spin" /> : <Sheet size={14} />}
                          {importing ? "Mengimpor..." : "Impor dari Link"}
                        </button>
                      </div>
                      {importError && <p className="mb-2 text-[11px] font-semibold text-[#A61B2E]">{importError}</p>}
                      <div className="h-[420px]">
                        <UniverSpreadsheet key={spreadsheetKey} ref={spreadsheetRef} initialSnapshot={starterSpreadsheet} />
                      </div>
                    </>
                  ) : selectedKelasIds.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-gray-200 px-4 py-6 text-center text-xs text-gray-400 dark:border-slate-600">
                      Pilih minimal 1 kelas dulu untuk menampilkan daftar siswanya.
                    </p>
                  ) : (
                    <div className="max-h-[360px] space-y-1.5 overflow-y-auto rounded-xl border border-gray-200 p-2 dark:border-slate-600">
                      {kelasSiswaLoading ? (
                        <p className="py-6 text-center text-xs text-gray-400">Memuat daftar siswa...</p>
                      ) : kelasSiswaList.length === 0 ? (
                        <p className="py-6 text-center text-xs text-gray-400">Tidak ada siswa di kelas yang dipilih.</p>
                      ) : (
                        kelasSiswaList.map((s) => (
                          <div key={s.id} className="flex items-center gap-2">
                            <div className="w-32 shrink-0 truncate text-xs font-semibold text-gray-700 dark:text-slate-300" title={s.nama ?? s.nis}>
                              {s.nama ?? s.nis}
                            </div>
                            <input type="url" value={perSiswaLinks[s.id] ?? ""}
                              onChange={(e) => setPerSiswaLinks((prev) => ({ ...prev, [s.id]: e.target.value }))}
                              placeholder="Link Google Sheets untuk siswa ini (opsional)"
                              className={INPUT_CLS + " flex-1 py-1.5 text-xs"} />
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
  ) : null;

  const bagianSoal = isSoalBased ? (
    <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label className="block text-xs font-bold text-gray-700 dark:text-slate-300">
                      Daftar Soal <span className="text-[#B45309]">*</span>
                      <span className="ml-1.5 font-normal text-gray-500">({soalList.filter((x) => !isKosong(x)).length} terisi / {soalList.length})</span>
                    </label>
                    <button type="button" onClick={addSoal}
                      className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white shadow-sm"
                      style={{ background: "#D7263D" }}>
                      <Plus size={12} /> Tambah 1
                    </button>
                  </div>
                  <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-[#FDECEE] p-2.5">
                    <div className="flex items-center gap-1.5">
                      <input type="number" inputMode="numeric" min={1} max={100} value={bulk}
                        onChange={(e) => setBulk(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addMany(); } }}
                        placeholder="Jumlah"
                        className="h-9 w-20 rounded-xl border-0 bg-white px-3 text-center text-sm font-bold text-slate-800 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D7263D]" />
                      <button type="button" onClick={addMany} disabled={!(parseInt(bulk, 10) > 0)}
                        className="flex h-9 items-center gap-1 rounded-xl bg-[#D7263D] px-3.5 text-[11px] font-bold text-white disabled:opacity-50">
                        <Plus size={12} /> Tambah {parseInt(bulk, 10) > 0 ? parseInt(bulk, 10) : ""} soal
                      </button>
                    </div>
                    <div className="ml-auto flex flex-wrap items-center gap-1.5">
                      <button type="button" onClick={() => (mapel.trim() ? setBukaBank(true) : toast.warning("Pilih mata pelajaran dulu"))}
                        className="flex h-9 items-center gap-1 rounded-xl bg-white px-3 text-[11px] font-bold text-[#D7263D]">
                        <Library size={13} /> Ambil dari Bank Soal
                      </button>
                      <button type="button" onClick={simpanSoalKeBank} disabled={simpanBank}
                        className="flex h-9 items-center gap-1 rounded-xl bg-white px-3 text-[11px] font-bold text-[#D7263D] disabled:opacity-60">
                        {simpanBank ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Simpan ke Bank Soal
                      </button>
                      <button type="button" onClick={() => downloadTemplateSoal(tipe)}
                        className="flex h-9 items-center gap-1 rounded-xl bg-white px-3 text-[11px] font-bold text-[#D7263D]">
                        <FileDown size={13} /> Templat Word
                      </button>
                      <button type="button" onClick={() => wordRef.current?.click()} disabled={wordBusy}
                        className="flex h-9 items-center gap-1 rounded-xl bg-white px-3 text-[11px] font-bold text-[#D7263D] disabled:opacity-60">
                        {wordBusy ? <Loader2 size={13} className="animate-spin" /> : <FileUp size={13} />} Impor dari Word
                      </button>
                      <input ref={wordRef} type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden" onChange={handleWord} />
                    </div>
                  </div>
                  <div className="mb-3 grid grid-cols-1 gap-2 rounded-2xl bg-[#FDECEE] p-2.5 dark:bg-[#2962FF]/15 sm:grid-cols-3">
                    <label className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 dark:bg-slate-800">
                      <Timer size={14} className="shrink-0 text-[#D7263D] dark:text-[#F5A3AE]" />
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Durasi</span>
                      <input type="number" inputMode="numeric" min={1} max={600} value={durasi} onChange={(e) => setDurasi(e.target.value)} placeholder="Bebas"
                        className="w-16 min-w-0 flex-1 bg-transparent text-right text-sm font-bold text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100" />
                      <span className="text-[11px] font-semibold text-slate-400">menit</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-3 py-2 dark:bg-slate-800">
                      <Shuffle size={14} className="shrink-0 text-[#D7263D] dark:text-[#F5A3AE]" />
                      <span className="flex-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">Acak urutan soal</span>
                      <input type="checkbox" checked={acakSoal} onChange={(e) => setAcakSoal(e.target.checked)} className="h-4 w-4 accent-[#D7263D]" />
                    </label>
                    <div className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 dark:bg-slate-800">
                      <span className="shrink-0 text-[11px] font-bold text-slate-600 dark:text-slate-300">Dibuka</span>
                      {mulaiAt ? (
                        <>
                          <TanggalDMY value={mulaiAt.slice(0, 10)} onChange={(v) => v && setMulaiAt(`${v}T${mulaiAt.slice(11, 16) || "07:00"}`)} ariaLabel="Tanggal dibuka"
                            kelas="min-w-0 flex-1 bg-transparent text-[11px] font-bold text-slate-800 dark:text-slate-100" />
                          <TimeInput24 value={mulaiAt.slice(11, 16) || "07:00"} onChange={(v) => setMulaiAt(`${mulaiAt.slice(0, 10)}T${v}`)}
                            className="bg-transparent text-[11px] font-bold text-slate-800 outline-none dark:text-slate-100" />
                          <button type="button" onClick={() => setMulaiAt("")} aria-label="Hapus waktu dibuka" className="text-slate-400 hover:text-[#C2410C]"><X size={13} /></button>
                        </>
                      ) : (
                        <button type="button" onClick={() => setMulaiAt(toLocalInputValue(new Date().toISOString()))}
                          className="flex-1 text-right text-[11px] font-bold text-[#D7263D] dark:text-[#F5A3AE]">Sekarang · atur jadwal</button>
                      )}
                    </div>
                  </div>
                  <div className="space-y-3">
                    {soalList.map((s, idx) => (
                      <div key={idx} className="rounded-xl border border-gray-200 bg-gray-50/60 p-3.5 dark:border-slate-600 dark:bg-slate-700">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-[11px] font-bold text-gray-500 dark:text-slate-400">Soal {idx + 1}</span>
                          {soalList.length > 1 && (
                            <button type="button" onClick={() => removeSoal(idx)}
                              className="flex h-6 w-6 items-center justify-center rounded-lg text-[#5D900F] dark:text-[#F5A3AE] hover:bg-[#F6FEE8] dark:hover:bg-slate-600">
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                        <textarea rows={2} value={s.pertanyaan} onChange={(e) => updateSoal(idx, { pertanyaan: e.target.value })}
                          placeholder="Tulis pertanyaan..." className={INPUT_CLS + " resize-none mb-2"} />
                        {tipe === "PILIHAN_GANDA" && (
                          <div>
                            <label className="mb-1.5 block text-[11px] font-bold text-gray-500 dark:text-slate-400">
                              Pilihan Jawaban <span className="text-[#5D900F] dark:text-[#F5A3AE]">*</span>{" "}
                              <span className="font-normal text-gray-400">(klik lingkaran di samping pilihan untuk menandai jawaban yang benar)</span>
                            </label>
                            <div className="space-y-1.5">
                              {(["A", "B", "C", "D"] as const).map((huruf) => {
                                const isKey = s.jawabanBenar === huruf;
                                return (
                                  <div key={huruf} className="flex items-center gap-2">
                                    <button type="button" onClick={() => updateSoal(idx, { jawabanBenar: huruf })}
                                      title="Tandai sebagai jawaban benar"
                                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 text-xs font-bold transition-all ${
                                        isKey ? "border-[#D97706] bg-[#D7263D] text-white" : "border-gray-300 bg-white text-gray-400 hover:border-[#D97706] dark:bg-slate-700 dark:border-slate-600"
                                      }`}>
                                      {isKey ? <CheckCircle2 size={15} /> : huruf}
                                    </button>
                                    <input value={s[`pilihan${huruf}` as keyof SoalDraft]}
                                      onChange={(e) => updateSoal(idx, { [`pilihan${huruf}`]: e.target.value } as Partial<SoalDraft>)}
                                      placeholder={`Pilihan ${huruf}`}
                                      className={`w-full rounded-lg border bg-white px-3 py-1.5 text-xs text-gray-800 outline-none focus:border-[#D7263D] dark:bg-slate-800 dark:text-slate-100 ${
                                        isKey ? "border-[#D97706] dark:border-[#48700B]" : "border-gray-200 dark:border-slate-600"
                                      }`} />
                                    {isKey && <span className="shrink-0 text-[10px] font-bold text-[#5D900F] dark:text-[#F5A3AE]">Jawaban Benar</span>}
                                  </div>
                                );
                              })}
                            </div>
                            {s.pertanyaan.trim() && !s.jawabanBenar ? (
                              <p className="mt-1.5 pl-9 text-[10px] font-bold text-[#5D900F] dark:text-[#F5A3AE]">⚠ Belum ada jawaban benar yang ditandai untuk soal ini</p>
                            ) : (
                              <p className="mt-1.5 pl-9 text-[10px] text-gray-400">Klik lingkaran huruf untuk menandai jawaban benar</p>
                            )}
                          </div>
                        )}
                        {tipe === "ESSAY" && (
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-gray-500 dark:text-slate-400">
                              Kunci Jawaban <span className="text-[#5D900F] dark:text-[#F5A3AE]">*</span>{" "}
                              <span className="font-normal text-gray-400">(acuan untuk kamu cocokkan saat menilai, tidak dikirim ke siswa)</span>
                            </label>
                            <textarea rows={2} value={s.jawabanBenar} onChange={(e) => updateSoal(idx, { jawabanBenar: e.target.value })}
                              placeholder="Tulis jawaban ideal / poin kunci yang harus ada..."
                              className={`w-full resize-none rounded-lg border bg-[#F6FEE8]/50 px-3 py-1.5 text-xs text-gray-800 outline-none focus:border-[#D97706] dark:bg-slate-700 dark:text-slate-100 ${
                                s.pertanyaan.trim() && !s.jawabanBenar.trim() ? "border-[#D97706] dark:border-[#48700B]" : "border-[#F6FEE8] dark:border-[#48700B]"
                              }`} />
                            {s.pertanyaan.trim() && !s.jawabanBenar.trim() && (
                              <p className="mt-1.5 text-[10px] font-bold text-[#5D900F] dark:text-[#F5A3AE]">⚠ Belum ada kunci jawaban untuk soal ini</p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <PilihBankSoal open={bukaBank} mapel={mapel} pilihanGanda={tipe === "PILIHAN_GANDA"} onClose={() => setBukaBank(false)} onPilih={ambilDariBank} />
                </div>
  ) : null;

  const pilihanMapel = mapelOptions ? (mapel && !mapelOptions.includes(mapel) ? [mapel, ...mapelOptions] : mapelOptions) : null;
  const namaLampiran = file?.name ?? tugas?.fileName ?? "";
  const kelasTerpilih = kelasOptions.filter((k) => selectedKelasIds.includes(k.id));
  const opsiTipe = TIPE_OPTIONS.find((o) => o.value === tipe) ?? TIPE_OPTIONS[0];
  const soalTerisi = soalList.filter((x) => x.pertanyaan.trim()).length;
  const tglDeadline = deadline ? tglDMY(`${deadline}:00+07:00`, { jam: true }) : "-";

  const desktop = (
    <FormModalDesktop
      judul={isEdit ? "Edit Tugas" : "Tambah Tugas"}
      ikon={ClipboardList}
      onClose={onClose}
      onSimpan={handleSubmit}
      saving={saving}
      labelSimpan={isEdit ? "Simpan Perubahan" : "Tambah Tugas"}
      error={error}
      lebar={tipe === "SPREADSHEET" || isSoalBased ? "max-w-6xl" : "max-w-5xl"}
      kiri={<>
        <BagianForm nomor={1} judul="Informasi Tugas">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <LabelDesktop wajib ikon={Type}>Judul Tugas</LabelDesktop>
              <input type="text" value={judul} onChange={(e) => setJudul(e.target.value)} placeholder="Contoh: Jurnal Umum Perusahaan Dagang" className={INPUT_DESKTOP} />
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
          <div className="mt-3">
            <LabelDesktop wajib ikon={CalendarClock}>Deadline</LabelDesktop>
            <div className="flex items-center gap-2">
              <DateInputID value={deadline.slice(0, 10)} onChange={(v) => setDeadline(`${v}T${deadline.slice(11, 16) || "23:59"}`)} className={INPUT_DESKTOP + " flex-1"} />
              <div className="w-40 shrink-0">
                <TimeInput24 value={deadline.slice(11, 16) || "23:59"} onChange={(v) => setDeadline(`${deadline.slice(0, 10) || toLocalInputValue().slice(0, 10)}T${v}`)} className={INPUT_DESKTOP} />
              </div>
            </div>
          </div>
          <label className="mt-3 block">
            <LabelDesktop ikon={AlignLeft}>Instruksi</LabelDesktop>
            <textarea rows={3} value={deskripsi} onChange={(e) => setDeskripsi(e.target.value)} placeholder="Jelaskan instruksi pengerjaan tugas ini…" className={INPUT_DESKTOP + " resize-none"} />
          </label>
        </BagianForm>

        <BagianForm nomor={2} judul="Jenis Pengerjaan">
          <div className="grid grid-cols-4 gap-2.5">
            {TIPE_OPTIONS.map((opt) => {
              const aktif = tipe === opt.value;
              return (
                <button key={opt.value} type="button" onClick={() => setTipe(opt.value)}
                  className={`flex flex-col items-start gap-2 rounded-2xl p-3 text-left transition-all ${aktif ? "bg-[#2962FF]/10 ring-2 ring-[#2962FF] dark:bg-[#2962FF]/20" : "bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/60 dark:hover:bg-slate-900"}`}>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl text-white" style={{ background: aktif ? "linear-gradient(135deg, #D7263D, #2962FF)" : "#94A3B8" }}>
                    <opt.icon size={16} />
                  </span>
                  <span className="text-[13px] font-extrabold text-slate-900 dark:text-white">{opt.label}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[11px] font-medium text-slate-600 dark:bg-slate-900/60 dark:text-slate-300">{opsiTipe.desc}</p>
          {bagianSpreadsheet && <div className="mt-4">{bagianSpreadsheet}</div>}
          {bagianSoal && <div className="mt-4">{bagianSoal}</div>}
        </BagianForm>

        <BagianForm nomor={3} judul="Kelas Target"
          aksi={<span className="rounded-full bg-[#2962FF]/10 px-2.5 py-1 text-[11px] font-bold text-[#2962FF] dark:bg-[#2962FF]/25 dark:text-[#F5A3AE]">{selectedKelasIds.length === 0 ? "Semua kelas" : `${selectedKelasIds.length} kelas`}</span>}>
          <div className="flex flex-wrap gap-2">
            {kelasOptions.length === 0 && <p className="text-sm text-slate-400">Memuat daftar kelas…</p>}
            {kelasOptions.map((k) => {
              const aktif = selectedKelasIds.includes(k.id);
              return (
                <button key={k.id} type="button" onClick={() => toggleKelas(k.id)}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${aktif ? "bg-[#D7263D] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600"}`}>
                  {aktif && <CheckCircle2 size={12} />}{k.nama}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">Tidak memilih kelas berarti tugas diberikan ke semua kelas.</p>
        </BagianForm>

        <BagianForm nomor={4} judul="Lampiran Soal">
          <label className="group flex cursor-pointer items-center gap-4 rounded-2xl bg-slate-50 p-4 ring-2 ring-dashed ring-slate-200 transition-all hover:bg-[#2962FF]/5 hover:ring-[#2962FF]/50 dark:bg-slate-900/60 dark:ring-slate-700">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white transition-transform group-hover:scale-105" style={{ background: "linear-gradient(135deg, #D7263D, #2962FF)" }}>
              <Upload size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-extrabold text-slate-900 dark:text-white">{namaLampiran || "Lampirkan berkas (opsional)"}</span>
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">{file ? "Berkas baru siap diunggah" : tugas?.fileName ? "Berkas saat ini, klik untuk mengganti" : "PDF, PPT, atau ZIP, maksimal 20MB"}</span>
            </span>
            <span className="shrink-0 rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#D7263D] shadow-sm dark:bg-slate-800 dark:text-[#F5A3AE]">{namaLampiran ? "Ganti" : "Telusuri"}</span>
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
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/12 text-[#2962FF] dark:bg-[#2962FF]/25 dark:text-[#F5A3AE]"><opsiTipe.icon size={17} /></span>
              <div className="min-w-0 flex-1">
                <p className={`line-clamp-2 text-sm font-extrabold ${judul.trim() ? "text-slate-900 dark:text-white" : "text-slate-400"}`}>{judul.trim() || "Judul tugas"}</p>
                <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">{mapel || "Mata pelajaran"} · {opsiTipe.label}</p>
              </div>
            </div>
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#22A06B]/10 px-2.5 py-1 text-[11px] font-bold text-[#15803D] dark:text-[#86EFAC]"><CalendarClock size={11} /> {tglDeadline}</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {kelasTerpilih.length === 0
                ? <span className="rounded-md bg-[#3B82F6]/10 px-2 py-0.5 text-[10.5px] font-bold text-[#2563EB] dark:text-[#93C5FD]">Semua kelas</span>
                : kelasTerpilih.slice(0, 4).map((k) => <span key={k.id} className="rounded-md bg-[#3B82F6]/10 px-2 py-0.5 text-[10.5px] font-bold text-[#2563EB] dark:text-[#93C5FD]">{k.nama}</span>)}
              {kelasTerpilih.length > 4 && <span className="rounded-md bg-slate-200 px-1.5 py-0.5 text-[10.5px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-300">+{kelasTerpilih.length - 4}</span>}
            </div>
            {isSoalBased && <p className="mt-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">{soalTerisi} soal terisi</p>}
          </div>
        </div>
        <DaftarCek items={[
          { label: "Judul tugas", ok: !!judul.trim() },
          { label: "Mata pelajaran", ok: !!mapel.trim() },
          { label: "Deadline", ok: !!deadline },
          ...(isSoalBased ? [{ label: "Minimal 1 soal", ok: soalTerisi > 0 }] : []),
          { label: "Instruksi", ok: !!deskripsi.trim(), opsional: true },
          { label: "Lampiran", ok: !!namaLampiran, opsional: true },
        ]} />
      </>}
    />
  );

  return (
    <AnimatePresence>
      {open && !h.app && desktop}
      {open && h.app && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.93, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.93, y: 16 }}
            transition={{ type: "spring", damping: 22, stiffness: 320 }}
            className={`relative flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-800 sm:rounded-3xl ${tipe === "SPREADSHEET" ? "max-w-5xl" : isSoalBased ? "max-w-3xl" : "max-w-lg"}`}
          >
            <div className="relative flex shrink-0 items-center gap-3 overflow-hidden px-6 py-5" style={{ background: h.bg }}>
              <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${h.iconBox}`}>
                <ClipboardList size={18} />
              </div>
              <div>
                <p className={`text-[10px] font-bold uppercase tracking-widest ${h.sub}`}>Tugas</p>
                <h2 className={`text-base font-extrabold ${h.title}`}>{isEdit ? "Edit Tugas" : "Tambah Tugas"}</h2>
              </div>
              <button onClick={onClose}
                className={`absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${h.close}`}>
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-6">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Mata Pelajaran <span className="text-[#A61B2E]">*</span>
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

              <div>
                <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Kelas Target
                  <span className="ml-1.5 font-normal text-gray-400">
                    {selectedKelasIds.length === 0 ? "(Semua Kelas)" : `(${selectedKelasIds.length} kelas dipilih)`}
                  </span>
                </label>
                <div className="flex flex-wrap gap-2 rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-slate-600 dark:bg-slate-700/40">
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
                            ? "border-primary bg-primary text-white"
                            : "border-gray-200 bg-white text-gray-600 hover:border-primary/40 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300")
                        }
                      >
                        {active && <Check size={12} />}
                        {k.nama}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">
                    Judul Tugas <span className="text-[#5D900F] dark:text-[#F5A3AE]">*</span>
                  </label>
                  <input type="text" value={judul} onChange={(e) => setJudul(e.target.value)}
                    placeholder="Contoh: Jurnal Umum Perusahaan Dagang" className={INPUT_CLS} />
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-700 dark:text-slate-300">
                    <CalendarClock size={12} /> Deadline <span className="text-[#5D900F] dark:text-[#F5A3AE]">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <DateInputID value={deadline.slice(0, 10)} onChange={(v) => setDeadline(`${v}T${deadline.slice(11, 16) || "23:59"}`)} className={INPUT_CLS + " flex-1"} />
                    <div className="w-40 shrink-0">
                      <TimeInput24 value={deadline.slice(11, 16) || "23:59"}
                        onChange={(v) => setDeadline(`${deadline.slice(0, 10) || toLocalInputValue().slice(0, 10)}T${v}`)} className={INPUT_CLS} />
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">Jenis Pengerjaan</label>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {TIPE_OPTIONS.map((opt) => (
                    <button key={opt.value} type="button" onClick={() => setTipe(opt.value)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-2.5 text-xs font-bold transition-all ${
                        tipe === opt.value ? `shadow-sm ${opt.onLight ? "text-black" : "text-white"}` : "bg-gray-100 text-gray-500 hover:bg-gray-200 dark:bg-slate-700 dark:text-slate-400"
                      }`}
                      style={tipe === opt.value ? { background: opt.gradient } : {}}>
                      <opt.icon size={14} /> {opt.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] text-gray-400 dark:text-slate-500">
                  {TIPE_OPTIONS.find((o) => o.value === tipe)?.desc}
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">Instruksi / Deskripsi</label>
                <textarea rows={3} value={deskripsi} onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Jelaskan instruksi pengerjaan tugas ini…" className={INPUT_CLS + " resize-none"} />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  File Soal / Lampiran <span className="font-normal text-gray-400">(opsional)</span>
                </label>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 px-4 py-3 transition-colors hover:border-[#D7263D]/40 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700">
                  <Upload size={16} className="shrink-0 text-[#D7263D]" />
                  <div className="min-w-0 flex-1">
                    {file ? (
                      <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-gray-800 dark:text-slate-200">
                        <FileIcon size={13} className="shrink-0" /> {file.name}
                      </p>
                    ) : tugas?.fileName ? (
                      <p className="truncate text-sm font-semibold text-gray-800 dark:text-slate-200">{tugas.fileName} <span className="font-normal text-gray-400">(saat ini, pilih untuk ganti)</span></p>
                    ) : (
                      <p className="text-sm font-semibold text-gray-500 dark:text-slate-400">Klik untuk unggah PDF/PPT/DOC/ZIP/RAR (maks. 100MB)</p>
                    )}
                  </div>
                  <input ref={fileInputRef} type="file" accept=".pdf,.ppt,.pptx,.doc,.docx,.zip,.rar,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/zip,application/x-zip-compressed,application/vnd.rar,application/x-rar-compressed"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="hidden" />
                </label>
              </div>

              {bagianSpreadsheet}

              {bagianSoal}

              {error && (
                <p className="rounded-xl bg-[#F6FEE8] px-4 py-2.5 text-sm text-[#5D900F] dark:bg-slate-700 dark:text-[#F5A3AE]">{error}</p>
              )}
            </form>

            <div className="flex shrink-0 justify-end gap-3 border-t border-gray-100 p-6 pt-4 dark:border-slate-700">
              <button type="button" onClick={onClose}
                className="rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600">
                Batal
              </button>
              <button type="button" onClick={handleSubmit} disabled={saving}
                className="flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-60">
                {saving && <Loader2 size={14} className="animate-spin" />}
                {saving ? "Menyimpan…" : isEdit ? "Simpan Perubahan" : "Tambah Tugas"}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
