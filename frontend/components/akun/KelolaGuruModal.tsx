"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  GraduationCap, X, Plus, KeyRound, Eye, Ban, RotateCcw, School, Loader2, Search, UserCheck, UserX, Users,
} from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { Avatar } from "@/components/shared/Avatar";
import { avatarColor } from "@/components/absensi-harian/shared";
import { KelolaKelasModal, type Guru as GuruRef } from "@/components/absensi-harian/KelolaKelasModal";
import type { Kelas } from "@/components/absensi-harian/types";
import { namaOrang } from "@/lib/nama";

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

export function KelolaGuruModal({
  open, kelasList, onClose, onResetPassword, onLihatPassword, onChanged,
}: {
  open: boolean;
  kelasList: Kelas[];
  onClose: () => void;
  onResetPassword: (target: { id: string; nama: string; loginId?: string; mustChangePassword: boolean }) => void;
  onLihatPassword: (target: { id: string; nama: string; loginId?: string; mustChangePassword: boolean }) => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [guruList, setGuruList] = useState<GuruRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [mapelInput, setMapelInput] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [kelolaKelasOpen, setKelolaKelasOpen] = useState(false);
  const [cari, setCari] = useState("");
  const [filter, setFilter] = useState<"semua" | "aktif" | "nonaktif" | "wali">("semua");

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
    const nama = namaOrang(g.nama);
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
    .map((g) => ({ id: g.guru!.id, user: { id: g.id, nama: namaOrang(g.nama) } }));

  const jumlahAktif = guruList.filter((g) => g.isActive).length;
  const jumlahWali = guruList.filter((g) => (g.guru?.kelasWali.length ?? 0) > 0).length;
  const q = cari.trim().toLowerCase();
  const tampil = guruList
    .filter((g) => (filter === "aktif" ? g.isActive : filter === "nonaktif" ? !g.isActive : filter === "wali" ? (g.guru?.kelasWali.length ?? 0) > 0 : true))
    .filter((g) => !q || [g.nama, g.loginId ?? "", g.guru?.nip ?? "", ...(g.guru?.mapelDiampu ?? []).map((m) => m.nama)].some((v) => v.toLowerCase().includes(q)));

  const statistik = [
    { label: "Total", nilai: guruList.length, ikon: Users },
    { label: "Aktif", nilai: jumlahAktif, ikon: UserCheck },
    { label: "Nonaktif", nilai: guruList.length - jumlahAktif, ikon: UserX },
    { label: "Wali kelas", nilai: jumlahWali, ikon: School },
  ];
  const pilihanFilter = [
    { key: "semua", label: "Semua" },
    { key: "aktif", label: "Aktif" },
    { key: "nonaktif", label: "Nonaktif" },
    { key: "wali", label: "Wali kelas" },
  ] as const;

  return (
    <AnimatePresence>
      {open && (
        <div data-plain className="fixed inset-0 z-60 flex items-end justify-center p-0 sm:items-center sm:p-4">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose} className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" />
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
            transition={{ type: "spring", damping: 26, stiffness: 320 }}
            className="relative z-10 flex h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-t-[28px] bg-slate-100 shadow-2xl dark:bg-slate-900 sm:h-[88dvh] sm:rounded-[28px]">

            <div className="relative shrink-0 overflow-hidden px-5 pb-4 pt-4 sm:px-6" style={{ background: "linear-gradient(140deg, #A61B2E 0%, #D7263D 50%, #F0566A 100%)", color: "#FFFFFF" }}>
              <span className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
              <span className="pointer-events-none absolute -bottom-20 left-1/3 h-40 w-40 rounded-full" style={{ background: "rgba(255,255,255,0.05)" }} />
              <div className="relative flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: "rgba(255,255,255,0.16)" }}><GraduationCap size={20} /></span>
                <h2 className="min-w-0 flex-1 truncate text-lg font-extrabold" style={{ color: "#FFFFFF" }}>Kelola Guru</h2>
                <button type="button" data-keep-style onClick={() => setKelolaKelasOpen(true)}
                  className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-opacity hover:opacity-90" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>
                  <School size={14} /> <span className="hidden sm:inline">Atur Wali Kelas</span>
                </button>
                <button type="button" data-keep-style onClick={onClose} aria-label="Tutup"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
                  <X size={17} />
                </button>
              </div>

              <div className="relative mt-3.5 grid grid-cols-4 gap-2">
                {statistik.map((s) => (
                  <div key={s.label} className="flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2" style={{ background: "rgba(255,255,255,0.12)" }}>
                    <p className="flex items-center gap-1 text-[10.5px] font-semibold" style={{ color: "rgba(255,255,255,0.75)" }}><s.ikon size={11} />{s.label}</p>
                    <p className="text-lg font-black leading-none tabular-nums" style={{ color: "#FFFFFF" }}>{loading ? "–" : s.nilai}</p>
                  </div>
                ))}
              </div>

              <div className="relative mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative min-w-0 flex-1">
                  <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "rgba(255,255,255,0.75)" }} />
                  <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama, ID login, NIP, atau mapel..."
                    className="h-10 w-full rounded-xl border-0 pl-10 pr-3 text-sm font-semibold outline-none placeholder:text-white/70 focus:ring-2 focus:ring-white/40"
                    style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }} />
                </div>
                <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
                  {pilihanFilter.map((f) => (
                    <button key={f.key} type="button" data-keep-style onClick={() => setFilter(f.key)}
                      className="h-9 shrink-0 rounded-xl px-3.5 text-xs font-bold transition-colors"
                      style={filter === f.key ? { background: "rgba(255,255,255,0.96)", color: "#A61B2E" } : { background: "rgba(255,255,255,0.14)", color: "#FFFFFF" }}>
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col p-4">
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl bg-white shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B]">
                <div className="min-h-0 flex-1 overflow-auto">
                  <table className="w-full min-w-[56rem] border-separate border-spacing-0 text-left">
                    <thead className="sticky top-0 z-10 bg-white dark:bg-[#1E293B]">
                      <tr className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
                        <th className="border-b border-slate-100 px-4 py-3 dark:border-slate-700/60">Guru</th>
                        <th className="border-b border-slate-100 px-3 py-3 dark:border-slate-700/60">Status</th>
                        <th className="border-b border-slate-100 px-3 py-3 dark:border-slate-700/60">Mapel diampu</th>
                        <th className="border-b border-slate-100 px-3 py-3 dark:border-slate-700/60">Wali kelas</th>
                        <th className="border-b border-slate-100 px-4 py-3 text-right dark:border-slate-700/60">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading ? (
                        Array.from({ length: 6 }).map((_, i) => (
                          <tr key={i}><td colSpan={5} className="px-4 py-2"><div className="h-11 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" /></td></tr>
                        ))
                      ) : tampil.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-14 text-center">
                            <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><GraduationCap size={24} /></span>
                            <p className="text-sm font-extrabold text-slate-900 dark:text-white">{guruList.length === 0 ? "Belum ada akun guru" : "Tidak ada guru yang cocok"}</p>
                          </td>
                        </tr>
                      ) : tampil.map((g) => {
                        const nama = namaOrang(g.nama);
                        const busy = busyId === g.id;
                        const mapel = g.guru?.mapelDiampu ?? [];
                        const wali = g.guru?.kelasWali ?? [];
                        const target = { id: g.id, nama, loginId: g.loginId ?? undefined, mustChangePassword: g.mustChangePassword };
                        return (
                          <tr key={g.id} className={`align-middle transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${g.isActive ? "" : "opacity-60"}`}>
                            <td className="border-b border-slate-100 px-4 py-2.5 dark:border-slate-700/60">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <div className={g.isActive ? "" : "grayscale"}>
                                  <Avatar src={g.fotoProfil} nama={nama} sizePx={34} fallbackBg={avatarColor(nama)} textClassName="text-[10px] font-extrabold" />
                                </div>
                                <div className="min-w-0">
                                  <p className="max-w-[14rem] truncate text-[13px] font-extrabold text-slate-900 dark:text-white" title={nama}>{nama}</p>
                                  <p className="max-w-[14rem] truncate text-[11px] font-semibold text-slate-400">{g.loginId ?? "—"}{g.guru?.nip ? ` · NIP ${g.guru.nip}` : ""}</p>
                                </div>
                              </div>
                            </td>
                            <td className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-700/60">
                              <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-bold ${
                                g.isActive ? "bg-[#16A34A]/10 text-[#15803D] dark:bg-[#16A34A]/20 dark:text-[#86EFAC]" : "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300"
                              }`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${g.isActive ? "bg-[#16A34A]" : "bg-slate-400"}`} />
                                {g.isActive ? "Aktif" : "Nonaktif"}
                              </span>
                            </td>
                            <td className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-700/60">
                              <div className="flex max-w-[22rem] flex-wrap items-center gap-1">
                                {mapel.map((m) => (
                                  <span key={m.id} className="flex items-center gap-0.5 rounded-md bg-[#2962FF]/10 py-0.5 pl-2 pr-0.5 text-[11px] font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
                                    {m.nama}
                                    <button type="button" disabled={busy} onClick={() => hapusMapel(g.id, m.id)} aria-label={`Hapus ${m.nama}`}
                                      className="flex h-4 w-4 items-center justify-center rounded opacity-60 hover:bg-[#2962FF]/20 hover:opacity-100 disabled:opacity-30">
                                      <X size={10} />
                                    </button>
                                  </span>
                                ))}
                                <span className="flex items-center rounded-md bg-slate-50 pr-0.5 dark:bg-slate-800">
                                  <input
                                    value={mapelInput[g.id] ?? ""}
                                    onChange={(e) => setMapelInput((prev) => ({ ...prev, [g.id]: e.target.value }))}
                                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); tambahMapel(g.id); } }}
                                    placeholder="Tambah"
                                    className="h-6 w-20 border-0 bg-transparent px-2 text-[11px] font-semibold text-slate-700 outline-none placeholder:text-slate-400 dark:text-slate-200"
                                  />
                                  <button type="button" disabled={busy || !(mapelInput[g.id] ?? "").trim()} onClick={() => tambahMapel(g.id)} aria-label="Tambah mapel"
                                    className="flex h-5 w-5 items-center justify-center rounded bg-[#D7263D] text-white disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-700">
                                    {busy ? <Loader2 size={10} className="animate-spin" /> : <Plus size={11} />}
                                  </button>
                                </span>
                              </div>
                            </td>
                            <td className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-700/60">
                              {wali.length === 0 ? (
                                <span className="text-[11px] font-semibold text-slate-300 dark:text-slate-600">—</span>
                              ) : (
                                <div className="flex flex-wrap gap-1">
                                  {wali.map((k) => (
                                    <span key={k.id} className="whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-bold" style={{ background: "#D7263D", color: "#FFFFFF" }}>{k.nama}</span>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="border-b border-slate-100 px-4 py-2.5 dark:border-slate-700/60">
                              <div className="flex items-center justify-end gap-1">
                                <button type="button" title="Lihat password" aria-label="Lihat password" onClick={() => onLihatPassword(target)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2962FF]/10 text-[#1745B0] hover:bg-[#2962FF]/20 dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
                                  <Eye size={14} />
                                </button>
                                <button type="button" title="Reset password" aria-label="Reset password" disabled={!g.loginId} onClick={() => onResetPassword(target)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2962FF]/10 text-[#1745B0] hover:bg-[#2962FF]/20 disabled:opacity-40 dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
                                  <KeyRound size={14} />
                                </button>
                                <button type="button" title={g.isActive ? "Nonaktifkan" : "Aktifkan"} aria-label={g.isActive ? "Nonaktifkan" : "Aktifkan"} disabled={busy} onClick={() => toggleAktif(g)}
                                  className={`flex h-8 w-8 items-center justify-center rounded-lg disabled:opacity-40 ${
                                    g.isActive
                                      ? "bg-[#DC2626]/10 text-[#B91C1C] hover:bg-[#DC2626]/15 dark:bg-[#DC2626]/20 dark:text-[#FCA5A5]"
                                      : "bg-[#16A34A]/10 text-[#15803D] hover:bg-[#16A34A]/15 dark:bg-[#16A34A]/20 dark:text-[#86EFAC]"
                                  }`}>
                                  {busy ? <Loader2 size={14} className="animate-spin" /> : g.isActive ? <Ban size={14} /> : <RotateCcw size={14} />}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {!loading && (
                  <div className="shrink-0 border-t border-slate-100 px-4 py-2.5 text-[11px] font-semibold text-slate-400 dark:border-slate-700/60">
                    Menampilkan {tampil.length} dari {guruList.length} guru
                  </div>
                )}
              </div>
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
