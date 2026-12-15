"use client";

import { Eye, KeyRound, UserCheck } from "lucide-react";
import { Avatar } from "@/components/shared/Avatar";
import { namaOrang } from "@/lib/nama";

export type WaliKelasInfo = {
  id: string;
  nama: string;
  fotoProfil?: string | null;
  mustChangePassword?: boolean;
};

export function WaliKelasBaris({ wali, kelasNama, onLihat, onReset }: {
  wali: WaliKelasInfo | null;
  kelasNama?: string;
  onLihat?: () => void;
  onReset?: () => void;
}) {
  if (!wali) {
    return (
      <div className="mx-4 mb-3 flex items-center gap-3 rounded-2xl bg-slate-50 px-3.5 py-3 dark:bg-slate-900/50">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-200/70 text-slate-400 dark:bg-slate-700 dark:text-slate-500">
          <UserCheck size={16} />
        </span>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {kelasNama ? `${kelasNama} belum punya wali kelas` : "Belum ada wali kelas"}
        </p>
      </div>
    );
  }
  const nama = namaOrang(wali.nama);
  return (
    <div className="mx-4 mb-3 flex items-center gap-3 rounded-2xl bg-[#2962FF]/[0.07] px-3.5 py-2.5 dark:bg-[#2962FF]/15">
      <Avatar src={wali.fotoProfil} nama={nama} sizePx={38} fallbackBg="#D7263D" textClassName="text-xs font-bold" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[#A61B2E] dark:text-[#F5A3AE]">
          <UserCheck size={11} /> Wali Kelas
        </p>
        <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">{nama}</p>
      </div>
      {typeof wali.mustChangePassword === "boolean" && (
        <span className={`hidden shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-bold sm:inline-flex ${wali.mustChangePassword
          ? "bg-[#DC2626]/10 text-[#B91C1C] dark:bg-[#DC2626]/20 dark:text-[#FCA5A5]"
          : "bg-[#22A06B]/12 text-[#15803D] dark:bg-[#22A06B]/20 dark:text-[#86EFAC]"}`}>
          {wali.mustChangePassword ? "Belum ganti password" : "Sudah ganti password"}
        </span>
      )}
      {onLihat && (
        <button type="button" data-keep-style onClick={onLihat} title="Lihat password wali kelas" aria-label="Lihat password wali kelas"
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-[#D7263D] shadow-sm dark:bg-slate-800 dark:text-[#F5A3AE]">
          <Eye size={13} /><span className="hidden sm:inline">Lihat</span>
        </button>
      )}
      {onReset && (
        <button type="button" data-keep-style onClick={onReset} title="Reset password wali kelas" aria-label="Reset password wali kelas"
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#D7263D] px-3 text-xs font-bold text-white shadow-sm">
          <KeyRound size={13} /><span className="hidden sm:inline">Reset</span>
        </button>
      )}
    </div>
  );
}
