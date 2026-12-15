"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Building2, FileClock, Search, ShieldCheck, X } from "lucide-react";
import { Portal } from "@/components/shared/Portal";
import { Avatar } from "@/components/shared/Avatar";
import { avatarColorFor } from "@/components/data-siswa/shared";
import { namaPendaftar } from "./PendaftarTempatModal";
import type { PendaftaranMagang } from "./types";

export function BelumIsiFormModal({ rows, onClose }: { rows: PendaftaranMagang[]; onClose: () => void }) {
  const [q, setQ] = useState("");
  const grup = useMemo(() => {
    const k = q.trim().toLowerCase();
    const peta = new Map<string, { nama: string; rows: PendaftaranMagang[] }>();
    rows
      .filter((d) => !k || namaPendaftar(d).toLowerCase().includes(k) || (d.siswa?.nis ?? "").includes(k)
        || (d.siswa?.kelas?.nama ?? "").toLowerCase().includes(k) || (d.tempatMagang?.namaTempat ?? "").toLowerCase().includes(k))
      .forEach((d) => {
        const key = d.tempatMagang?.id ?? "-";
        const g = peta.get(key) ?? { nama: d.tempatMagang?.namaTempat ?? "Tanpa instansi", rows: [] };
        g.rows.push(d);
        peta.set(key, g);
      });
    return [...peta.values()].sort((a, b) => a.nama.localeCompare(b.nama, "id", { sensitivity: "base" }));
  }, [rows, q]);

  return (
    <Portal><div data-plain className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <motion.div initial={{ opacity: 0, scale: 0.94, y: 24 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: 24 }}
        transition={{ type: "spring", damping: 26, stiffness: 300 }}
        className="relative z-10 flex max-h-[85dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900">
        <div className="flex shrink-0 items-center gap-3 px-5 pb-3 pt-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: "#E0F2FE", color: "#0EA5E9" }}><FileClock size={18} /></span>
          <h2 className="min-w-0 flex-1 truncate text-base font-extrabold text-slate-900 dark:text-white">Belum Isi Form <span className="font-semibold text-slate-400">({rows.length})</span></h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDECEE] text-[#D7263D] dark:bg-slate-700 dark:text-[#F5A3AE]"><X size={16} /></button>
        </div>
        <div className="shrink-0 px-5 pb-3">
          <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 focus-within:ring-2 focus-within:ring-[#D7263D] dark:bg-slate-800">
            <Search size={14} className="shrink-0 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari siswa, NIS, kelas, instansi…"
              className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100" />
          </label>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-5">
          {grup.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <ShieldCheck size={24} className="text-[#22A06B]" />
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">{q ? "Tidak ada yang cocok" : "Semua siswa terverifikasi sudah mengisi form"}</p>
            </div>
          ) : grup.map((g) => (
            <div key={g.nama}>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-200">
                <Building2 size={13} className="shrink-0 text-[#B45309]" />
                <span className="truncate">{g.nama}</span>
                <span className="font-semibold text-slate-400">({g.rows.length})</span>
              </p>
              <div className="space-y-1.5">
                {g.rows.map((d) => {
                  const nama = namaPendaftar(d);
                  return (
                    <div key={d.id} className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800">
                      <Avatar src={d.siswa?.user?.fotoProfil} nama={nama} sizePx={30} fallbackBg={avatarColorFor(nama)} textClassName="text-[9px] font-extrabold" />
                      <p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{nama}</p>
                      <span className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400">{d.siswa?.kelas?.nama ?? "-"} · {d.siswa?.nis ?? "-"}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </motion.div>
    </div></Portal>
  );
}
