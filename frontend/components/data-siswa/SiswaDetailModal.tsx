"use client";

import { useEffect } from "react";
import { motion } from "framer-motion";
import {
  CalendarDays, User, GraduationCap, BookOpen, Phone, UserCheck, Users, Pencil, X, MapPin, CheckCircle2, Hash, KeyRound,
  Eye, Trash2, Lock, IdCard, ShieldCheck, AlertCircle, MessageCircle, School, type LucideIcon,
} from "lucide-react";
import { type SiswaCardData, getNama, kelasShort, formatTempatTanggalLahir, formatAlamatLengkap, completeness, missingFields, waLink } from "./shared";
import { ZoomAvatar as Avatar } from "./ZoomAvatar";
import { ProgressRing } from "./ProgressRing";
import { useSheetHeader } from "@/components/app/AppUI";
import { AppSheet } from "@/components/app/AppSheet";
import { namaSiswa, namaOrang } from "@/lib/nama";

const GRADIEN = "linear-gradient(140deg, #A61B2E 0%, #D7263D 50%, #F0566A 100%)";

type Baris = { icon: LucideIcon; label: string; value: string | null | undefined; href?: string | null; lebar?: boolean };

function Bagian({ ikon: Ikon, judul, aksi, children, className = "" }: { ikon: LucideIcon; judul: string; aksi?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl bg-white p-4 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)] dark:bg-[#1E293B] ${className}`}>
      <div className="mb-3 flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-700/60">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"><Ikon size={15} /></span>
        <h3 className="min-w-0 flex-1 truncate text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">{judul}</h3>
        {aksi}
      </div>
      {children}
    </section>
  );
}

function Info({ icon: Icon, label, value, href, lebar }: Baris) {
  return (
    <div className={`flex items-start gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70 ${lebar ? "col-span-3" : ""}`}>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#A61B2E] shadow-sm dark:bg-slate-700 dark:text-[#F5A3AE]"><Icon size={13} /></span>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
        {href && value ? (
          <a href={href} target="_blank" rel="noopener noreferrer" title="Kirim pesan WhatsApp"
            className="inline-flex items-center gap-1.5 break-words text-[13px] font-bold text-[#A61B2E] hover:underline dark:text-[#F5A3AE]">
            {value} <MessageCircle size={13} />
          </a>
        ) : (
          <p className={`break-words text-[13px] font-bold leading-snug ${value ? "text-slate-800 dark:text-slate-100" : "text-slate-300 dark:text-slate-600"}`}>{value || "Belum diisi"}</p>
        )}
      </div>
    </div>
  );
}

function TileHero({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl px-3.5 py-2.5" style={{ background: "rgba(255,255,255,0.12)" }}>
      <p className="flex items-center gap-1.5 text-[10.5px] font-semibold" style={{ color: "rgba(255,255,255,0.75)" }}><Icon size={12} />{label}</p>
      <div className="mt-1" style={{ color: "#FFFFFF" }}>{children}</div>
    </div>
  );
}

function TombolAksi({ icon: Icon, label, onClick, nada = "ungu" }: { icon: LucideIcon; label: string; onClick: () => void; nada?: "ungu" | "merah" }) {
  return (
    <button type="button" onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-bold transition-colors ${
        nada === "merah"
          ? "bg-[#DC2626]/[0.07] text-[#B91C1C] hover:bg-[#DC2626]/[0.12] dark:bg-[#DC2626]/15 dark:text-[#FCA5A5]"
          : "bg-slate-50 text-slate-700 hover:bg-[#2962FF]/10 hover:text-[#1745B0] dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-[#2962FF]/20"
      }`}>
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${nada === "merah" ? "bg-white text-[#DC2626] dark:bg-slate-800" : "bg-white text-[#A61B2E] shadow-sm dark:bg-slate-700 dark:text-[#F5A3AE]"}`}><Icon size={14} /></span>
      {label}
    </button>
  );
}

export function SiswaDetailModal({ siswa, onEdit, onResetPassword, onLihatPassword, onImpersonate, onKeluarkan, onClose }: {
  siswa: SiswaCardData; onEdit?: () => void; onResetPassword?: () => void; onLihatPassword?: () => void; onImpersonate?: () => void; onKeluarkan?: () => void; onClose: () => void;
}) {
  const h = useSheetHeader("#D7263D");
  const displayNama = namaSiswa(getNama(siswa));
  const tempatTanggal = formatTempatTanggalLahir(siswa.tempatLahir, siswa.tanggalLahir);
  const waliKelas = siswa.kelas.waliKelasGuru?.user.nama ? namaOrang(siswa.kelas.waliKelasGuru.user.nama) : null;
  const alamatLengkap = formatAlamatLengkap(siswa);
  const pct = completeness(siswa);
  const missing = missingFields(siswa);
  const sudahGanti = siswa.user ? siswa.user.mustChangePassword === false : null;
  const labelPassword = sudahGanti === null ? "Belum ada akun" : sudahGanti ? "Sudah diganti" : "Masih NIS";
  const akun = !!siswa.user;

  const pribadi: Baris[] = [
    { icon: CalendarDays, label: "Tempat, tanggal lahir", value: tempatTanggal },
    { icon: User, label: "Jenis kelamin", value: siswa.jenisKelamin },
    { icon: Phone, label: "No. HP", value: siswa.noHp, href: waLink(siswa.noHp) },
    { icon: MapPin, label: "Alamat", value: alamatLengkap, lebar: true },
  ];
  const sekolah: Baris[] = [
    { icon: Hash, label: "NIS", value: siswa.nis },
    { icon: GraduationCap, label: "Kelas", value: kelasShort(siswa.kelas.nama) },
    { icon: BookOpen, label: "Jurusan", value: siswa.jurusan },
    { icon: CalendarDays, label: "Angkatan", value: siswa.angkatan ? String(siswa.angkatan) : null },
    { icon: UserCheck, label: "Wali kelas", value: waliKelas },
    { icon: Users, label: "Nama orang tua", value: siswa.namaOrtu },
  ];

  useEffect(() => {
    if (h.app) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [h.app, onClose]);

  if (h.app as boolean) {
    const aksiApp = [
      onEdit && { icon: Pencil, label: "Edit", onClick: onEdit, utama: true },
      onLihatPassword && akun && { icon: Lock, label: "Password", onClick: onLihatPassword },
      onResetPassword && akun && { icon: KeyRound, label: "Reset", onClick: onResetPassword },
      onImpersonate && akun && { icon: Eye, label: "Pantau", onClick: onImpersonate },
      onKeluarkan && { icon: Trash2, label: "Keluarkan", onClick: onKeluarkan, merah: true },
    ].filter(Boolean) as { icon: LucideIcon; label: string; onClick: () => void; utama?: boolean; merah?: boolean }[];

    const barisApp = (r: Baris) => (
      <div key={r.label} className="flex items-start gap-3 px-3.5 py-2.5">
        <r.icon size={14} className="mt-0.5 shrink-0 text-[#A61B2E] dark:text-[#F5A3AE]" />
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">{r.label}</p>
          {r.href && r.value ? (
            <a href={r.href} target="_blank" rel="noopener noreferrer" className="break-words text-[13px] font-bold text-[#A61B2E] underline dark:text-[#F5A3AE]">{r.value}</a>
          ) : (
            <p className={`break-words text-[13px] font-bold ${r.value ? "text-slate-900 dark:text-white" : "text-slate-300 dark:text-slate-600"}`}>{r.value || "Belum diisi"}</p>
          )}
        </div>
      </div>
    );

    return (
      <AppSheet open onClose={onClose} title={displayNama}>
        <div className="relative overflow-hidden rounded-3xl p-4" style={{ background: GRADIEN, color: "#FFFFFF" }}>
          <span className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
          <div className="relative flex items-center gap-3">
            <div className="rounded-2xl p-0.5" style={{ background: "rgba(255,255,255,0.25)" }}>
              <Avatar src={siswa.user?.fotoProfil} nama={displayNama} sizePx={52} fallbackBg="rgba(255,255,255,0.22)" textClassName="text-base font-extrabold" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap gap-1.5">
                <span className="rounded-lg px-2 py-0.5 text-[10.5px] font-bold" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>{kelasShort(siswa.kelas.nama)}</span>
                <span className="rounded-lg px-2 py-0.5 text-[10.5px] font-bold" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>NIS {siswa.nis}</span>
              </div>
              <p className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold" style={{ color: "rgba(255,255,255,0.85)" }}><KeyRound size={11} />Password {labelPassword.toLowerCase()}</p>
            </div>
          </div>
          <div className="relative mt-3.5">
            <div className="flex items-center justify-between text-[11px] font-semibold" style={{ color: "rgba(255,255,255,0.85)" }}>
              <span>Kelengkapan data</span><span className="font-extrabold" style={{ color: "#FFFFFF" }}>{pct}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full" style={{ background: "rgba(255,255,255,0.18)" }}>
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "#FFFFFF" }} />
            </div>
          </div>
        </div>

        {missing.length > 0 && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl bg-[#2962FF]/[0.07] px-3.5 py-2.5 dark:bg-[#2962FF]/15">
            <AlertCircle size={13} className="mt-0.5 shrink-0 text-[#A61B2E] dark:text-[#F5A3AE]" />
            <p className="text-[11.5px] font-semibold text-slate-700 dark:text-slate-200">Belum lengkap: {missing.map((m) => m.label).join(", ")}</p>
          </div>
        )}

        <p className="mb-1.5 mt-4 px-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Data Pribadi</p>
        <div className="divide-y divide-slate-100 rounded-2xl bg-white shadow-[0_6px_18px_-12px_rgba(166,27,46,0.45)] dark:divide-slate-700/60 dark:bg-[#1E293B]">
          {pribadi.map(barisApp)}
        </div>

        <p className="mb-1.5 mt-4 px-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Data Sekolah</p>
        <div className="divide-y divide-slate-100 rounded-2xl bg-white shadow-[0_6px_18px_-12px_rgba(166,27,46,0.45)] dark:divide-slate-700/60 dark:bg-[#1E293B]">
          {sekolah.filter((r) => r.label !== "NIS" && r.label !== "Kelas").map(barisApp)}
        </div>

        {aksiApp.length > 0 && (
          <div className="mt-4 grid grid-flow-col auto-cols-fr gap-2">
            {aksiApp.map((a) => (
              <button key={a.label} type="button" onClick={a.onClick}
                className={`flex flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-[11px] font-bold ${
                  a.utama ? "bg-[#D7263D] text-white" : a.merah ? "bg-[#DC2626]/10 text-[#B91C1C] dark:bg-[#DC2626]/20 dark:text-[#FCA5A5]" : "bg-[#2962FF]/10 text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]"
                }`}>
                <a.icon size={16} /> {a.label}
              </button>
            ))}
          </div>
        )}
      </AppSheet>
    );
  }

  const adaAksiAkun = (akun && (onLihatPassword || onResetPassword || onImpersonate)) || onKeluarkan;

  return (
    <div data-plain className="fixed inset-0 z-100 flex items-center justify-center p-4 lg:p-6">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose} className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", damping: 26, stiffness: 320 }}
        className="relative z-10 flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] bg-slate-100 shadow-2xl dark:bg-slate-900">

        <div className="relative shrink-0 overflow-hidden px-5 pb-4 pt-4" style={{ background: GRADIEN, color: "#FFFFFF" }}>
          <span className="pointer-events-none absolute -right-14 -top-20 h-52 w-52 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
          <div className="relative flex items-center gap-3.5">
            <div className="rounded-2xl p-0.5" style={{ background: "rgba(255,255,255,0.22)" }}>
              <Avatar src={siswa.user?.fotoProfil} nama={displayNama} sizePx={56} fallbackBg="rgba(255,255,255,0.22)" textClassName="text-lg font-extrabold" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-xl font-extrabold leading-tight" style={{ color: "#FFFFFF" }} title={displayNama}>{displayNama}</h2>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <span className="flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}><School size={11} />{kelasShort(siswa.kelas.nama)}</span>
                <span className="flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}><IdCard size={11} />NIS {siswa.nis}</span>
                {siswa.jenisKelamin && <span className="rounded-lg px-2 py-0.5 text-[11px] font-bold" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>{siswa.jenisKelamin}</span>}
                {siswa.angkatan ? <span className="rounded-lg px-2 py-0.5 text-[11px] font-bold" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>Angkatan {siswa.angkatan}</span> : null}
              </div>
            </div>
            {onEdit && (
              <button type="button" data-keep-style onClick={onEdit}
                className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-opacity hover:opacity-90" style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>
                <Pencil size={13} /> Edit Data
              </button>
            )}
            <button type="button" data-keep-style onClick={onClose} aria-label="Tutup"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
              <X size={17} />
            </button>
          </div>

          <div className="relative mt-3.5 grid grid-cols-3 gap-2">
            <TileHero icon={CheckCircle2} label="Kelengkapan data">
              <div className="flex items-center gap-2.5">
                <p className="text-base font-black leading-none tabular-nums">{pct}%</p>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: "rgba(255,255,255,0.18)" }}>
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "#FFFFFF" }} />
                </div>
              </div>
            </TileHero>
            <TileHero icon={KeyRound} label="Status password">
              <p className="flex items-center gap-1.5 text-[13px] font-extrabold">
                <span className="h-2 w-2 rounded-full" style={{ background: sudahGanti === null ? "#CBD5E1" : sudahGanti ? "#86EFAC" : "#FDBA74" }} />{labelPassword}
              </p>
            </TileHero>
            <TileHero icon={UserCheck} label="Wali kelas">
              <p className="truncate text-[13px] font-extrabold" title={waliKelas ?? undefined}>{waliKelas ?? "Belum ditetapkan"}</p>
            </TileHero>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="grid items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_17rem]">
            <div className="flex flex-col gap-3 [&>*:last-child]:flex-1">
              <Bagian ikon={User} judul="Data Pribadi">
                <div className="grid grid-cols-3 gap-2">{pribadi.map((r) => <Info key={r.label} {...r} />)}</div>
              </Bagian>
              <Bagian ikon={GraduationCap} judul="Data Sekolah">
                <div className="grid grid-cols-3 gap-2">{sekolah.map((r) => <Info key={r.label} {...r} />)}</div>
              </Bagian>
            </div>

            <div className="flex flex-col gap-3 [&>*:last-child]:flex-1">
              <Bagian ikon={CheckCircle2} judul="Kelengkapan">
                <div className="flex items-center gap-3">
                  <ProgressRing percent={pct} size={38} />
                  <p className="text-[13px] font-extrabold text-slate-900 dark:text-white">{missing.length === 0 ? "Data lengkap" : `${missing.length} data belum diisi`}</p>
                </div>
                {missing.length > 0 ? (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {missing.map((m) => (
                      <span key={m.key} className="rounded-lg bg-[#2962FF]/10 px-2 py-0.5 text-[11px] font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">{m.label}</span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#15803D] dark:text-[#86EFAC]"><CheckCircle2 size={13} /> Semua data sudah terisi</p>
                )}
              </Bagian>

              {adaAksiAkun ? (
                <Bagian ikon={ShieldCheck} judul="Akun">
                  <div className="space-y-1.5">
                    {onLihatPassword && akun && <TombolAksi icon={Lock} label="Lihat Password" onClick={onLihatPassword} />}
                    {onResetPassword && akun && <TombolAksi icon={KeyRound} label="Reset Password" onClick={onResetPassword} />}
                    {onImpersonate && akun && <TombolAksi icon={Eye} label="Pantau Akun" onClick={onImpersonate} />}
                    {onKeluarkan && <TombolAksi icon={Trash2} label="Keluarkan Siswa" onClick={onKeluarkan} nada="merah" />}
                  </div>
                </Bagian>
              ) : null}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
