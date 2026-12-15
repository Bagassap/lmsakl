"use client";

import { useRef, useState } from "react";
import { Building2, FileText, Loader2, Send, Upload, X } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { ALAMAT_KOSONG, AlamatFields, PklInput, PKL_CAP, pesanError } from "./pkl-form-ui";
import type { Alamat, Instansi } from "./types";

const MAKS_SURAT = 10 * 1024 * 1024;
const ACCEPT = ".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp";
const WA_INSTANSI = /^(?=(?:\D*\d){8})[0-9+\s-]{8,20}$/;

export function FormInstansiPkl({ awal, onTerkirim }: {
  awal: Instansi | null;
  onTerkirim: () => void;
}) {
  const toast = useToast();
  const [namaTempat, setNamaTempat] = useState(awal?.namaTempat ?? "");
  const [namaPimpinan, setNamaPimpinan] = useState(awal?.namaPimpinan ?? "");
  const [alamat, setAlamat] = useState<Alamat>(() => awal
    ? { dukuh: awal.dukuh ?? "", rt: awal.rt ?? "", rw: awal.rw ?? "", desa: awal.desa ?? "", kecamatan: awal.kecamatan ?? "", kabupaten: awal.kabupaten ?? "" }
    : ALAMAT_KOSONG);
  const [noWa, setNoWa] = useState(awal?.noWaUsaha ?? "");
  const [surat, setSurat] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);

  const kurang = [
    !namaTempat.trim() && "nama instansi",
    !namaPimpinan.trim() && "kepala instansi",
    !alamat.dukuh.trim() && "dukuh",
    !alamat.rt.trim() && "RT",
    !alamat.rw.trim() && "RW",
    !alamat.desa.trim() && "desa",
    !alamat.kecamatan.trim() && "kecamatan",
    !alamat.kabupaten.trim() && "kabupaten",
    !WA_INSTANSI.test(noWa.trim()) && "nomor WA minimal 8 angka",
    !surat && "foto surat",
  ].filter((x): x is string => !!x);

  function pilihBerkas(f?: File | null) {
    if (fileRef.current) fileRef.current.value = "";
    if (!f) return;
    if (f.size === 0) { toast.error("Berkas kosong", "Pilih ulang foto surat instansi."); return; }
    if (f.size > MAKS_SURAT) { toast.error("Berkas terlalu besar", "Ukuran maksimal 10 MB."); return; }
    setSurat(f);
  }

  async function kirim() {
    if (kurang.length > 0 || !surat) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("tempatBaru", JSON.stringify({
        namaTempat: namaTempat.trim(), namaPimpinan: namaPimpinan.trim(),
        dukuh: alamat.dukuh.trim(), rt: alamat.rt.trim(), rw: alamat.rw.trim(),
        desa: alamat.desa.trim(), kecamatan: alamat.kecamatan.trim(), kabupaten: alamat.kabupaten.trim(),
        noWaUsaha: noWa.trim(),
      }));
      fd.append("surat", surat);
      const res = await fetch("/api/magang/penempatan/ajukan", { method: "POST", body: fd });
      if (res.ok) {
        toast.success("Penempatan terkirim", "Menunggu verifikasi admin dan penetapan guru pembimbing.");
        onTerkirim();
      } else {
        toast.error(pesanError(await res.json().catch(() => null), "Gagal mengirim penempatan"), "");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-3xl bg-white p-5 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B]">
      <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-700/60">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Building2 size={16} /></span>
        <p className="min-w-0 flex-1 truncate text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">Formulir Penempatan PKL</p>
      </div>

      <div className="space-y-3">
        <PklInput label="Nama instansi" wajib placeholder="Nama perusahaan / instansi" value={namaTempat} onChange={(e) => setNamaTempat(e.target.value)} />
        <PklInput label="Nama kepala instansi" wajib value={namaPimpinan} onChange={(e) => setNamaPimpinan(e.target.value)} />
        <div>
          <p className={PKL_CAP}>Alamat instansi</p>
          <AlamatFields value={alamat} onChange={setAlamat} />
        </div>
        <PklInput label="Nomor WA instansi aktif" wajib inputMode="tel" placeholder="08xxxxxxxxxx" value={noWa}
          onChange={(e) => setNoWa(e.target.value.replace(/[^0-9+\s-]/g, ""))} />

        <div>
          <label className={PKL_CAP}>Upload bukti surat instansi <span className="text-[#A61B2E]">*</span></label>
          <input ref={fileRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => pilihBerkas(e.target.files?.[0])} />
          <button type="button" onClick={() => fileRef.current?.click()}
            className="flex min-h-11 w-full items-center gap-3 rounded-2xl bg-[#2962FF]/[0.07] px-4 py-2.5 text-left hover:bg-[#2962FF]/[0.12] dark:bg-[#2962FF]/15">
            {surat ? <FileText size={16} className="shrink-0 text-[#22A06B]" /> : <Upload size={16} className="shrink-0 text-[#A61B2E] dark:text-[#F5A3AE]" />}
            <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${surat ? "text-slate-900 dark:text-slate-100" : "text-slate-500 dark:text-slate-400"}`}>
              {surat ? surat.name : "Pilih berkas surat (PDF, Word, atau foto)"}
            </span>
            {surat && (
              <span role="button" aria-label="Hapus berkas" onClick={(e) => { e.stopPropagation(); setSurat(null); if (fileRef.current) fileRef.current.value = ""; }}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white text-[#B45309] dark:bg-slate-800"><X size={13} /></span>
            )}
          </button>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">Surat balasan/keterangan dari instansi. Maksimal 10 MB.</p>
        </div>

        {kurang.length > 0 && (
          <p className="rounded-2xl bg-[#FFF4E0] px-3.5 py-2.5 text-xs font-semibold text-[#C2410C] dark:bg-slate-700 dark:text-[#FDBA74]">
            Belum lengkap: {kurang.join(", ")}
          </p>
        )}

        <button type="button" onClick={kirim} disabled={saving || kurang.length > 0}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D7263D] text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Kirim penempatan
        </button>
      </div>
    </div>
  );
}
