"use client";

import { useState } from "react";
import { Building2 } from "lucide-react";
import type { RekapTempat, SiswaAbsensi } from "@/components/absensi-magang/types";

export const SEMUA_INSTANSI = "semua";

export function gabungSemuaInstansi(rekapAll: RekapTempat[]) {
  const siswa: SiswaAbsensi[] = rekapAll
    .flatMap((r) => r.siswa.map((s) => ({ ...s, tempatMagangId: r.tempatMagangId, namaTempat: r.tempatMagang.namaTempat })))
    .sort((a, b) => Number(a.status !== null) - Number(b.status !== null) || a.nama.localeCompare(b.nama));
  const rekap = rekapAll.reduce(
    (acc, r) => ({ HADIR: acc.HADIR + r.rekap.HADIR, IZIN: acc.IZIN + r.rekap.IZIN, SAKIT: acc.SAKIT + r.rekap.SAKIT, ALPA: acc.ALPA + r.rekap.ALPA, LIBUR: acc.LIBUR + (r.rekap.LIBUR ?? 0) }),
    { HADIR: 0, IZIN: 0, SAKIT: 0, ALPA: 0, LIBUR: 0 },
  );
  return { siswa, rekap, pulangCount: rekapAll.reduce((n, r) => n + r.pulangCount, 0) };
}

export function RingkasanInstansi({ rekapAll, onPilih }: { rekapAll: RekapTempat[]; onPilih: (id: string) => void }) {
  const [hanyaBelum, setHanyaBelum] = useState(false);
  const baris = rekapAll
    .map((r) => {
      const total = r.siswa.length;
      const sudah = r.siswa.filter((x) => x.status !== null).length;
      return { id: r.tempatMagangId, nama: r.tempatMagang.namaTempat, total, sudah, belum: total - sudah };
    })
    .filter((r) => r.total > 0 && (!hanyaBelum || r.belum > 0))
    .sort((a, b) => b.belum - a.belum || a.nama.localeCompare(b.nama));
  const lengkap = rekapAll.filter((r) => r.siswa.length > 0 && r.siswa.every((x) => x.status !== null)).length;

  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm dark:bg-slate-800">
      <div className="flex items-center gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDECEE] text-[#D7263D] dark:bg-[#D7263D]/30 dark:text-[#F5A3AE]"><Building2 size={16} /></span>
        <p className="min-w-0 flex-1 truncate text-sm font-extrabold text-slate-900 dark:text-white">Per Instansi</p>
        <span className="shrink-0 text-[11px] font-bold tabular-nums text-slate-400">{lengkap}/{rekapAll.filter((r) => r.siswa.length > 0).length} lengkap</span>
      </div>
      <div className="mt-3 flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900/60">
        {[false, true].map((v) => (
          <button key={String(v)} type="button" data-keep-style onClick={() => setHanyaBelum(v)}
            className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold ${hanyaBelum === v ? "bg-[#D7263D] text-white" : "text-slate-500 dark:text-slate-400"}`}>
            {v ? "Ada yang belum" : "Semua"}
          </button>
        ))}
      </div>
      <div className="mt-2 max-h-[26rem] space-y-1 overflow-y-auto">
        {baris.length === 0 && <p className="py-6 text-center text-xs font-semibold text-slate-400">Semua instansi sudah lengkap</p>}
        {baris.map((r) => (
          <button key={r.id} type="button" onClick={() => onPilih(r.id)}
            className="w-full rounded-2xl px-2.5 py-2 text-left transition-colors hover:bg-[#FDECEE] dark:hover:bg-slate-700">
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-slate-800 dark:text-slate-100">{r.nama}</p>
              {r.belum > 0
                ? <span className="shrink-0 rounded-md bg-[#D7263D]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#D7263D] dark:bg-[#D7263D]/30 dark:text-[#F5A3AE]">{r.belum} belum</span>
                : <span className="shrink-0 rounded-md bg-[#22A06B]/12 px-1.5 py-0.5 text-[10px] font-bold text-[#15803D] dark:text-[#86EFAC]">Lengkap</span>}
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                <span className="block h-full rounded-full bg-[#2962FF]" style={{ width: `${r.total ? (r.sudah / r.total) * 100 : 0}%` }} />
              </span>
              <span className="shrink-0 text-[10px] font-semibold tabular-nums text-slate-400">{r.sudah}/{r.total}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
