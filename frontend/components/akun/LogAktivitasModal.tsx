"use client";

import { tglDMY } from "@/lib/tanggal";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { TanggalDMY } from "@/components/shared/TanggalDMY";
import { ChevronLeft, ChevronRight, History, Loader2, MonitorSmartphone, Search, ShieldAlert, UserCog, X } from "lucide-react";

const GRADIEN = "linear-gradient(135deg, #A61B2E 0%, #D7263D 45%, #F0566A 100%)";

type Log = {
  id: string; userId: string | null; nama: string; role: string; loginId: string | null; diwakiliOleh: string | null;
  aksi: string; modul: string; metode: string; path: string; status: number; ip: string | null; perangkat: string | null; createdAt: string;
};
type Hasil = { total: number; halaman: number; jumlahHalaman: number; modul: { key: string; label: string }[]; data: Log[] };

const WARNA_ROLE: Record<string, string> = {
  ADMIN: "bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]",
  GURU: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  SISWA: "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300",
  TAMU: "bg-[#D97706]/12 text-[#C2410C] dark:bg-[#D97706]/20 dark:text-[#FDBA74]",
};

const IP_LOKAL = /^(127\.|::1$|localhost)/;

function jam(iso: string) {
  return new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: "Asia/Jakarta" });
}

function hari(iso: string) {
  return tglDMY(iso, { hari: "long" });
}

export function LogAktivitasModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [cari, setCari] = useState("");
  const [cariAktif, setCariAktif] = useState("");
  const [role, setRole] = useState("");
  const [modul, setModul] = useState("");
  const [dari, setDari] = useState("");
  const [sampai, setSampai] = useState("");
  const [gagal, setGagal] = useState(false);
  const [halaman, setHalaman] = useState(1);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState("");

  useEffect(() => {
    const t = setTimeout(() => { setCariAktif(cari); setHalaman(1); }, 350);
    return () => clearTimeout(t);
  }, [cari]);

  useEffect(() => {
    if (!open) return;
    const tutup = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", tutup);
    return () => window.removeEventListener("keydown", tutup);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let batal = false;
    const p = new URLSearchParams({ halaman: String(halaman) });
    if (cariAktif.trim()) p.set("cari", cariAktif.trim());
    if (role) p.set("role", role);
    if (modul) p.set("modul", modul);
    if (dari) p.set("dari", dari);
    if (sampai) p.set("sampai", sampai);
    if (gagal) p.set("gagal", "1");
    queueMicrotask(() => { if (!batal) { setMemuat(true); setGalat(""); } });
    fetch(`/api/log-aktivitas?${p}`, { cache: "no-store" })
      .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => null) }))
      .then(({ ok, d }) => { if (!batal) { if (ok) setHasil(d as Hasil); else setGalat(typeof d?.message === "string" ? d.message : "Gagal memuat log"); } })
      .catch(() => { if (!batal) setGalat("Server tidak dapat dijangkau"); })
      .finally(() => { if (!batal) setMemuat(false); });
    return () => { batal = true; };
  }, [open, halaman, cariAktif, role, modul, dari, sampai, gagal]);

  const grup = useMemo(() => {
    const g: { hari: string; data: Log[] }[] = [];
    for (const l of hasil?.data ?? []) {
      const h = hari(l.createdAt);
      if (g[g.length - 1]?.hari !== h) g.push({ hari: h, data: [] });
      g[g.length - 1].data.push(l);
    }
    return g;
  }, [hasil]);

  if (!open || typeof document === "undefined") return null;

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setHalaman(1); };
  const PILIH = "min-w-0 rounded-xl bg-slate-100 px-3 py-2.5 text-[12px] font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-900/60 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark]";

  return createPortal(
    <div className="fixed inset-0 z-70 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl dark:bg-slate-800 sm:rounded-3xl">
        <div className="app-sheet-header flex shrink-0 items-center gap-3 px-5 py-4" style={{ background: GRADIEN, color: "#FFFFFF" }}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)" }}><History size={17} /></span>
          <p className="min-w-0 flex-1 truncate text-[15px] font-extrabold" style={{ color: "#FFFFFF" }}>Log Aktivitas</p>
          {hasil && <span className="hidden shrink-0 rounded-full px-3 py-1 text-[11px] font-bold sm:inline" style={{ background: "rgba(255,255,255,0.16)" }}>{hasil.total.toLocaleString("id-ID")} catatan</span>}
          <button type="button" data-keep-style onClick={onClose} aria-label="Tutup"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}><X size={16} /></button>
        </div>

        <div className="shrink-0 space-y-2 bg-slate-50 p-3 dark:bg-slate-900/40 sm:p-4">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama, aksi, atau ID login..."
              className="w-full rounded-xl bg-white py-2.5 pl-9 pr-3 text-xs text-slate-700 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-800 dark:text-slate-200" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <select value={role} onChange={(e) => reset(setRole)(e.target.value)} aria-label="Peran" className={PILIH}>
              <option value="">Semua peran</option>
              <option value="ADMIN">Admin</option>
              <option value="GURU">Guru</option>
              <option value="SISWA">Siswa</option>
              <option value="TAMU">Belum masuk</option>
            </select>
            <select value={modul} onChange={(e) => reset(setModul)(e.target.value)} aria-label="Modul" className={PILIH}>
              <option value="">Semua modul</option>
              {hasil?.modul.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
            </select>
            <TanggalDMY value={dari} onChange={(v) => reset(setDari)(v)} ariaLabel="Dari tanggal" />
            <TanggalDMY value={sampai} min={dari || undefined} onChange={(v) => reset(setSampai)(v)} ariaLabel="Sampai tanggal" />
            <label className="col-span-2 flex cursor-pointer items-center gap-2 rounded-xl bg-slate-100 px-3 py-2.5 text-[11.5px] font-bold text-slate-600 dark:bg-slate-900/60 dark:text-slate-300 sm:col-span-1">
              <input type="checkbox" checked={gagal} onChange={(e) => reset(setGagal)(e.target.checked)} className="h-3.5 w-3.5 accent-[#2962FF]" />
              Hanya gagal
            </label>
          </div>
        </div>

        <div className="relative min-h-0 flex-1 overflow-y-auto px-3 pb-3 sm:px-4">
          {galat ? (
            <p className="py-16 text-center text-sm font-semibold text-slate-500">{galat}</p>
          ) : !hasil ? (
            <div className="flex justify-center py-16"><Loader2 className="animate-spin text-[#2962FF]" /></div>
          ) : hasil.data.length === 0 ? (
            <p className="py-16 text-center text-sm font-semibold text-slate-500 dark:text-slate-400">Tidak ada aktivitas</p>
          ) : (
            grup.map((g) => (
              <div key={g.hari}>
                <p className="sticky top-0 z-10 bg-white py-2.5 text-[11px] font-extrabold uppercase tracking-wide text-[#A61B2E] dark:bg-slate-800 dark:text-[#F5A3AE]">{g.hari}</p>
                <div className="space-y-1.5">
                  {g.data.map((l) => {
                    const gagalAksi = l.status >= 400;
                    return (
                      <div key={l.id} className={`flex items-start gap-3 rounded-2xl px-3 py-2.5 ${gagalAksi ? "bg-[#D97706]/8 dark:bg-[#D97706]/10" : "bg-slate-50 dark:bg-slate-900/40"}`}>
                        <span className="w-14 shrink-0 pt-0.5 text-[11px] font-bold tabular-nums text-slate-400">{jam(l.createdAt)}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-[12.5px] font-extrabold text-slate-800 dark:text-slate-100">{l.nama}</p>
                            <span className={`rounded-full px-1.5 py-px text-[9.5px] font-bold ${WARNA_ROLE[l.role] ?? WARNA_ROLE.SISWA}`}>{l.role === "TAMU" ? "Belum masuk" : l.role.charAt(0) + l.role.slice(1).toLowerCase()}</span>
                            {gagalAksi && <span className="inline-flex items-center gap-1 rounded-full bg-[#D97706]/15 px-1.5 py-px text-[9.5px] font-bold text-[#C2410C] dark:text-[#FDBA74]"><ShieldAlert size={9} /> Gagal {l.status}</span>}
                          </div>
                          <p className="mt-0.5 text-[12px] font-semibold text-slate-600 dark:text-slate-300">{l.aksi}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] font-medium text-slate-400">
                            {l.diwakiliOleh && <span className="inline-flex items-center gap-1 text-[#A61B2E] dark:text-[#F5A3AE]"><UserCog size={10} /> oleh {l.diwakiliOleh}</span>}
                            {l.perangkat && <span className="inline-flex items-center gap-1"><MonitorSmartphone size={10} /> {l.perangkat}</span>}
                            {l.ip && !IP_LOKAL.test(l.ip) && <span className="tabular-nums">IP {l.ip}</span>}
                            <span className="hidden truncate font-mono sm:inline">{l.metode} /{l.path}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
          {memuat && hasil && <div className="pointer-events-none absolute inset-0 flex items-start justify-center bg-white/40 pt-20 dark:bg-slate-800/40"><Loader2 className="animate-spin text-[#2962FF]" /></div>}
        </div>

        {hasil && hasil.jumlahHalaman > 1 && (
          <div className="flex shrink-0 items-center justify-between gap-2 bg-slate-50 px-4 py-3 dark:bg-slate-900/40">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Halaman {hasil.halaman} dari {hasil.jumlahHalaman}</span>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setHalaman((h) => Math.max(1, h - 1))} disabled={halaman <= 1} aria-label="Sebelumnya"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-500 disabled:opacity-30 dark:bg-slate-800"><ChevronLeft size={15} /></button>
              <button type="button" onClick={() => setHalaman((h) => Math.min(hasil.jumlahHalaman, h + 1))} disabled={halaman >= hasil.jumlahHalaman} aria-label="Berikutnya"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-500 disabled:opacity-30 dark:bg-slate-800"><ChevronRight size={15} /></button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
