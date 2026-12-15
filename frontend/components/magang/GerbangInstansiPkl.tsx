"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Building2, Info, Loader2, MapPin, Save } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { LoadingState } from "@/components/shared/LoadingState";
import { ALAMAT_KOSONG, AlamatFields, PklInput, PKL_CAP, pesanError } from "./pkl-form-ui";
import { GRADIEN_PKL } from "./SeksiPkl";
import type { Alamat } from "./types";

const WA_INSTANSI = /^(?=(?:\D*\d){8})[0-9+\s-]{8,20}$/;

type Tempat = {
  id: string;
  namaTempat: string;
  alamat?: string | null;
  namaPimpinan?: string | null;
  noWaUsaha?: string | null;
} & Partial<Record<keyof Alamat, string | null>>;

type Penempatan = { id: string; status: string; tempatMagang: Tempat };

const isi = (v?: string | null) => (v ?? "").trim();

function tempatLengkap(t: Tempat) {
  return !!isi(t.namaPimpinan) && WA_INSTANSI.test(isi(t.noWaUsaha))
    && !!isi(t.dukuh) && !!isi(t.rt) && !!isi(t.rw) && !!isi(t.desa) && !!isi(t.kecamatan) && !!isi(t.kabupaten);
}

export function GerbangInstansiPkl({ children }: { children: ReactNode }) {
  const [kurang, setKurang] = useState<Tempat[] | null>(null);

  const muat = useCallback(() => {
    fetch("/api/magang/penempatan/saya", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d: unknown) => {
        const list = Array.isArray(d) ? (d as Penempatan[]) : [];
        const peta = new Map<string, Tempat>();
        list.filter((p) => p.status === "AKTIF" && p.tempatMagang && !tempatLengkap(p.tempatMagang))
          .forEach((p) => peta.set(p.tempatMagang.id, p.tempatMagang));
        setKurang([...peta.values()]);
      })
      .catch(() => setKurang([]));
  }, []);
  useEffect(() => { muat(); }, [muat]);

  if (kurang === null) return <LoadingState className="min-h-[60dvh]" />;
  if (kurang.length === 0) return <>{children}</>;
  return <FormLengkapiInstansi key={kurang[0].id} tempat={kurang[0]} sisa={kurang.length} onTersimpan={muat} />;
}

function FormLengkapiInstansi({ tempat, sisa, onTersimpan }: { tempat: Tempat; sisa: number; onTersimpan: () => void }) {
  const toast = useToast();
  const [namaPimpinan, setNamaPimpinan] = useState(isi(tempat.namaPimpinan));
  const [alamat, setAlamat] = useState<Alamat>(() => ({
    ...ALAMAT_KOSONG,
    dukuh: isi(tempat.dukuh), rt: isi(tempat.rt), rw: isi(tempat.rw),
    desa: isi(tempat.desa), kecamatan: isi(tempat.kecamatan), kabupaten: isi(tempat.kabupaten),
  }));
  const [noWa, setNoWa] = useState(isi(tempat.noWaUsaha));
  const [saving, setSaving] = useState(false);

  const belum = [
    !namaPimpinan.trim() && "kepala instansi",
    !alamat.dukuh.trim() && "dukuh",
    !alamat.rt.trim() && "RT",
    !alamat.rw.trim() && "RW",
    !alamat.desa.trim() && "desa",
    !alamat.kecamatan.trim() && "kecamatan",
    !alamat.kabupaten.trim() && "kabupaten",
    !WA_INSTANSI.test(noWa.trim()) && "nomor WA minimal 8 angka",
  ].filter((x): x is string => !!x);

  async function simpan() {
    if (belum.length > 0) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/magang/penempatan/saya/instansi/${encodeURIComponent(tempat.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          namaPimpinan: namaPimpinan.trim(), noWaUsaha: noWa.trim(),
          dukuh: alamat.dukuh.trim(), rt: alamat.rt.trim(), rw: alamat.rw.trim(),
          desa: alamat.desa.trim(), kecamatan: alamat.kecamatan.trim(), kabupaten: alamat.kabupaten.trim(),
        }),
      });
      if (res.ok) {
        toast.success("Data instansi tersimpan", "Menu PKL sudah bisa dibuka.");
        onTersimpan();
      } else {
        toast.error(pesanError(await res.json().catch(() => null), "Gagal menyimpan data instansi"), "");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <div className="relative flex items-start gap-4 overflow-hidden rounded-3xl p-5 shadow-[0_18px_40px_-22px_rgba(166,27,46,0.9)]" style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
        <span className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}><Building2 size={20} /></span>
        <div className="relative min-w-0 flex-1">
          <p className="text-sm font-extrabold" style={{ color: "#FFFFFF" }}>Lengkapi data instansi PKL</p>
          <p className="mt-0.5 text-xs leading-relaxed" style={{ color: "rgba(255,255,255,0.85)" }}>
            Sebelum membuka menu PKL, isi nama kepala instansi, alamat, dan nomor WA instansi tempatmu PKL. Data ini dipakai sekolah untuk menghubungi instansi.
          </p>
        </div>
      </div>

      <div className="rounded-3xl bg-white p-5 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B]">
        <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-700/60">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Building2 size={16} /></span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">{tempat.namaTempat}</p>
            {sisa > 1 && <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{sisa} instansi perlu dilengkapi</p>}
          </div>
        </div>

        <div className="space-y-3">
          {isi(tempat.alamat) && (
            <p className="flex items-start gap-2 rounded-2xl bg-[#2962FF]/[0.06] px-3.5 py-2.5 text-xs font-semibold text-[#1745B0] dark:bg-[#2962FF]/15 dark:text-[#BFDBFE]">
              <MapPin size={14} className="mt-0.5 shrink-0" />
              <span>Alamat dari data sekolah: {isi(tempat.alamat)}</span>
            </p>
          )}
          <PklInput label="Nama kepala instansi" wajib value={namaPimpinan} onChange={(e) => setNamaPimpinan(e.target.value)} />
          <div>
            <p className={PKL_CAP}>Alamat instansi</p>
            <AlamatFields value={alamat} onChange={setAlamat} />
          </div>
          <PklInput label="Nomor WA instansi aktif" wajib inputMode="tel" placeholder="08xxxxxxxxxx" value={noWa}
            onChange={(e) => setNoWa(e.target.value.replace(/[^0-9+\s-]/g, ""))} />

          <p className="flex items-start gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Info size={13} className="mt-0.5 shrink-0" />
            Data ini berlaku untuk semua siswa di instansi yang sama. Tanyakan ke pembimbing di instansi bila belum tahu.
          </p>

          {belum.length > 0 && (
            <p className="rounded-2xl bg-[#FFF4E0] px-3.5 py-2.5 text-xs font-semibold text-[#C2410C] dark:bg-slate-700 dark:text-[#FDBA74]">
              Belum lengkap: {belum.join(", ")}
            </p>
          )}

          <button type="button" onClick={simpan} disabled={saving || belum.length > 0}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D7263D] text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Simpan dan buka menu PKL
          </button>
        </div>
      </div>
    </div>
  );
}
