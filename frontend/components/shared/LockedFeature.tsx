"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { CalendarClock, ChevronLeft, Clock, Hourglass, Lock, Sparkles } from "lucide-react";
import { useIsAppMode } from "@/lib/pwaInstall";
import { useSiswaFitur } from "@/components/dashboard/useDashboardMenu";
import { LoadingState } from "@/components/shared/LoadingState";

type FeatureType = "magang" | "ujian-ukk";

const BRAND_GRADIENT = "#D7263D";

const CONFIG: Record<FeatureType, {
  title: string;
  footerHint: (isGuru: boolean) => string;
}> = {
  magang: {
    title: "PKL",
    footerHint: (isGuru) => (isGuru ? "Menu PKL terbuka setelah admin menetapkan Anda sebagai guru pembimbing" : "Pantau pengumuman dari pembimbing PKL Anda"),
  },
  "ujian-ukk": {
    title: "UKK",
    footerHint: () => "Pantau pengumuman dari panitia UKK",
  },
};

function tglId(v: string, jam = false) {
  const d = new Date(jam ? v : `${v.slice(0, 10)}T00:00:00+07:00`);
  if (Number.isNaN(d.getTime())) return "";
  const tgl = d.toLocaleDateString("id-ID", { weekday: jam ? "long" : undefined, day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  if (!jam) return tgl;
  const j = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Jakarta" }).replace(":", ".");
  return `${tgl} · ${j} WIB`;
}

function infoJadwal(dibuka?: string | null, mulai?: string | null, selesai?: string | null) {
  const now = Date.now();
  const belumBuka = !!dibuka && new Date(dibuka).getTime() > now;
  const sudahTutup = !!selesai && new Date(`${selesai.slice(0, 10)}T00:00:00+07:00`).getTime() + 86400000 <= now;
  const pelaksanaan = mulai && selesai ? `${tglId(mulai)} – ${tglId(selesai)}` : mulai ? `Mulai ${tglId(mulai)}` : selesai ? `Sampai ${tglId(selesai)}` : null;
  return {
    badge: sudahTutup ? "Sudah Ditutup" : belumBuka ? "Segera Dibuka" : "Belum Aktif",
    utama: sudahTutup ? `Pelaksanaan selesai ${tglId(selesai!)}` : belumBuka ? `Dibuka ${tglId(dibuka!, true)}` : null,
    pelaksanaan: sudahTutup ? null : pelaksanaan,
  };
}

interface Props { role?: "guru" | "siswa"; type?: FeatureType; }

export default function LockedFeature({ role = "siswa", type = "magang" }: Props) {
  const router = useRouter();
  const app = useIsAppMode();
  const isGuru = role === "guru";
  const cfg = CONFIG[type];
  const fitur = useSiswaFitur(role === "siswa");
  const aktif = role === "siswa" && fitur.kelasXII && (type === "magang" ? fitur.magangAktif : fitur.ukkAktif);
  const target = type === "magang" ? fitur.magangHref : fitur.ukkHref;
  useEffect(() => {
    if (aktif) router.replace(target);
  }, [aktif, target, router]);
  if (aktif) return null;
  if (role === "siswa" && !fitur.siap) return <LoadingState className="min-h-[60dvh]" />;
  const j = role === "siswa" ? fitur.jadwal : null;
  const info = j
    ? (type === "magang" ? infoJadwal(j.magangDibuka, j.magangMulai, j.magangSelesai) : infoJadwal(j.ukkDibuka, j.ukkMulai, j.ukkSelesai))
    : { badge: "Belum Aktif", utama: null, pelaksanaan: null };

  if (app) {
    return (
      <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-white dark:bg-[#0F172A]">
        <button type="button" onClick={() => router.push(`/${role}/dashboard`)} aria-label="Kembali"
          className="absolute left-4 top-[max(1rem,env(safe-area-inset-top))] flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          <ChevronLeft size={20} />
        </button>
        <div className="relative flex h-24 w-24 items-center justify-center">
          <motion.span className="absolute inset-0 rounded-full border-4 border-[#D7263D]/15 border-t-[#D7263D] dark:border-[#F5A3AE]/15 dark:border-t-[#F5A3AE]"
            animate={{ rotate: 360 }} transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }} />
          <motion.span animate={{ rotate: [0, 180, 180, 360] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut", times: [0, 0.4, 0.5, 0.9] }}>
            <Hourglass size={30} className="text-[#D7263D] dark:text-[#F5A3AE]" />
          </motion.span>
        </div>
        <p className="text-lg font-extrabold text-slate-900 dark:text-white">{info.badge === "Segera Dibuka" ? "Menu segera dibuka" : "Menu ditutup"}</p>
        {(info.utama || info.pelaksanaan) && (
          <div className="flex flex-col items-center gap-1.5 px-8 text-center">
            {info.utama && <p className="text-xs font-bold text-[#D7263D] dark:text-[#F5A3AE]">{info.utama}</p>}
            {info.pelaksanaan && (
              <p className="inline-flex items-center gap-1.5 rounded-lg bg-[#FDECEE] px-2.5 py-1 text-[11px] font-semibold text-[#D7263D] dark:bg-[#D7263D]/30 dark:text-[#F5A3AE]">
                <CalendarClock size={11} /> Pelaksanaan {info.pelaksanaan}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden" style={{ background: app ? "#FFFFFF" : BRAND_GRADIENT }}>
      <div className={`pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full ${app ? "bg-[#FDECEE]" : "bg-white/10"}`} />
      <div className={`pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full ${app ? "bg-[#FDECEE]" : "bg-white/6"}`} />
      <div className="pointer-events-none absolute top-10 left-[55%] h-20 w-20 rounded-full bg-white/5" />

      <button
        type="button"
        onClick={() => router.push(`/${role}/dashboard`)}
        className={`absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-sm sm:left-6 sm:top-6 ${app ? "bg-slate-100 text-slate-700" : "bg-white/15 text-white active:bg-white/25"}`}
      >
        <ChevronLeft size={20} />
      </button>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative flex flex-col items-center gap-5 px-7 text-center"
      >
        <div className="relative flex h-20 w-20 items-center justify-center">
          <motion.div
            animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0.15, 0.5] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
            className={`absolute inset-0 rounded-xl ${app ? "bg-[#FDECEE]" : "bg-white/20"}`}
          />
          <motion.div
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            className={`relative flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg backdrop-blur-sm ${app ? "bg-[#FDECEE]" : "bg-white/20"}`}
          >
            <Clock size={24} className={app ? "text-[#D7263D]" : "text-white"} strokeWidth={1.8} />
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.15 }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 backdrop-blur-sm ${app ? "bg-[#FDECEE]" : "bg-white/15"}`}
        >
          <Lock size={10} className={app ? "text-[#D7263D]" : "text-white/90"} />
          <span className={`text-[11px] font-bold uppercase tracking-widest ${app ? "text-[#D7263D]" : "text-white/90"}`}>{info.badge}</span>
        </motion.div>

        <h1 className={`text-2xl font-extrabold leading-tight sm:text-3xl ${app ? "text-slate-900" : "text-white"}`}>
          Program {cfg.title}
        </h1>

        {(info.utama || info.pelaksanaan) && (
          <div className="-mt-2 flex flex-col items-center gap-2">
            {info.utama && <p className="text-sm font-bold text-white">{info.utama}</p>}
            {info.pelaksanaan && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1 text-xs font-semibold text-white/90 backdrop-blur-sm">
                <CalendarClock size={12} /> Pelaksanaan {info.pelaksanaan}
              </span>
            )}
          </div>
        )}

        <motion.div
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2.5, repeat: Infinity }}
          className="flex items-center gap-2"
        >
          <Sparkles size={12} className={app ? "text-slate-400" : "text-white/70"} />
          <span className={`text-xs ${app ? "text-slate-500" : "text-white/70"}`}>{cfg.footerHint(isGuru)}</span>
        </motion.div>
      </motion.div>
    </div>
  );
}
