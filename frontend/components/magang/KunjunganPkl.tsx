"use client";

import { tglDMY } from "@/lib/tanggal";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CalendarRange, Camera, Copy, ExternalLink, Link2, Link2Off, MessageCircle, RefreshCw, ChevronLeft, ChevronRight, Download, ImagePlus, Loader2, MapPin, Pencil, Plus, Search, Trash2, UserRound, Users, X } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { useIsAppMode } from "@/lib/pwaInstall";
import { namaSiswa } from "@/lib/nama";
import { Portal } from "@/components/shared/Portal";
import { DateInputID } from "@/components/shared/DateInputID";
import { compressToMaxBytes } from "@/lib/compressImage";
import { GRADIEN_PKL } from "./SeksiPkl";

const API = "/api/magang/kunjungan";
const MAKS_FOTO = 6;
const BAYANG = "shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)]";

const JENIS = [
  { key: "PENERJUNAN", label: "Penerjunan" },
  { key: "MONITORING", label: "Monitoring" },
  { key: "PENJEMPUTAN", label: "Penjemputan" },
  { key: "LAINNYA", label: "Lainnya" },
] as const;
const LABEL_JENIS: Record<string, string> = { ...Object.fromEntries(JENIS.map((j) => [j.key, j.label])), PENGANTARAN: "Penerjunan" };
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export type SiswaInstansi = { id: string; nama: string; kelas: string };
export type Instansi = { tempatMagangId: string; namaTempat: string; alamat: string | null; pimpinan: string | null; pembimbing: string[]; siswa: SiswaInstansi[]; jumlahKunjungan: number; terakhir: string | null };
type DataInstansi = { tp: string; daftarTp: string[]; instansi: Instansi[] };
export type Kunjungan = {
  id: string; tempatMagangId: string; namaTempat: string; tanggal: string; jenis: string; ditemui: string | null; temuan: string; tindakLanjut: string | null;
  foto: string[]; siswa: { id: string; nama: string }[]; pembuat: { id: string; nama: string }; milikSaya: boolean;
};

const pesan = (d: unknown, cadangan: string) => {
  const m = (d as { message?: unknown } | null)?.message;
  return typeof m === "string" ? m : Array.isArray(m) && typeof m[0] === "string" ? m[0] : cadangan;
};
const tglPendek = (v: string | null) => {
  if (!v) return "-";
  return tglDMY(v.slice(0, 10));
};
const hariIni = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
const srcBawaan = (u: string) => `/api/uploads${u}`;
type SrcFoto = (u: string) => string;

async function unduhPdf(url: string) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const d = await res.json().catch(() => null);
    throw new Error(pesan(d, "Gagal membuat laporan"));
  }
  const blob = await res.blob();
  const nama = /filename="?([^";]+)"?/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "Laporan_Monitoring_PKL.pdf";
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function ChipJenis({ jenis }: { jenis: string }) {
  return <span className="shrink-0 rounded-full bg-[#2962FF]/10 px-2 py-0.5 text-[10px] font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">{LABEL_JENIS[jenis] ?? jenis}</span>;
}

export function Lightbox({ foto, awal, onClose, src = srcBawaan }: { foto: string[]; awal: number; onClose: () => void; src?: SrcFoto }) {
  const [i, setI] = useState(awal);
  return (
    <Portal>
      <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 p-4" onClick={onClose}>
        <button type="button" aria-label="Tutup" onClick={onClose} className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white"><X size={18} /></button>
        {foto.length > 1 && (
          <>
            <button type="button" aria-label="Sebelumnya" onClick={(e) => { e.stopPropagation(); setI((v) => (v - 1 + foto.length) % foto.length); }} className="absolute left-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white"><ChevronLeft size={18} /></button>
            <button type="button" aria-label="Berikutnya" onClick={(e) => { e.stopPropagation(); setI((v) => (v + 1) % foto.length); }} className="absolute right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white"><ChevronRight size={18} /></button>
          </>
        )}
        <img src={src(foto[i])} alt="" className="max-h-[85vh] max-w-full rounded-xl object-contain" onClick={(e) => e.stopPropagation()} />
        <span className="absolute bottom-5 text-xs font-bold text-white/80">{i + 1} / {foto.length}</span>
      </div>
    </Portal>
  );
}

type FotoBaru = { file: File; url: string };

export function FormKunjungan({ instansi, awal, onClose, onSaved, src = srcBawaan, tujuan = API, tambahan }: { instansi: Instansi; awal: Kunjungan | null; onClose: () => void; onSaved: () => void; src?: SrcFoto; tujuan?: string; tambahan?: Record<string, string> }) {
  const toast = useToast();
  const [tanggal, setTanggal] = useState(awal?.tanggal ?? hariIni());
  const [jenis, setJenis] = useState(awal?.jenis ?? "MONITORING");
  const [ditemui, setDitemui] = useState(awal?.ditemui ?? "");
  const [siswaIds, setSiswaIds] = useState<string[]>(awal ? awal.siswa.map((s) => s.id) : instansi.siswa.map((s) => s.id));
  const [temuan, setTemuan] = useState(awal?.temuan ?? "");
  const [tindakLanjut, setTindakLanjut] = useState(awal?.tindakLanjut ?? "");
  const [fotoLama, setFotoLama] = useState<string[]>(awal?.foto ?? []);
  const [fotoBaru, setFotoBaru] = useState<FotoBaru[]>([]);
  const [proses, setProses] = useState(false);
  const [olah, setOlah] = useState(false);
  const sisa = MAKS_FOTO - fotoLama.length - fotoBaru.length;

  const urlRef = useRef<string[]>([]);
  useEffect(() => () => { urlRef.current.forEach((u) => URL.revokeObjectURL(u)); }, []);

  async function tambahFoto(list: FileList | null) {
    const files = [...(list ?? [])].filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    if (files.length > sisa) toast.error("Foto terlalu banyak", `Maksimal ${MAKS_FOTO} foto per kunjungan`);
    setOlah(true);
    try {
      const hasil: FotoBaru[] = [];
      for (const f of files.slice(0, Math.max(0, sisa))) {
        const kecil = await compressToMaxBytes(f, 1.5 * 1024 * 1024, { maxDim: 1600, quality: 0.8 }).catch(() => f);
        const url = URL.createObjectURL(kecil);
        urlRef.current.push(url);
        hasil.push({ file: kecil, url });
      }
      setFotoBaru((v) => [...v, ...hasil]);
    } finally {
      setOlah(false);
    }
  }

  async function simpan() {
    if (!temuan.trim()) { toast.error("Temuan wajib diisi"); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) { toast.error("Tanggal kunjungan wajib diisi"); return; }
    setProses(true);
    try {
      const fd = new FormData();
      fd.append("tempatMagangId", instansi.tempatMagangId);
      fd.append("tanggal", tanggal);
      fd.append("jenis", jenis);
      fd.append("ditemui", ditemui);
      fd.append("siswaIds", JSON.stringify(siswaIds));
      fd.append("temuan", temuan);
      fd.append("tindakLanjut", tindakLanjut);
      fd.append("fotoLama", JSON.stringify(fotoLama));
      fotoBaru.forEach((f, i) => fd.append("foto", f.file, `foto-${i + 1}.${f.file.type === "image/png" ? "png" : f.file.type === "image/webp" ? "webp" : "jpg"}`));
      Object.entries(tambahan ?? {}).forEach(([k, v]) => fd.append(k, v));
      const r = await fetch(awal ? `${tujuan}/${encodeURIComponent(awal.id)}` : tujuan, { method: awal ? "PUT" : "POST", body: fd });
      const d = await r.json().catch(() => null);
      if (!r.ok) { toast.error("Gagal menyimpan kunjungan", pesan(d, "Coba lagi")); return; }
      toast.success(awal ? "Catatan kunjungan diperbarui" : "Kunjungan dicatat", instansi.namaTempat);
      onSaved();
    } catch {
      toast.error("Server tidak dapat dijangkau");
    } finally {
      setProses(false);
    }
  }

  const label = "mb-1.5 block text-[11px] font-bold text-slate-500 dark:text-slate-400";
  const kolom = "w-full rounded-xl bg-slate-100 px-3 py-2.5 text-[12.5px] text-slate-800 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-800 dark:text-slate-100";

  return (
    <Portal>
      <div className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={() => !proses && onClose()}>
        <div className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-[#1E293B] sm:max-w-xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-3 px-4 pb-3 pt-4 sm:px-5" style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)" }}><MapPin size={16} /></span>
            <h2 className="min-w-0 flex-1 truncate text-sm font-extrabold sm:text-base" style={{ color: "#FFFFFF" }}>{awal ? "Ubah Kunjungan" : "Catat Kunjungan"} · {instansi.namaTempat}</h2>
            <button type="button" aria-label="Tutup" disabled={proses} onClick={onClose} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}><X size={16} /></button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <span className={label}>Tanggal kunjungan</span>
                <DateInputID value={tanggal} onChange={setTanggal} max={hariIni()} className={kolom} />
              </div>
              <div>
                <span className={label}>Yang ditemui</span>
                <input value={ditemui} onChange={(e) => setDitemui(e.target.value)} maxLength={150} placeholder="Nama dan jabatan pembimbing instansi" className={kolom} />
              </div>
            </div>

            <div>
              <span className={label}>Jenis kunjungan</span>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {JENIS.map((j) => {
                  const on = jenis === j.key;
                  return (
                    <button key={j.key} type="button" data-keep-style onClick={() => setJenis(j.key)}
                      className={`rounded-xl px-2 py-2 text-[11.5px] font-bold ${on ? "" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"}`}
                      style={on ? { background: "#D7263D", color: "#FFFFFF" } : undefined}>{j.label}</button>
                  );
                })}
              </div>
            </div>

            {instansi.siswa.length > 0 && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Siswa yang dipantau</span>
                  <button type="button" onClick={() => setSiswaIds(siswaIds.length === instansi.siswa.length ? [] : instansi.siswa.map((s) => s.id))}
                    className="text-[11px] font-bold text-[#A61B2E] dark:text-[#F5A3AE]">{siswaIds.length === instansi.siswa.length ? "Kosongkan" : "Pilih semua"}</button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {instansi.siswa.map((s) => {
                    const on = siswaIds.includes(s.id);
                    return (
                      <button key={s.id} type="button" data-keep-style onClick={() => setSiswaIds((v) => (on ? v.filter((x) => x !== s.id) : [...v, s.id]))}
                        className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${on ? "" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"}`}
                        style={on ? { background: "#2962FF", color: "#FFFFFF" } : undefined}>{namaSiswa(s.nama)}</button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <span className={label}>Temuan</span>
              <textarea value={temuan} onChange={(e) => setTemuan(e.target.value)} rows={4} maxLength={5000}
                placeholder="Kondisi siswa, kedisiplinan, pekerjaan yang dilakukan, masukan dari instansi..." className={`${kolom} resize-none`} />
            </div>
            <div>
              <span className={label}>Tindak lanjut</span>
              <textarea value={tindakLanjut} onChange={(e) => setTindakLanjut(e.target.value)} rows={3} maxLength={5000}
                placeholder="Rencana atau arahan setelah kunjungan" className={`${kolom} resize-none`} />
            </div>

            <div>
              <span className={label}>Foto kunjungan ({fotoLama.length + fotoBaru.length}/{MAKS_FOTO})</span>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {fotoLama.map((f) => (
                  <div key={f} className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                    <img src={src(f)} alt="" className="h-full w-full object-cover" />
                    <button type="button" aria-label="Hapus foto" onClick={() => setFotoLama((v) => v.filter((x) => x !== f))} className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"><X size={12} /></button>
                  </div>
                ))}
                {fotoBaru.map((f) => (
                  <div key={f.url} className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                    <img src={f.url} alt="" className="h-full w-full object-cover" />
                    <button type="button" aria-label="Hapus foto" onClick={() => setFotoBaru((v) => v.filter((x) => x.url !== f.url))} className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"><X size={12} /></button>
                  </div>
                ))}
                {olah && <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800"><Loader2 size={16} className="animate-spin text-[#2962FF]" /></div>}
              </div>
              {sisa > 0 && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <label className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#2962FF]/10 py-2.5 text-[11.5px] font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD] ${olah ? "pointer-events-none opacity-50" : ""}`}>
                    <Camera size={14} /> Kamera
                    <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const l = e.target.files; void tambahFoto(l).finally(() => { e.target.value = ""; }); }} />
                  </label>
                  <label className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#2962FF]/10 py-2.5 text-[11.5px] font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD] ${olah ? "pointer-events-none opacity-50" : ""}`}>
                    <ImagePlus size={14} /> Galeri
                    <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { const l = e.target.files; void tambahFoto(l).finally(() => { e.target.value = ""; }); }} />
                  </label>
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-2 bg-slate-50 px-4 py-3 dark:bg-slate-900/40 sm:px-5">
            <button type="button" disabled={proses} onClick={onClose} className="flex-1 rounded-xl bg-slate-200 py-2.5 text-xs font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200 sm:flex-none sm:px-5">Batal</button>
            <button type="button" data-keep-style disabled={proses || olah} onClick={simpan}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold disabled:opacity-60 sm:ml-auto sm:flex-none sm:px-6" style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
              {proses && <Loader2 size={13} className="animate-spin" />} Simpan
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}

export function KartuKunjungan({ k, bisaUbah, onUbah, onHapus, onFoto, src = srcBawaan }: { k: Kunjungan; bisaUbah: boolean; onUbah?: () => void; onHapus?: () => void; onFoto: (i: number) => void; src?: SrcFoto }) {
  const adaFoto = k.foto.length > 0;
  return (
    <div className={`rounded-2xl bg-white p-3.5 ${BAYANG} dark:bg-[#1E293B] sm:p-4 ${adaFoto ? "sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] sm:gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]" : ""}`}>
      <div className="min-w-0">
        <div className="flex items-start gap-2.5">
          <div className="flex w-11 shrink-0 flex-col items-center rounded-xl py-1.5" style={{ background: "#D7263D", color: "#FFFFFF" }}>
            <span className="text-base font-extrabold leading-none" style={{ color: "#FFFFFF" }}>{Number(k.tanggal.slice(8, 10))}</span>
            <span className="mt-0.5 text-[9px] font-bold uppercase" style={{ color: "rgba(255,255,255,0.8)" }}>{BULAN[Number(k.tanggal.slice(5, 7)) - 1]}</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <ChipJenis jenis={k.jenis} />
              <span className="text-[10.5px] font-semibold text-slate-400">{tglPendek(k.tanggal)}</span>
            </div>
            <p className="mt-1 truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {k.ditemui ? <>Ditemui: {k.ditemui}</> : <>Oleh {k.pembuat.nama}</>}
            </p>
          </div>
          {bisaUbah && (
            <div className="flex shrink-0 gap-1">
              <button type="button" aria-label="Ubah" onClick={onUbah} className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"><Pencil size={12} /></button>
              <button type="button" aria-label="Hapus" onClick={onHapus} className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-500 dark:bg-rose-500/15"><Trash2 size={12} /></button>
            </div>
          )}
        </div>

        <div className={`mt-3 grid gap-2.5 ${k.tindakLanjut ? "lg:grid-cols-2" : ""}`}>
          <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-900/40">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#A61B2E] dark:text-[#F5A3AE]">Temuan</p>
            <p className="mt-0.5 whitespace-pre-line text-[12px] leading-relaxed text-slate-700 dark:text-slate-200">{k.temuan}</p>
          </div>
          {k.tindakLanjut && (
            <div className="rounded-xl bg-[#2962FF]/[0.06] px-3 py-2 dark:bg-[#2962FF]/15">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#A61B2E] dark:text-[#F5A3AE]">Tindak lanjut</p>
              <p className="mt-0.5 whitespace-pre-line text-[12px] leading-relaxed text-slate-700 dark:text-slate-200">{k.tindakLanjut}</p>
            </div>
          )}
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          {k.siswa.length > 0 && (
            <p className="flex min-w-0 items-start gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400"><Users size={12} className="mt-0.5 shrink-0" /> {k.siswa.map((s) => namaSiswa(s.nama)).join(", ")}</p>
          )}
          {k.ditemui && <p className="text-[10.5px] font-medium text-slate-400">Dicatat oleh {k.pembuat.nama}</p>}
        </div>
      </div>

      {adaFoto && (
        <div className="mt-3 sm:mt-0">
          <button type="button" onClick={() => onFoto(0)} className="relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
            <img src={src(k.foto[0])} alt="" loading="lazy" className="h-full w-full object-cover" />
            {k.foto.length > 1 && <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white">{k.foto.length} foto</span>}
          </button>
          {k.foto.length > 1 && (
            <div className="mt-1.5 grid grid-cols-5 gap-1.5">
              {k.foto.slice(1).map((f, i) => (
                <button key={f} type="button" onClick={() => onFoto(i + 1)} className="aspect-square overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                  <img src={src(f)} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function LinkKunjungan() {
  const toast = useToast();
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [proses, setProses] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    let batal = false;
    queueMicrotask(() => setOrigin(window.location.origin));
    fetch(`${API}/link`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (!batal) setToken(d?.token ?? null); }).catch(() => { if (!batal) setToken(null); });
    return () => { batal = true; };
  }, []);

  const url = token ? `${origin}/kunjungan-pkl/${token}` : "";
  const pesanWa = `Yth. Bapak/Ibu Guru Pembimbing PKL,\n\nCatatan monitoring dan kunjungan ke instansi PKL dapat diisi langsung tanpa login melalui link berikut:\n${url}\n\nPilih nama Anda, pilih instansi, lalu isi temuan, tindak lanjut, dan foto kunjungan.\n\nTerima kasih.`;

  async function aksi(jenis: "buat" | "ulang" | "hapus") {
    if (jenis === "ulang" && !(await toast.confirm("Buat link baru?", "Link lama tidak bisa dipakai lagi.", "Ya, buat baru"))) return;
    if (jenis === "hapus" && !(await toast.confirm("Nonaktifkan link?", "Guru tidak bisa membuka link ini lagi.", "Ya, nonaktifkan"))) return;
    setProses(jenis);
    try {
      const r = await fetch(`${API}/link`, {
        method: jenis === "hapus" ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: jenis === "hapus" ? undefined : JSON.stringify({ baru: jenis === "ulang" }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { toast.error("Gagal memproses link", pesan(d, "Coba lagi")); return; }
      setToken(d?.token ?? null);
      toast.success(jenis === "hapus" ? "Link dinonaktifkan" : jenis === "ulang" ? "Link baru dibuat" : "Link kunjungan dibuat");
    } finally {
      setProses(null);
    }
  }

  async function salin() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link disalin", "Bagikan ke guru pembimbing");
    } catch {
      window.prompt("Salin link ini:", url);
    }
  }

  if (token === undefined) return null;
  const tombol = "flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-bold disabled:opacity-60";

  return (
    <div className={`rounded-3xl bg-white p-3.5 ${BAYANG} dark:bg-[#1E293B] sm:p-4`}>
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Link2 size={15} /></span>
        <h2 className="min-w-0 flex-1 truncate text-[13px] font-extrabold text-[#A61B2E] dark:text-[#BFDBFE]">Link Kunjungan Guru Pembimbing</h2>
        {!token && (
          <button type="button" data-keep-style disabled={!!proses} onClick={() => aksi("buat")} className={tombol} style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
            {proses === "buat" ? <Loader2 size={13} className="animate-spin" /> : <Link2 size={13} />} Buat Link
          </button>
        )}
      </div>
      {token && (
        <div className="mt-3 space-y-2.5">
          <div className="flex items-center gap-2 rounded-xl bg-slate-100 py-1.5 pl-3 pr-1.5 dark:bg-slate-800">
            <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-slate-700 dark:text-slate-200">{url}</span>
            <button type="button" data-keep-style onClick={salin} className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] font-bold" style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
              <Copy size={12} /> Salin
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <a href={`https://wa.me/?text=${encodeURIComponent(pesanWa)}`} target="_blank" rel="noopener noreferrer" className={`${tombol} bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]`}>
              <MessageCircle size={13} /> Bagikan via WA
            </a>
            <a href={url} target="_blank" rel="noopener noreferrer" className={`${tombol} bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300`}>
              <ExternalLink size={13} /> Buka
            </a>
            <button type="button" disabled={!!proses} onClick={() => aksi("ulang")} className={`${tombol} bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300`}>
              {proses === "ulang" ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Buat ulang
            </button>
            <button type="button" disabled={!!proses} onClick={() => aksi("hapus")} className={`${tombol} bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300`}>
              {proses === "hapus" ? <Loader2 size={13} className="animate-spin" /> : <Link2Off size={13} />} Nonaktifkan
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function KunjunganPkl({ peran }: { peran: "admin" | "guru" }) {
  const toast = useToast();
  const app = useIsAppMode();
  const router = useRouter();
  const [data, setData] = useState<DataInstansi | null>(null);
  const [galat, setGalat] = useState("");
  const [tp, setTp] = useState("");
  const [cari, setCari] = useState("");
  const [filter, setFilter] = useState<"semua" | "belum" | "sudah">("semua");
  const [pilihId, setPilihId] = useState<string | null>(null);
  const [daftar, setDaftar] = useState<Kunjungan[] | null>(null);
  const [form, setForm] = useState<{ awal: Kunjungan | null } | null>(null);
  const [lihat, setLihat] = useState<{ foto: string[]; i: number } | null>(null);
  const [unduh, setUnduh] = useState<string | null>(null);

  const ambilInstansi = useCallback(async (t: string) => {
    try {
      const r = await fetch(`${API}/instansi${t ? `?tp=${encodeURIComponent(t)}` : ""}`, { cache: "no-store" });
      const d = await r.json().catch(() => null);
      if (!r.ok || !Array.isArray(d?.instansi)) { setGalat(pesan(d, "Gagal memuat data kunjungan")); return; }
      setGalat("");
      setData(d);
      setTp(d.tp);
    } catch {
      setGalat("Server tidak dapat dijangkau");
    }
  }, []);

  const ambilKunjungan = useCallback(async (t: string, id: string) => {
    try {
      const r = await fetch(`${API}?tp=${encodeURIComponent(t)}&tempatMagangId=${encodeURIComponent(id)}`, { cache: "no-store" });
      const d = await r.json().catch(() => null);
      setDaftar(Array.isArray(d) ? d : []);
    } catch {
      setDaftar([]);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => { void ambilInstansi(""); });
  }, [ambilInstansi]);

  const list = useMemo(() => data?.instansi ?? [], [data]);
  const pilih = useMemo(() => list.find((x) => x.tempatMagangId === pilihId) ?? null, [list, pilihId]);

  const ringkas = useMemo(() => ({
    total: list.length,
    sudah: list.filter((x) => x.jumlahKunjungan > 0).length,
    belum: list.filter((x) => x.jumlahKunjungan === 0).length,
    kunjungan: list.reduce((a, x) => a + x.jumlahKunjungan, 0),
  }), [list]);

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return list.filter((x) => {
      if (filter === "belum" && x.jumlahKunjungan > 0) return false;
      if (filter === "sudah" && x.jumlahKunjungan === 0) return false;
      return !q || [x.namaTempat, x.alamat ?? "", ...x.pembimbing, ...x.siswa.map((s) => s.nama)].some((v) => v.toLowerCase().includes(q));
    });
  }, [list, cari, filter]);

  function bukaInstansi(id: string) {
    setPilihId(id);
    setDaftar(null);
    void ambilKunjungan(tp, id);
  }

  async function gantiTp(t: string) {
    setTp(t);
    setData(null);
    setPilihId(null);
    setDaftar(null);
    await ambilInstansi(t);
  }

  async function segarkan() {
    setForm(null);
    await ambilInstansi(tp);
    if (pilihId) await ambilKunjungan(tp, pilihId);
  }

  async function hapus(k: Kunjungan) {
    const ok = await toast.confirm("Hapus catatan kunjungan?", `${tglPendek(k.tanggal)} · ${k.namaTempat}`);
    if (!ok) return;
    const r = await fetch(`${API}/${encodeURIComponent(k.id)}`, { method: "DELETE" });
    const d = await r.json().catch(() => null);
    if (!r.ok) { toast.error("Gagal menghapus", pesan(d, "Coba lagi")); return; }
    toast.success("Catatan kunjungan dihapus");
    await segarkan();
  }

  async function laporan(id?: string) {
    const kunci = id ?? "semua";
    setUnduh(kunci);
    try {
      await unduhPdf(`${API}/pdf?tp=${encodeURIComponent(tp)}${id ? `&tempatMagangId=${encodeURIComponent(id)}` : ""}`);
    } catch (e) {
      toast.error("Gagal mengunduh laporan", e instanceof Error ? e.message : "Coba lagi");
    } finally {
      setUnduh(null);
    }
  }

  const kembali = () => (pilihId ? setPilihId(null) : router.push(`/${peran}/magang`));
  const judul = pilih && !app ? pilih.namaTempat : "Kunjungan PKL";

  const FILTER: { key: typeof filter; label: string; jumlah: number }[] = [
    { key: "semua", label: "Semua", jumlah: ringkas.total },
    { key: "belum", label: "Belum dikunjungi", jumlah: ringkas.belum },
    { key: "sudah", label: "Sudah dikunjungi", jumlah: ringkas.sudah },
  ];

  const daftarInstansi = (
    <div className="space-y-2">
      {tampil.length === 0 ? (
        <p className="rounded-3xl bg-white py-12 text-center text-xs font-semibold text-slate-400 dark:bg-[#1E293B]">{list.length ? "Tidak ada instansi yang cocok" : "Belum ada siswa PKL bimbingan"}</p>
      ) : tampil.map((x) => {
        const aktif = x.tempatMagangId === pilihId;
        return (
          <button key={x.tempatMagangId} type="button" data-keep-style onClick={() => bukaInstansi(x.tempatMagangId)}
            className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition-colors ${aktif ? "" : `bg-white hover:bg-slate-50 dark:bg-[#1E293B] dark:hover:bg-slate-800 ${BAYANG}`}`}
            style={aktif ? { background: GRADIEN_PKL, color: "#FFFFFF" } : undefined}>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${aktif ? "" : "bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"}`} style={aktif ? { background: "rgba(255,255,255,0.16)" } : undefined}>
              <Building2 size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <p className={`truncate text-[12.5px] font-bold ${aktif ? "" : "text-slate-800 dark:text-slate-100"}`} style={aktif ? { color: "#FFFFFF" } : undefined}>{x.namaTempat}</p>
              <p className={`truncate text-[10.5px] font-medium ${aktif ? "" : "text-slate-500 dark:text-slate-400"}`} style={aktif ? { color: "rgba(255,255,255,0.8)" } : undefined}>
                {x.siswa.length} siswa · {x.terakhir ? `terakhir ${tglPendek(x.terakhir)}` : "belum dikunjungi"}
              </p>
            </div>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${aktif ? "" : x.jumlahKunjungan ? "bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]" : "bg-slate-100 text-slate-400 dark:bg-slate-800"}`}
              style={aktif ? { background: "rgba(255,255,255,0.96)", color: "#A61B2E" } : undefined}>{x.jumlahKunjungan}x</span>
          </button>
        );
      })}
    </div>
  );

  const detail = pilih && (
    <div className="space-y-3">
      <div className={`rounded-3xl bg-white p-4 ${BAYANG} dark:bg-[#1E293B] md:flex md:items-center md:gap-4`}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-extrabold text-[#A61B2E] dark:text-[#BFDBFE] sm:text-base">{pilih.namaTempat}</p>
          <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
            {pilih.alamat && <p className="flex min-w-0 items-start gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400"><MapPin size={11} className="mt-0.5 shrink-0" /> <span className="line-clamp-2">{pilih.alamat}</span></p>}
            {pilih.pimpinan && <p className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400"><UserRound size={11} className="shrink-0" /> {pilih.pimpinan}</p>}
            {peran === "admin" && pilih.pembimbing.length > 0 && <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">Pembimbing: {pilih.pembimbing.join(", ")}</p>}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {pilih.siswa.map((s) => (
              <span key={s.id} className="rounded-full bg-slate-100 px-2.5 py-1 text-[10.5px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{namaSiswa(s.nama)} · {s.kelas}</span>
            ))}
          </div>
        </div>
        <div className="mt-3 grid shrink-0 grid-cols-2 gap-2 md:mt-0 md:w-52 md:grid-cols-1">
          <button type="button" data-keep-style onClick={() => setForm({ awal: null })}
            className="flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[11.5px] font-bold" style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
            <Plus size={14} /> Catat Kunjungan
          </button>
          <button type="button" disabled={unduh !== null || !daftar?.length} onClick={() => laporan(pilih.tempatMagangId)}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#2962FF]/10 py-2.5 text-[11.5px] font-bold text-[#1745B0] disabled:opacity-40 dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
            {unduh === pilih.tempatMagangId ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />} Laporan PDF
          </button>
        </div>
      </div>

      {!daftar ? (
        <div className="flex items-center justify-center py-14"><Loader2 className="animate-spin text-[#D7263D] dark:text-[#F5A3AE]" /></div>
      ) : daftar.length === 0 ? (
        <div className="rounded-3xl bg-white px-6 py-12 text-center dark:bg-[#1E293B]">
          <MapPin size={22} className="mx-auto text-[#2962FF]/50" />
          <p className="mt-2 text-xs font-semibold text-slate-400">Belum ada catatan kunjungan</p>
        </div>
      ) : daftar.map((k) => (
        <KartuKunjungan key={k.id} k={k} bisaUbah={peran === "admin" || k.milikSaya}
          onUbah={() => setForm({ awal: k })} onHapus={() => void hapus(k)} onFoto={(i) => setLihat({ foto: k.foto, i })} />
      ))}
    </div>
  );

  return (
    <div className="space-y-4 pb-24">
      {app ? (
        <div data-pkl-header className="flex items-center gap-2.5 lg:hidden">
          <button type="button" onClick={kembali} aria-label="Kembali"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#D7263D] shadow-[0_6px_16px_-10px_rgba(166,27,46,0.5)] dark:bg-[#1E293B] dark:text-[#F5A3AE]">
            <ChevronLeft size={16} />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-lg font-extrabold text-slate-900 dark:text-white">{pilih ? pilih.namaTempat : "Kunjungan PKL"}</h1>
        </div>
      ) : (
        <div className="relative -mx-4 -mt-4 lg:hidden" style={{ background: "#D7263D" }}>
          <div data-pkl-header className="app-header-row relative flex items-center px-4 pb-3 pt-4">
            <button type="button" onClick={kembali} aria-label="Kembali"
              className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
              <ChevronLeft size={18} />
            </button>
            <h1 className="absolute inset-x-14 truncate text-center text-base font-bold text-white">{judul}</h1>
          </div>
          <div className="-mb-4 h-7 rounded-t-[28px] bg-surface dark:bg-[#0F172A]" />
        </div>
      )}

      {peran === "admin" && <div className={pilih ? "hidden lg:block" : ""}><LinkKunjungan /></div>}

      <div className={`${pilih ? "hidden lg:flex" : "flex"} flex-col gap-2.5 rounded-3xl bg-white p-2.5 ${BAYANG} dark:bg-[#1E293B] lg:flex-row lg:items-center`}>
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {FILTER.map((f) => {
            const on = filter === f.key;
            return (
              <button key={f.key} type="button" data-keep-style onClick={() => setFilter(f.key)}
                className={`shrink-0 rounded-xl px-3 py-2 text-[11.5px] font-bold transition-colors lg:text-[12.5px] ${on ? "shadow-[0_8px_18px_-10px_rgba(215,38,61,0.8)]" : "text-slate-500 hover:bg-slate-50 hover:text-[#A61B2E] dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-[#F5A3AE]"}`}
                style={on ? { background: GRADIEN_PKL, color: "#FFFFFF" } : undefined}>
                {f.label} <span className="opacity-75">{f.jumlah}</span>
              </button>
            );
          })}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <label className="relative flex items-center">
            <CalendarRange size={14} className="pointer-events-none absolute left-3 text-[#A61B2E] dark:text-[#F5A3AE]" />
            <select value={tp} onChange={(e) => void gantiTp(e.target.value)} disabled={!tp} aria-label="Tahun pelajaran"
              className="rounded-xl bg-slate-100 py-2.5 pl-8 pr-3 text-[12px] font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-800 dark:text-slate-200">
              {(data?.daftarTp ?? (tp ? [tp] : [])).map((t) => <option key={t} value={t}>TP {t}</option>)}
            </select>
          </label>
          <div className="relative min-w-0 flex-1 lg:w-56 lg:flex-none">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari instansi atau siswa..."
              className="w-full rounded-xl bg-slate-100 py-2.5 pl-9 pr-3 text-xs text-slate-700 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-800 dark:text-slate-200" />
          </div>
          <button type="button" data-keep-style disabled={unduh !== null || !ringkas.kunjungan} onClick={() => laporan()}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold disabled:opacity-50 lg:w-auto" style={{ background: "#D7263D", color: "#FFFFFF" }}>
            {unduh === "semua" ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />} Laporan Semua
          </button>
        </div>
      </div>

      {galat ? (
        <p className="rounded-3xl bg-white px-8 py-16 text-center text-sm font-semibold text-slate-500 dark:bg-[#1E293B]">{galat}</p>
      ) : !data ? (
        <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin text-[#D7263D] dark:text-[#F5A3AE]" /></div>
      ) : (
        <>
          <div className="lg:hidden">{pilih ? detail : daftarInstansi}</div>
          <div className="hidden gap-4 lg:grid lg:grid-cols-[340px_minmax(0,1fr)]">
            <div className="max-h-[calc(100vh-220px)] overflow-y-auto pr-1">{daftarInstansi}</div>
            <div>
              {detail || (
                <div className="flex h-full min-h-[280px] flex-col items-center justify-center rounded-3xl bg-white text-center dark:bg-[#1E293B]">
                  <Building2 size={26} className="text-[#2962FF]/50" />
                  <p className="mt-2 text-xs font-semibold text-slate-400">Pilih instansi untuk melihat dan mencatat kunjungan</p>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {form && pilih && <FormKunjungan instansi={pilih} awal={form.awal} onClose={() => setForm(null)} onSaved={() => void segarkan()} />}
      {lihat && <Lightbox foto={lihat.foto} awal={lihat.i} onClose={() => setLihat(null)} />}
    </div>
  );
}
