"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { X, FileText, UserCheck, Loader2, MapPin, Phone, Briefcase, User } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { Avatar } from "@/components/shared/Avatar";
import { avatarColorFor, toTitleCase } from "@/components/data-siswa/shared";
import type { PenempatanMagang } from "./types";

type GuruOption = { id: string; user: { id: string; nama: string } };

export function TetapkanGuruModal({ rows, guruList, onClose, onSaved }: {
  rows: PenempatanMagang[]; guruList: GuruOption[]; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const [guruId, setGuruId] = useState("");
  const [saving, setSaving] = useState(false);
  const t = rows[0].tempatMagang;
  const surat = rows.find((r) => r.suratKeteranganUrl);

  async function simpan() {
    if (!guruId) { toast.error("Pilih guru pembimbing", ""); return; }
    setSaving(true);
    try {
      const seen = new Set<string>();
      const reqs: Promise<Response>[] = [];
      for (const r of rows) {
        if (r.status === "MENUNGGU") {
          const key = r.kelompokId ?? r.id;
          if (seen.has(key)) continue;
          seen.add(key);
          reqs.push(fetch(`/api/magang/penempatan/${r.id}/tetapkan-guru`, {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ guruPembimbingId: guruId }),
          }));
        } else if (r.guruPembimbing?.id !== guruId) {
          reqs.push(fetch(`/api/magang/penempatan/${r.id}`, {
            method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ guruPembimbingId: guruId }),
          }));
        }
      }
      const hasil = await Promise.all(reqs);
      const gagal = hasil.find((h) => !h.ok);
      if (!gagal) {
        toast.success("Guru pembimbing ditetapkan", `${rows.length} siswa di ${t.namaTempat} sudah memiliki pembimbing.`);
        onSaved();
        onClose();
      } else {
        const d = await gagal.json().catch(() => null);
        toast.error(d?.message ?? "Gagal menetapkan guru pembimbing", "");
        onSaved();
      }
    } finally {
      setSaving(false);
    }
  }

  const info = [
    { icon: MapPin, label: "Alamat", value: t.alamat },
    { icon: Briefcase, label: "Bidang usaha", value: t.bidangUsaha },
    { icon: User, label: "Pimpinan", value: t.namaPimpinan },
    { icon: Phone, label: "WA usaha", value: t.noWaUsaha },
  ].filter((x) => x.value);

  return (
    <div className="fixed inset-0 z-60 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <motion.div initial={{ opacity: 0, scale: 0.94, y: 24 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: 24 }}
        transition={{ type: "spring", damping: 26, stiffness: 300 }}
        className="relative z-10 flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-3xl">
        <div className="flex shrink-0 items-center gap-3 px-5 pb-3 pt-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FDECEE] text-[#D7263D]"><UserCheck size={20} /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Tetapkan Guru Pembimbing</h2>
            <p className="truncate text-xs text-slate-600 dark:text-slate-300">{t.namaTempat}</p>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDECEE] text-[#D7263D]"><X size={16} /></button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-5">
          <div className="rounded-2xl bg-[#FDECEE] p-3">
            <p className="mb-1.5 text-xs font-bold text-slate-700">Semua siswa di tempat ini ({rows.length}) otomatis memakai guru yang dipilih</p>
            <div className="space-y-1">
              {rows.map((r) => (
                <div key={r.id} className="flex items-center gap-2.5 py-0.5">
                  <Avatar src={r.siswa.user?.fotoProfil} nama={r.siswa.nama ?? r.siswa.user?.nama ?? "—"} sizePx={32} fallbackBg={avatarColorFor(r.siswa.nama ?? r.siswa.user?.nama ?? "—")} textClassName="text-[10px] font-extrabold" />
                  <p className="min-w-0 flex-1 text-sm font-bold text-slate-900">
                  {toTitleCase(r.siswa.nama ?? r.siswa.user?.nama ?? "—")} <span className="font-medium text-slate-600">· {r.siswa.kelas?.nama}</span>
                  {r.guruPembimbing && <span className="font-medium text-slate-600"> · {toTitleCase(r.guruPembimbing.user.nama)}</span>}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {info.length > 0 && (
            <div className="space-y-1.5 rounded-2xl bg-[#FDECEE] p-3">
              {info.map((x) => (
                <p key={x.label} className="flex items-start gap-2 text-xs text-slate-800">
                  <x.icon size={13} className="mt-0.5 shrink-0 text-[#D7263D]" />
                  <span><span className="font-bold">{x.label}:</span> {x.value}</span>
                </p>
              ))}
            </div>
          )}

          {surat?.suratKeteranganUrl && (
            <a href={`/api/uploads${surat.suratKeteranganUrl}`} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-2xl bg-[#FDECEE] p-3 text-xs font-bold text-[#D7263D]">
              <FileText size={14} className="shrink-0" /> <span className="truncate underline">Surat keterangan: {surat.suratKeteranganNama ?? "Lihat berkas"}</span>
            </a>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Guru pembimbing</label>
            <select value={guruId} onChange={(e) => setGuruId(e.target.value)}
              className="h-11 w-full rounded-xl border-0 bg-[#FDECEE] px-4 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#D7263D]">
              <option value="">Pilih guru…</option>
              {guruList.map((g) => <option key={g.id} value={g.id}>{g.user.nama}</option>)}
            </select>
          </div>

          <button onClick={simpan} disabled={saving || !guruId}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D7263D] text-sm font-bold text-white disabled:opacity-50">
            {saving && <Loader2 size={15} className="animate-spin" />}
            {saving ? "Menyimpan..." : "Tetapkan untuk semua siswa"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
