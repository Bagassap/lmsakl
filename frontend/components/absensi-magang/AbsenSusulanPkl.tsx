"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, Camera, CheckCircle2, History, ImageIcon, Loader2, RefreshCw, X } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { Portal } from "@/components/shared/Portal";
import { SignaturePad } from "@/components/absensi-harian/SignaturePad";
import { compressImage, readAsDataUrl, describePhotoError } from "@/lib/compressImage";
import { tglDMY } from "@/lib/tanggal";

const WARNA = "#D7263D";
const PESAN_TIDAK_AMAN = "Akses GPS memerlukan koneksi aman. Silakan buka melalui https://pplg.smklimpung.id, jangan menggunakan alamat IP langsung.";

type Izin = { id: string; tanggal: string };
type Tipe = "HADIR" | "IZIN" | "SAKIT";

const PILIHAN: { k: Tipe; label: string }[] = [
  { k: "HADIR", label: "Hadir" },
  { k: "IZIN", label: "Izin" },
  { k: "SAKIT", label: "Sakit" },
];

export function AbsenSusulanPkl({ onSelesai }: { onSelesai?: () => void }) {
  const [daftar, setDaftar] = useState<Izin[]>([]);
  const [aktif, setAktif] = useState<Izin | null>(null);

  const muat = useCallback(async () => {
    try {
      const res = await fetch("/api/magang/absensi/saya/susulan", { cache: "no-store" });
      const d = await res.json().catch(() => null);
      setDaftar(res.ok && Array.isArray(d) ? d : []);
    } catch {
      setDaftar([]);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(muat, 0);
    return () => clearTimeout(t);
  }, [muat]);

  if (!daftar.length) return null;

  return (
    <>
      <div className="space-y-2">
        {daftar.map((i) => (
          <div key={i.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#D7263D]/15 bg-[#D7263D]/[0.06] p-4 dark:border-[#2962FF]/30 dark:bg-[#2962FF]/15">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: WARNA }}><History size={18} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">Absen susulan tersedia</p>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-300">Untuk {tglDMY(i.tanggal, { hari: "long" })}. Isi sekali, langsung masuk rekap absensi PKL.</p>
            </div>
            <button type="button" data-keep-style onClick={() => setAktif(i)}
              className="h-10 shrink-0 rounded-xl px-4 text-xs font-bold" style={{ background: WARNA, color: "#FFFFFF" }}>
              Isi Absen Susulan
            </button>
          </div>
        ))}
      </div>
      {aktif && (
        <FormSusulan izin={aktif} onTutup={() => setAktif(null)}
          onBerhasil={() => { setAktif(null); muat(); onSelesai?.(); }} />
      )}
    </>
  );
}

function FormSusulan({ izin, onTutup, onBerhasil }: { izin: Izin; onTutup: () => void; onBerhasil: () => void }) {
  const toast = useToast();
  const kameraRef = useRef<HTMLInputElement>(null);
  const galeriRef = useRef<HTMLInputElement>(null);
  const [tipe, setTipe] = useState<Tipe>("HADIR");
  const [lokasi, setLokasi] = useState<string | null>(null);
  const [lokasiMuat, setLokasiMuat] = useState(false);
  const [lokasiGalat, setLokasiGalat] = useState<string | null>(null);
  const [foto, setFoto] = useState<File | null>(null);
  const [pratinjau, setPratinjau] = useState<string | null>(null);
  const [olahFoto, setOlahFoto] = useState(false);
  const [ttd, setTtd] = useState<string | null>(null);
  const [catatan, setCatatan] = useState("");
  const [kirim, setKirim] = useState(false);

  const ambilLokasi = useCallback(() => {
    setLokasi(null);
    if (typeof window !== "undefined" && !window.isSecureContext) { setLokasiGalat(PESAN_TIDAK_AMAN); return; }
    if (!navigator.geolocation) { setLokasiGalat("Perangkat/browser ini tidak mendukung deteksi lokasi GPS."); return; }
    setLokasiGalat(null);
    setLokasiMuat(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setLokasi(`${pos.coords.latitude}, ${pos.coords.longitude}`); setLokasiMuat(false); },
      (err) => {
        setLokasiMuat(false);
        setLokasiGalat(err.code === err.PERMISSION_DENIED
          ? "Izin lokasi ditolak. Aktifkan izin GPS untuk situs ini di pengaturan browser, lalu coba lagi."
          : err.code === err.TIMEOUT ? "Deteksi lokasi timeout. Pastikan GPS aktif lalu coba lagi." : "Lokasi tidak dapat dideteksi. Coba lagi.");
      },
      { timeout: 8000 },
    );
  }, []);

  useEffect(() => {
    const t = setTimeout(ambilLokasi, 0);
    return () => clearTimeout(t);
  }, [ambilLokasi]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  async function pilihFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setOlahFoto(true);
    try {
      const kecil = await compressImage(file);
      setFoto(kecil);
      setPratinjau(await readAsDataUrl(kecil));
    } catch {
      const { title, detail } = describePhotoError();
      toast.error(title, detail);
      setFoto(null);
      setPratinjau(null);
    } finally {
      setOlahFoto(false);
    }
  }

  async function simpan() {
    if (!lokasi) { toast.error("Lokasi (GPS) wajib diisi", ""); return; }
    if (!foto) { toast.error("Foto wajib diisi", ""); return; }
    if (!ttd) { toast.error("Tanda tangan wajib diisi", ""); return; }
    if (!catatan.trim()) { toast.error("Keterangan wajib diisi", ""); return; }
    setKirim(true);
    try {
      const fd = new FormData();
      fd.set("susulanId", izin.id);
      fd.set("tipe", tipe);
      fd.set("lokasi", lokasi);
      fd.set("ttd", ttd);
      fd.set("catatan", catatan.trim());
      fd.set("foto", foto);
      const res = await fetch("/api/magang/absensi/saya/susulan", { method: "POST", body: fd });
      const d = await res.json().catch(() => null);
      if (!res.ok) { toast.error(Array.isArray(d?.message) ? d.message[0] : d?.message ?? "Gagal mengirim absen susulan", ""); return; }
      toast.success("Absen susulan tercatat", `Masuk ke rekap absensi PKL ${tglDMY(izin.tanggal)}.`);
      onBerhasil();
    } catch {
      toast.error("Koneksi terputus, coba lagi", "");
    } finally {
      setKirim(false);
    }
  }

  const label = tipe === "HADIR" ? "Foto kegiatan" : "Foto surat izin/sakit";

  return (
    <Portal>
      <div data-plain className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
        <div className="absolute inset-0 bg-slate-950/55" onClick={kirim ? undefined : onTutup} />
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          className="relative z-10 flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-[#1E293B] sm:rounded-3xl">
          <div className="flex shrink-0 items-center gap-3 px-5 py-4" style={{ background: WARNA, color: "#FFFFFF" }}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)" }}><History size={17} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-base font-extrabold" style={{ color: "#FFFFFF" }}>Absen Susulan PKL</p>
              <p className="truncate text-[11.5px] font-semibold" style={{ color: "rgba(255,255,255,0.85)" }}>{tglDMY(izin.tanggal, { hari: "long" })}</p>
            </div>
            <button type="button" data-keep-style onClick={onTutup} disabled={kirim} aria-label="Tutup"
              className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}><X size={16} /></button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Status</p>
              <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {PILIHAN.map((p) => (
                  <button key={p.k} type="button" onClick={() => setTipe(p.k)} aria-pressed={tipe === p.k}
                    className={`h-9 rounded-lg text-xs font-bold transition-colors ${tipe === p.k ? "text-white" : "text-slate-500 dark:text-slate-300"}`}
                    style={tipe === p.k ? { background: WARNA } : undefined}>
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Lokasi (GPS)</p>
              <div className="mt-1.5 flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2.5 text-xs dark:bg-slate-800">
                {lokasiMuat ? <Loader2 size={14} className="shrink-0 animate-spin text-[#D7263D]" />
                  : lokasi ? <CheckCircle2 size={14} className="shrink-0 text-[#16A34A]" />
                  : <AlertCircle size={14} className="shrink-0 text-[#DC2626]" />}
                <span className={`min-w-0 flex-1 truncate font-semibold ${lokasiGalat ? "text-[#DC2626]" : "text-slate-600 dark:text-slate-300"}`}>
                  {lokasiMuat ? "Mendeteksi lokasi..." : lokasi ?? lokasiGalat ?? "Lokasi belum terdeteksi"}
                </span>
                <button type="button" onClick={ambilLokasi} disabled={lokasiMuat} aria-label="Deteksi ulang lokasi"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-white dark:hover:bg-slate-700"><RefreshCw size={13} /></button>
              </div>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
              {pratinjau ? (
                <div className="relative mt-1.5 overflow-hidden rounded-xl">
                  <img src={pratinjau} alt="Pratinjau foto" className="max-h-56 w-full object-cover" />
                  <button type="button" onClick={() => { setFoto(null); setPratinjau(null); }} aria-label="Hapus foto"
                    className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-slate-600 shadow"><X size={14} /></button>
                </div>
              ) : (
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => kameraRef.current?.click()} disabled={olahFoto}
                    className="flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-200">
                    {olahFoto ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />} Kamera
                  </button>
                  <button type="button" onClick={() => galeriRef.current?.click()} disabled={olahFoto}
                    className="flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-200">
                    <ImageIcon size={15} /> Galeri
                  </button>
                </div>
              )}
              <input ref={kameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={pilihFoto} />
              <input ref={galeriRef} type="file" accept="image/*" className="hidden" onChange={pilihFoto} />
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Tanda tangan</p>
              <div className="mt-1.5"><SignaturePad onChange={setTtd} /></div>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Keterangan</p>
              <textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} rows={3} maxLength={500}
                placeholder="Contoh: kemarin lupa absen datang, hadir di tempat PKL sejak pagi"
                className="mt-1.5 w-full resize-none rounded-xl border-0 bg-slate-100 px-3.5 py-3 text-sm font-medium text-slate-800 outline-none focus:ring-2 focus:ring-[#D7263D] dark:bg-slate-800 dark:text-slate-100" />
            </div>

            <p className="flex items-start gap-1.5 text-[11px] font-semibold text-slate-400">
              <AlertCircle size={12} className="mt-0.5 shrink-0" /> Absen susulan hanya bisa dikirim sekali dan tercatat sebagai susulan di rekap.
            </p>
          </div>

          <div className="shrink-0 border-t border-slate-100 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] dark:border-slate-700 sm:pb-4">
            <button type="button" data-keep-style onClick={simpan} disabled={kirim || olahFoto}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-60" style={{ background: WARNA, color: "#FFFFFF" }}>
              {kirim && <Loader2 size={15} className="animate-spin" />}Kirim Absen Susulan
            </button>
          </div>
        </motion.div>
      </div>
    </Portal>
  );
}
