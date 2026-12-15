"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Building2, CalendarDays, CheckCircle2, FileText, Loader2, Pencil, Trash2, Undo2, UserCheck, X } from "lucide-react";
import { Avatar } from "@/components/shared/Avatar";
import { avatarColorFor } from "@/components/data-siswa/shared";
import { STATUS_PENEMPATAN_CFG, type PenempatanMagang, type StatusPenempatan } from "./types";
import { namaSiswa, namaOrang } from "@/lib/nama";
import { Portal } from "@/components/shared/Portal";
import { useToast } from "@/components/shared/ToastSystem";

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
}

export function PenempatanTempatModal({ judul, rows, menunggu, guruList, onVerifikasiInstansi, busyId, onPeriksa, onGuruTersimpan, onUbahStatus, onBatalVerifikasi, onEdit, onHapus, onClose }: {
  judul: string;
  rows: PenempatanMagang[];
  menunggu: PenempatanMagang[];
  guruList: { id: string; user: { id: string; nama: string } }[];
  onVerifikasiInstansi: (siap: PenempatanMagang[], guruId: string) => Promise<boolean>;
  busyId: string | null;
  onPeriksa: (p: PenempatanMagang) => void;
  onGuruTersimpan: () => void;
  onUbahStatus: (p: PenempatanMagang, s: StatusPenempatan) => void;
  onBatalVerifikasi: (p: PenempatanMagang) => void;
  onEdit: (p: PenempatanMagang) => void;
  onHapus: (p: PenempatanMagang) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const bisaTetapkan = rows.filter((r) => r.status === "AKTIF");
  const idGuruAktif = Array.from(new Set(bisaTetapkan.map((r) => r.guruPembimbing?.id ?? "")));
  const guruSama = idGuruAktif.length === 1 ? idGuruAktif[0] : "";
  const guruSekarang = guruSama ? bisaTetapkan[0].guruPembimbing : null;
  const campur = idGuruAktif.length > 1;
  const [guruInstansi, setGuruInstansi] = useState(guruSama);
  const [simpanGuru, setSimpanGuru] = useState(false);
  useEffect(() => { setGuruInstansi(guruSama); }, [guruSama]);
  const [guruId, setGuruId] = useState("");
  const [verifikasi, setVerifikasi] = useState(false);
  const siap = menunggu.filter((r) => r.suratKeteranganUrl);
  const tanpaSurat = menunggu.length - siap.length;

  async function tetapkanInstansi() {
    if (!guruInstansi) { toast.error("Pilih guru pembimbing", ""); return; }
    const target = bisaTetapkan.filter((r) => r.guruPembimbing?.id !== guruInstansi);
    if (target.length === 0) { toast.success("Tidak ada perubahan", ""); return; }
    setSimpanGuru(true);
    try {
      const hasil = await Promise.all(target.map((r) => fetch(`/api/magang/penempatan/${r.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ guruPembimbingId: guruInstansi }),
      })));
      const gagal = hasil.find((h) => !h.ok);
      if (gagal) {
        const d = await gagal.json().catch(() => null);
        toast.error(d?.message ?? "Gagal menetapkan guru pembimbing", "");
      } else {
        const nama = guruList.find((g) => g.id === guruInstansi)?.user.nama;
        toast.success("Guru pembimbing ditetapkan", `${nama ? namaOrang(nama) : "Guru"} membimbing ${bisaTetapkan.length} siswa di ${judul}.`);
      }
      onGuruTersimpan();
    } finally {
      setSimpanGuru(false);
    }
  }

  async function jalankanVerifikasi() {
    setVerifikasi(true);
    try {
      if (await onVerifikasiInstansi(siap, guruId)) setGuruId("");
    } finally {
      setVerifikasi(false);
    }
  }

  return (
    <Portal><div data-plain className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <motion.div initial={{ opacity: 0, scale: 0.94, y: 24 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: 24 }}
        transition={{ type: "spring", damping: 26, stiffness: 300 }}
        className="relative z-10 flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900">
        <div className="flex shrink-0 items-center gap-3 px-5 pb-3 pt-5">
          <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl sm:flex" style={{ background: "#FFF4E0", color: "#B45309" }}><Building2 size={20} /></span>
          <h2 className="min-w-0 flex-1 truncate text-base font-extrabold text-slate-900 dark:text-white">{judul}<span className="ml-1 font-semibold text-slate-400 sm:hidden">({rows.length})</span></h2>
          <span className="hidden shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-bold sm:inline" style={{ background: "#E0F2FE", color: "#0EA5E9" }}>{rows.length} siswa</span>
          <button type="button" onClick={onClose} aria-label="Tutup" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDECEE] text-[#D7263D] dark:bg-slate-700 dark:text-[#F5A3AE]"><X size={16} /></button>
        </div>

        {bisaTetapkan.length > 0 && (
          <div className="mx-5 mb-3 shrink-0 rounded-2xl bg-[#2962FF]/[0.07] p-3.5 dark:bg-[#2962FF]/15">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#A61B2E] shadow-sm dark:bg-slate-800 dark:text-[#F5A3AE]"><UserCheck size={16} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Guru pembimbing instansi</p>
                <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                  {guruSekarang ? namaOrang(guruSekarang.user.nama) : campur ? "Berbeda-beda, samakan di bawah" : "Belum ditetapkan"}
                </p>
              </div>
              <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold text-[#A61B2E] dark:bg-slate-800 dark:text-[#F5A3AE]">{bisaTetapkan.length} siswa aktif</span>
            </div>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <select value={guruInstansi} onChange={(e) => setGuruInstansi(e.target.value)} disabled={simpanGuru} aria-label="Guru pembimbing instansi"
                className="h-10 min-w-0 flex-1 rounded-xl border-0 bg-white px-3 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#D7263D] dark:bg-slate-800 dark:text-slate-100">
                <option value="">Pilih guru pembimbing</option>
                {guruList.map((g) => <option key={g.id} value={g.id}>{namaOrang(g.user.nama)}</option>)}
              </select>
              <button type="button" onClick={tetapkanInstansi} disabled={simpanGuru || !guruInstansi || (guruInstansi === guruSama && !campur)}
                className="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#D7263D] px-4 text-sm font-bold text-white disabled:opacity-50">
                {simpanGuru ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                {guruSekarang ? "Ganti untuk semua" : "Tetapkan untuk semua"}
              </button>
            </div>
          </div>
        )}

        <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-5 pb-5">
          {rows.map((p) => {
            const nama = namaSiswa(p.siswa.nama ?? p.siswa.user?.nama ?? "—");
            const cfg = STATUS_PENEMPATAN_CFG[p.status];
            const busy = busyId === p.id;
            return (
              <div key={p.id} className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800">
                <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
                  <Avatar src={p.siswa.user?.fotoProfil} nama={nama} sizePx={32} fallbackBg={avatarColorFor(nama)} textClassName="text-[10px] font-extrabold" />
                  <p className="min-w-0 flex-1 truncate text-sm font-bold text-slate-800 dark:text-white" title={nama}>
                    {nama} <span className="block truncate text-xs font-medium text-slate-500 dark:text-slate-400 sm:inline">{p.siswa.kelas.nama} · NIS {p.siswa.nis}</span>
                  </p>
                  <div className="flex w-full items-center gap-1.5 sm:w-auto sm:shrink-0">
                  {p.status === "MENUNGGU" ? (
                    <button type="button" onClick={() => onPeriksa(p)} disabled={busy}
                      className="flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#D7263D] px-3 text-xs font-bold text-white disabled:opacity-50 sm:flex-none">
                      <FileText size={13} /> Lihat dokumen
                    </button>
                  ) : (
                    <>
                    <button type="button" onClick={() => onPeriksa(p)} title="Lihat dokumen" aria-label="Lihat dokumen"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FDECEE] text-[#D7263D] dark:bg-slate-700 dark:text-[#F5A3AE]">
                      <FileText size={13} />
                    </button>
                    <select value={p.status} disabled={busy} onChange={(e) => onUbahStatus(p, e.target.value as StatusPenempatan)}
                      className="h-8 min-w-0 flex-1 rounded-lg border-0 px-2 sm:flex-none text-[11px] font-bold focus:outline-none focus:ring-2 focus:ring-[#D7263D]/30"
                      style={{ backgroundColor: cfg.bg, color: cfg.clr }}>
                      <option value="AKTIF">Aktif</option>
                      <option value="SELESAI">Selesai</option>
                      <option value="BATAL">Batal</option>
                    </select>
                    </>
                  )}
                  <button type="button" onClick={() => onEdit(p)} disabled={busy} title="Edit" aria-label="Edit"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0EA5E9] disabled:opacity-50">
                    <Pencil size={13} />
                  </button>
                  <button type="button" onClick={() => onHapus(p)} disabled={busy} title="Hapus" aria-label="Hapus"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FEE2E2] text-[#DC2626] disabled:opacity-50">
                    <Trash2 size={13} />
                  </button>
                  </div>
                </div>
                <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:pl-[42px] text-slate-600 dark:text-slate-300">
                  {p.status !== "MENUNGGU" && (
                    <span className="flex min-w-0 items-center gap-1"><UserCheck size={12} className="shrink-0 text-[#D7263D] dark:text-[#F5A3AE]" />
                      <span className={`truncate ${p.guruPembimbing ? "" : "text-slate-400"}`}>{p.guruPembimbing ? namaOrang(p.guruPembimbing.user.nama) : "Belum ada pembimbing"}</span>
                    </span>
                  )}
                  <span className="flex shrink-0 items-center gap-1"><CalendarDays size={12} className="shrink-0 text-[#D97706]" />{fmt(p.status === "MENUNGGU" ? p.createdAt : p.tanggalMulai)}</span>
                  {p.suratKeteranganUrl && (
                    <button type="button" onClick={() => onPeriksa(p)}
                      className="flex shrink-0 items-center gap-1 font-semibold text-[#0EA5E9] underline">
                      <FileText size={12} className="shrink-0" /> Surat
                    </button>
                  )}
                  {p.status === "AKTIF" && (
                    <button type="button" onClick={() => onBatalVerifikasi(p)} disabled={busy}
                      className="flex shrink-0 items-center gap-1 rounded-lg bg-[#FEE2E2] px-2 py-1 font-bold text-[#DC2626] disabled:opacity-50">
                      <Undo2 size={12} className="shrink-0" /> Batalkan verifikasi
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {rows.length === 0 && (
            <p className="py-8 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">Tidak ada penempatan pada filter ini</p>
          )}
        </div>

        {menunggu.length > 0 && (
          <div className="shrink-0 space-y-2 bg-slate-50 px-5 py-3.5 dark:bg-slate-800">
            {tanpaSurat > 0 && (
              <p className="text-xs font-semibold text-[#C2410C] dark:text-[#FDBA74]">{tanpaSurat} siswa belum mengirim surat dan tidak ikut diverifikasi</p>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <select value={guruId} onChange={(e) => setGuruId(e.target.value)} disabled={verifikasi} aria-label="Guru pembimbing"
                className="h-11 min-w-0 flex-1 rounded-xl border-0 bg-white px-3 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#D7263D] dark:bg-slate-700 dark:text-slate-100">
                <option value="">Guru pembimbing: tetapkan nanti</option>
                {guruList.map((g) => <option key={g.id} value={g.id}>{namaOrang(g.user.nama)}</option>)}
              </select>
              <button type="button" onClick={jalankanVerifikasi} disabled={verifikasi || siap.length === 0}
                className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#D7263D] px-4 text-sm font-bold text-white disabled:opacity-50">
                {verifikasi ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} Verifikasi instansi ({siap.length} siswa)
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div></Portal>
  );
}
