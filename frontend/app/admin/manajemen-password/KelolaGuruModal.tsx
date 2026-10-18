"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  GraduationCap, X, Plus, KeyRound, Ban, RotateCcw, School, Loader2,
} from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { Avatar } from "@/components/shared/Avatar";
import { avatarColor } from "@/components/absensi-harian/shared";
import { KelolaKelasModal, type Guru as GuruRef } from "@/components/absensi-harian/KelolaKelasModal";
import type { Kelas } from "@/components/absensi-harian/types";

type MapelItem = { id: string; nama: string };

type GuruRow = {
  id: string;
  nama: string;
  loginId: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  fotoProfil?: string | null;
  guru: {
    id: string;
    nip: string | null;
    noWa: string | null;
    mapelDiampu: MapelItem[];
    kelasWali: { id: string; nama: string }[];
  } | null;
};

function toTitleCase(str: string): string {
  return str.toLowerCase().split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

export function KelolaGuruModal({
  open, kelasList, onClose, onResetPassword, onChanged,
}: {
  open: boolean;
  kelasList: Kelas[];
  onClose: () => void;
  onResetPassword: (target: { id: string; nama: string; loginId?: string; mustChangePassword: boolean }) => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [guruList, setGuruList] = useState<GuruRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [mapelInput, setMapelInput] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [kelolaKelasOpen, setKelolaKelasOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/users/guru", { cache: "no-store" });
      if (res.ok) setGuruList(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (open) load(); }, [open, load]);

  async function tambahMapel(guruId: string) {
    const nama = (mapelInput[guruId] ?? "").trim();
    if (!nama) return;
    setBusyId(guruId);
    try {
      const res = await fetch(`/api/mapel/guru/${guruId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama }),
      });
      if (res.ok) {
        setMapelInput((prev) => ({ ...prev, [guruId]: "" }));
        load();
      } else {
        const d = await res.json().catch(() => null);
        toast.error(d?.message ?? "Gagal menambah mapel", "");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function hapusMapel(guruId: string, mapelId: string) {
    setBusyId(guruId);
    try {
      const res = await fetch(`/api/mapel/guru/${guruId}/${mapelId}`, { method: "DELETE" });
      if (res.ok) load();
      else {
        const d = await res.json().catch(() => null);
        toast.error(d?.message ?? "Gagal menghapus mapel", "");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function toggleAktif(g: GuruRow) {
    const nama = toTitleCase(g.nama);
    if (g.isActive) {
      const ok = await toast.confirm(
        "Nonaktifkan akun guru ini?",
        `Akun ${nama} tidak akan bisa login lagi. Data & riwayat (materi, nilai UKK, bimbingan magang, dsb) tetap tersimpan. Lanjutkan?`,
        "Ya, Nonaktifkan",
      );
      if (!ok) return;
    }
    setBusyId(g.id);
    try {
      const res = await fetch(`/api/users/guru/${g.id}/${g.isActive ? "nonaktifkan" : "aktifkan"}`, { method: "PATCH" });
      const d = await res.json().catch(() => null);
      if (res.ok) {
        toast.success(g.isActive ? "Akun dinonaktifkan" : "Akun diaktifkan kembali", "");
        load();
        onChanged();
      } else {
        toast.error(d?.message ?? "Gagal memproses akun", "");
      }
    } finally {
      setBusyId(null);
    }
  }

  const guruRefList: GuruRef[] = guruList
    .filter((g) => g.guru)
    .map((g) => ({ id: g.guru!.id, user: { id: g.id, nama: toTitleCase(g.nama) } }));

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-60 flex items-end justify-center p-0 sm:items-center sm:p-4">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <motion.div initial={{ opacity: 0, scale: 0.94, y: 24 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: 24 }}
            transition={{ type: "spring", damping: 26, stiffness: 300 }}
            className="relative z-10 flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-3xl">

            <div className="app-sheet-header relative flex shrink-0 items-center gap-3 overflow-hidden bg-[#D7263D] px-6 py-5">
              <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
              <div className="pointer-events-none absolute -bottom-6 right-20 h-16 w-16 rounded-full bg-white/8" />
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <GraduationCap size={18} className="text-white" />
              </div>
              <div className="relative min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/60">Superadmin</p>
                <h2 className="truncate text-base font-extrabold text-white">Kelola Guru</h2>
                <p className="truncate text-[11px] text-white/70">Mapel yang diampu, wali kelas, & status akun</p>
              </div>
              <button onClick={() => setKelolaKelasOpen(true)}
                className="relative flex shrink-0 items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-white/25">
                <School size={13} /> <span className="hidden sm:inline">Atur Wali Kelas</span>
              </button>
              <button onClick={onClose}
                className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25">
                <X size={15} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              {loading ? (
                <div className="space-y-2">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
                  ))}
                </div>
              ) : guruList.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">Belum ada akun guru. Buat lewat tombol &quot;Buat Akun&quot;.</p>
              ) : (
                <div className="space-y-2.5">
                  {guruList.map((g) => {
                    const nama = toTitleCase(g.nama);
                    const busy = busyId === g.id;
                    return (
                      <div key={g.id}
                        className={`relative overflow-hidden rounded-2xl border p-3.5 pl-4 transition-colors ${
                          g.isActive
                            ? "border-slate-100 dark:border-slate-700/50"
                            : "border-[#F6FEE8] bg-[#F6FEE8]/30 dark:border-[#48700B]/30 dark:bg-[#48700B]/5"
                        }`}>
                        <div className={`absolute inset-y-0 left-0 w-1 ${g.isActive ? "bg-[#A1F919]" : "bg-[#A1F919]"}`} />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Avatar src={g.fotoProfil} nama={nama} sizePx={36} fallbackBg={avatarColor(nama)} textClassName="text-[11px] font-extrabold" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{nama}</p>
                              <p className="truncate text-[11px] text-slate-400">
                                {g.loginId ?? "—"}{g.guru?.nip ? ` · NIP ${g.guru.nip}` : ""}
                              </p>
                            </div>
                          </div>
                          <span className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-bold ${
                            g.isActive
                              ? "bg-[#F6FEE8] text-[#5D900F] dark:bg-[#48700B]/20 dark:text-[#A1F919]"
                              : "bg-[#F6FEE8] text-[#5D900F] dark:bg-[#48700B]/20 dark:text-[#A1F919]"
                          }`}>
                            {g.isActive ? "Aktif" : "Nonaktif"}
                          </span>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Mapel:</span>
                          {(g.guru?.mapelDiampu ?? []).map((m) => (
                            <span key={m.id} className="flex items-center gap-1 rounded-lg bg-[#FDECEE] px-2.5 py-1 text-[11px] font-semibold text-[#D7263D] dark:bg-[#000000]/20 dark:text-[#F07A8A]">
                              {m.nama}
                              <button type="button" disabled={busy} onClick={() => hapusMapel(g.id, m.id)}
                                className="rounded-full hover:bg-[#FDECEE] dark:hover:bg-[#A61B2E]/40">
                                <X size={10} />
                              </button>
                            </span>
                          ))}
                          <span className="flex items-center gap-1">
                            <input
                              value={mapelInput[g.id] ?? ""}
                              onChange={(e) => setMapelInput((prev) => ({ ...prev, [g.id]: e.target.value }))}
                              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); tambahMapel(g.id); } }}
                              placeholder="Tambah mapel…"
                              className="w-28 rounded-lg border border-dashed border-slate-300 bg-transparent px-2.5 py-1 text-[11px] font-semibold text-slate-600 focus:outline-none focus:ring-1 focus:ring-[#D7263D] dark:border-slate-600 dark:text-slate-300"
                            />
                            <button type="button" disabled={busy || !(mapelInput[g.id] ?? "").trim()} onClick={() => tambahMapel(g.id)}
                              className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 disabled:opacity-40 dark:bg-slate-700 dark:text-slate-300">
                              <Plus size={11} />
                            </button>
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Wali kelas:</span>
                          {(g.guru?.kelasWali.length ?? 0) === 0 ? (
                            <span className="text-[11px] text-slate-400">Bukan wali kelas</span>
                          ) : (
                            g.guru!.kelasWali.map((k) => (
                              <span key={k.id} className="rounded-lg bg-[#D7263D] px-2.5 py-1 text-[11px] font-semibold text-white">
                                {k.nama}
                              </span>
                            ))
                          )}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-50 pt-2.5 dark:border-slate-800">
                          <button type="button" disabled={!g.loginId}
                            onClick={() => onResetPassword({ id: g.id, nama, loginId: g.loginId ?? undefined, mustChangePassword: g.mustChangePassword })}
                            className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-200 disabled:opacity-40 dark:bg-slate-700 dark:text-slate-300">
                            <KeyRound size={11} /> Reset Password
                          </button>
                          <button type="button" disabled={busy} onClick={() => toggleAktif(g)}
                            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold disabled:opacity-40 ${
                              g.isActive
                                ? "bg-[#F6FEE8] text-[#5D900F] dark:text-[#A1F919] hover:bg-[#F6FEE8] dark:bg-[#48700B]/20"
                                : "bg-[#F6FEE8] text-[#5D900F] dark:text-[#A1F919] hover:bg-[#F6FEE8] dark:bg-[#48700B]/20"
                            }`}>
                            {busy ? <Loader2 size={11} className="animate-spin" /> : g.isActive ? <Ban size={11} /> : <RotateCcw size={11} />}
                            {g.isActive ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>

          {kelolaKelasOpen && (
            <KelolaKelasModal
              kelasList={kelasList}
              guruList={guruRefList}
              onClose={() => setKelolaKelasOpen(false)}
              onSaved={() => { load(); onChanged(); }}
            />
          )}
        </div>
      )}
    </AnimatePresence>
  );
}
