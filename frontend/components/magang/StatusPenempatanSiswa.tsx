"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Building2, CalendarDays, CheckCircle2, ChevronRight, ClipboardCheck, Clock, Eye, FileBarChart, FileText, Loader2, MapPin,
  MessageCircle, Navigation, Phone, Timer, Trophy, Award, Upload, User, UserCheck,
} from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";

import { pesanError } from "./pkl-form-ui";
import { STATUS_PENEMPATAN_CFG, formatAlamat, type PenempatanMagang } from "./types";
import { namaOrang } from "@/lib/nama";

const MAKS_SURAT = 10 * 1024 * 1024;

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
}

const GRADIEN = "linear-gradient(140deg, #A61B2E 0%, #D7263D 50%, #F0566A 100%)";

function hariKe(iso: string) {
  const hari = (d: Date) => {
    const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
    const [y, m, dd] = p.split("-").map(Number);
    return Date.UTC(y, m - 1, dd) / 86400000;
  };
  return Math.floor(hari(new Date()) - hari(new Date(iso))) + 1;
}

function nomorWa(v?: string | null) {
  const d = (v ?? "").replace(/\D/g, "");
  if (!d) return null;
  return d.startsWith("0") ? `62${d.slice(1)}` : d.startsWith("62") ? d : `62${d}`;
}

function InfoPkl({ icon: Icon, label, value, lebar = false }: { icon: typeof MapPin; label: string; value: React.ReactNode; lebar?: boolean }) {
  return (
    <div className={`flex items-start gap-3 rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/70 ${lebar ? "sm:col-span-2" : ""}`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Icon size={16} /></span>
      <div className="min-w-0">
        <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
        <p className="mt-0.5 break-words text-sm font-bold text-slate-800 dark:text-slate-100">{value}</p>
      </div>
    </div>
  );
}

function TileHero({ icon: Icon, label, value }: { icon: typeof MapPin; label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl px-3.5 py-3" style={{ background: "rgba(255,255,255,0.12)" }}>
      <p className="flex items-center gap-1.5 text-[10.5px] font-semibold" style={{ color: "rgba(255,255,255,0.75)" }}><Icon size={12} />{label}</p>
      <p className="mt-1 truncate text-sm font-extrabold" style={{ color: "#FFFFFF" }} title={value}>{value}</p>
    </div>
  );
}

export function StatusPenempatanSiswa({ p, onChanged }: { p: PenempatanMagang; onChanged: () => void }) {
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const t = p.tempatMagang;
  const aktif = p.status === "AKTIF";
  const cfg = STATUS_PENEMPATAN_CFG[p.status];
  const suratPath = p.suratKeteranganUrl ?? null;
  const bisaUnggah = p.status === "MENUNGGU" || aktif;
  const [hilangPath, setHilangPath] = useState<string | null>(null);
  const suratHilang = !!suratPath && hilangPath === suratPath;

  useEffect(() => {
    if (!suratPath || !bisaUnggah) return;
    let batal = false;
    fetch(`/api/uploads${suratPath}`, { method: "HEAD", cache: "no-store" })
      .then((r) => { if (!batal && r.status === 404) setHilangPath(suratPath); })
      .catch(() => {});
    return () => { batal = true; };
  }, [suratPath, bisaUnggah]);

  async function unggah(f?: File) {
    if (!f) return;
    if (f.size === 0) { toast.error("Berkas kosong", "Pilih ulang foto surat instansi."); return; }
    if (f.size > MAKS_SURAT) { toast.error("Berkas terlalu besar", "Ukuran maksimal 10 MB."); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("surat", f);
      const res = await fetch("/api/magang/penempatan/saya/surat", { method: "POST", body: fd });
      if (res.ok) { toast.success("Surat terkirim", "Admin dapat memeriksa suratmu."); onChanged(); }
      else toast.error(pesanError(await res.json().catch(() => null), "Gagal mengunggah surat"), "");
    } finally {
      setSaving(false);
      if (ref.current) ref.current.value = "";
    }
  }

  const alamat = formatAlamat(t);
  const wa = nomorWa(t.noWaUsaha ?? t.kontak);
  const guru = p.guruPembimbing ? namaOrang(p.guruPembimbing.user.nama) : null;
  const hari = aktif ? hariKe(p.tanggalMulai) : 0;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${t.namaTempat} ${alamat}`)}`;
  const suratAda = !!p.suratKeteranganUrl && !suratHilang;

  return (
    <div className="flex flex-col gap-4">
      <div className="relative overflow-hidden rounded-3xl p-5 shadow-[0_18px_40px_-22px_rgba(166,27,46,0.9)] sm:p-6" style={{ background: GRADIEN, color: "#FFFFFF" }}>
        <span className="pointer-events-none absolute -right-14 -top-16 h-52 w-52 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
        <span className="pointer-events-none absolute -bottom-24 -left-10 h-48 w-48 rounded-full" style={{ background: "rgba(255,255,255,0.05)" }} />
        <div className="relative flex items-start gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl" style={{ background: "rgba(255,255,255,0.16)" }}>
            {aktif ? <Building2 size={26} /> : <Clock size={26} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xl font-extrabold leading-tight" style={{ color: "#FFFFFF" }}>{t.namaTempat}</p>
            <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed" style={{ color: "rgba(255,255,255,0.82)" }}>
              <MapPin size={13} className="mt-0.5 shrink-0" />{alamat}
            </p>
          </div>
          <span className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: aktif ? "#16A34A" : "#D97706" }} />{cfg.label}
          </span>
        </div>

        <div className="relative mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <TileHero icon={CalendarDays} label={aktif ? "Mulai PKL" : "Diajukan"} value={fmt(aktif ? p.tanggalMulai : p.createdAt)} />
          <TileHero icon={Timer} label="Berjalan" value={aktif ? (hari > 0 ? `Hari ke-${hari}` : `Mulai ${hari === 0 ? "besok" : `${1 - hari} hari lagi`}`) : "Menunggu verifikasi"} />
          <TileHero icon={UserCheck} label="Guru pembimbing" value={guru ?? "Belum ditetapkan"} />
        </div>

        <div className="relative mt-4 flex flex-wrap gap-2">
          <a href={mapsUrl} target="_blank" rel="noopener noreferrer" data-keep-style
            className="flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-opacity hover:opacity-90" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>
            <Navigation size={14} /> Buka di Maps
          </a>
          {wa && (
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" data-keep-style
              className="flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-opacity hover:opacity-90" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
              <MessageCircle size={14} /> Hubungi Instansi
            </a>
          )}
        </div>
      </div>

      {aktif && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { href: "/siswa/magang/absensi", icon: ClipboardCheck, label: "Absensi PKL" },
            { href: "/siswa/magang/rekap", icon: FileBarChart, label: "Rekap & Laporan" },
            { href: "/siswa/magang/nilai", icon: Trophy, label: "Nilai PKL" },
            { href: "/siswa/magang/sertifikat", icon: Award, label: "Sertifikat" },
          ].map((x) => (
            <Link key={x.href} href={x.href}
              className="group flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] transition-transform hover:-translate-y-0.5 dark:bg-[#1E293B]">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><x.icon size={18} /></span>
              <span className="min-w-0 flex-1 truncate text-sm font-extrabold text-slate-900 dark:text-white">{x.label}</span>
              <ChevronRight size={16} className="shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-[#2962FF]" />
            </Link>
          ))}
        </div>
      )}

      <section className="flex-1 rounded-3xl bg-white p-5 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B]">
        <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-700/60">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Building2 size={16} /></span>
          <h2 className="min-w-0 flex-1 truncate text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">Detail Instansi</h2>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <InfoPkl icon={User} label="Kepala instansi" value={t.namaPimpinan || "-"} />
          <InfoPkl icon={Phone} label="WA instansi" value={t.noWaUsaha ?? t.kontak ?? "-"} />
          <InfoPkl icon={MapPin} label="Alamat" value={alamat} lebar />
        </div>

        <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-700/60">
          <p className="mb-2.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Surat instansi</p>
          {suratAda ? (
            <div className="flex items-center gap-3 rounded-2xl bg-[#2962FF]/[0.07] p-3 dark:bg-[#2962FF]/15">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#A61B2E] shadow-sm dark:bg-slate-800 dark:text-[#F5A3AE]"><FileText size={18} /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{p.suratKeteranganNama ?? "Surat instansi"}</p>
                <p className="flex items-center gap-1 text-[11px] font-semibold text-[#16A34A] dark:text-[#86EFAC]"><CheckCircle2 size={11} /> Terkirim</p>
              </div>
              <a href={`/api/uploads${p.suratKeteranganUrl}`} target="_blank" rel="noopener noreferrer"
                className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-[#A61B2E] shadow-sm hover:bg-slate-50 dark:bg-slate-800 dark:text-[#F5A3AE]">
                <Eye size={14} /> Lihat
              </a>
            </div>
          ) : bisaUnggah ? (
            <div className="rounded-2xl bg-[#2962FF]/[0.07] p-4 dark:bg-[#2962FF]/15">
              <p className="text-xs font-semibold leading-relaxed text-slate-700 dark:text-slate-200">{suratHilang ? "Berkas surat kamu tidak ditemukan di server. Mohon unggah ulang foto surat instansi." : "Bukti surat instansi belum diunggah. Admin baru bisa memverifikasi setelah surat terkirim."}</p>
              <input ref={ref} type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp" className="hidden" onChange={(e) => unggah(e.target.files?.[0])} />
              <button type="button" data-keep-style onClick={() => ref.current?.click()} disabled={saving}
                className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-bold disabled:opacity-50" style={{ background: GRADIEN, color: "#FFFFFF" }}>
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} {suratHilang ? "Unggah ulang surat" : "Unggah surat instansi"}
              </button>
            </div>
          ) : (
            <p className="text-xs font-semibold text-slate-400">Tidak ada surat</p>
          )}
        </div>
      </section>
    </div>
  );
}
