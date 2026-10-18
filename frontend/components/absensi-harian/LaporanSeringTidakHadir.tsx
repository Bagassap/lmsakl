"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { TrendingDown, ShieldCheck, Medal, AlertTriangle, Flame, Gauge, X, ArrowRight, ClipboardList } from "lucide-react";
import { Avatar } from "@/components/shared/Avatar";
import { avatarColorFor } from "@/components/data-siswa/shared";
import { formatTgl, CARD_GRADIENTS, DASHBOARD_ACCENT, DASHBOARD_PASTEL } from "./shared";
import { BelumAbsenPanel } from "./BelumAbsenPanel";
import type { LaporanSeringTidakHadir as LaporanData, PeriodeLaporan, SiswaAbsensi } from "./types";
import { iconFg } from "@/lib/iconPalette";
import { useIsAppMode } from "@/lib/pwaInstall";
import { AppSheet } from "@/components/app/AppSheet";
import { icon3dStyle } from "@/components/shared/Icon3D";

const INLINE_LIMIT = 5;

const GRID_COLS = "36px 40px 2fr 1.4fr 80px 1.2fr";

const RANK_STYLE = [
  { bg: "#F6FEE8", clr: "#5D900F" },
  { bg: "#FDECEE", clr: "#00AAFA" },
  { bg: "#FDECEE", clr: "#000000" },
];

function RankBadge({ index }: { index: number }) {
  if (index < 3) {
    const style = RANK_STYLE[index];
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: style.bg }}>
        <Medal size={15} style={{ color: style.clr }} />
      </span>
    );
  }
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-extrabold text-slate-400 dark:bg-slate-700 dark:text-slate-500">
      {index + 1}
    </span>
  );
}

function severityColor(pct: number) {
  if (pct < 50) return "#5D900F";
  if (pct < 75) return "#5D900F";
  return "#D7263D";
}

function StatPill({
  icon: Icon, gradient, iconColor, value, label, textColor = "#FFFFFF",
}: {
  icon: React.ElementType;
  gradient: string;
  iconColor: string;
  value: string;
  label: string;
  textColor?: string;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2 rounded-xl px-3 py-1.5 shadow-sm" style={{ background: gradient }}>
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white">
        <Icon size={14} style={{ color: iconColor }} />
      </div>
      <div className="leading-tight">
        <p className="text-sm font-black" style={{ color: textColor }}>{value}</p>
        <p className="whitespace-nowrap text-[9px] font-bold" style={{ color: textColor }}>{label}</p>
      </div>
    </div>
  );
}

export function LaporanSeringTidakHadir({ kelasId, kelasNama, siswaList, compact, cta }: { kelasId: string; kelasNama?: string; siswaList?: SiswaAbsensi[]; compact?: boolean; cta?: boolean }) {
  const [periode, setPeriode] = useState<PeriodeLaporan>("mingguan");
  const [data, setData] = useState<LaporanData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const app = useIsAppMode();

  useEffect(() => {
    if (!kelasId) { setData(null); setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    const qs = new URLSearchParams({ periode, kelasId });
    fetch(`/api/absensi-harian/laporan-sering-tidak-hadir?${qs}`)
      .then((r) => r.json())
      .then((d) => { if (!cancelled) setData(d && Array.isArray(d.siswa) ? d : null); })
      .catch(() => { if (!cancelled) setData(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [periode, kelasId]);

  const rows = data?.siswa ?? [];
  const totalBermasalah = rows.length;
  const alpaTertinggi = rows.reduce((m, r) => Math.max(m, r.summary.ALPA), 0);
  const rataKehadiran = rows.length > 0
    ? Math.round((rows.reduce((s, r) => s + r.summary.persentaseKehadiran, 0) / rows.length) * 10) / 10
    : 0;
  const inlineRows = rows.slice(0, INLINE_LIMIT);

  return (
    <>
      {cta ? (
        <button type="button" onClick={() => setShowModal(true)}
          className="flex w-full items-center gap-3 rounded-3xl bg-white p-4 text-left shadow-[0_4px_16px_-6px_rgba(15,23,42,0.14)] transition-transform active:scale-[0.98] dark:bg-[#1E293B]">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={icon3dStyle("amber")}>
            <TrendingDown size={22} color="#fff" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-extrabold text-slate-900 dark:text-white">Siswa Bermasalah</p>
            <p className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
              {loading ? "Memuat..." : totalBermasalah > 0 ? `${totalBermasalah} siswa jarang absen · alpa tertinggi ${alpaTertinggi}x` : "Tidak ada catatan alpa"}
            </p>
          </div>
          <ArrowRight size={16} className="shrink-0 text-slate-400" />
        </button>
      ) : compact ? (
        <button type="button" onClick={() => setShowModal(true)}
          className="flex w-full items-center gap-3 rounded-2xl bg-[#F6FEE8] p-3 text-left dark:bg-[#A1F919]/15">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-black" style={{ backgroundColor: "#A1F919" }}>
            <TrendingDown size={14} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-bold" style={{ color: "#5D900F" }}>Siswa Bermasalah</p>
            <p className="truncate text-[10px] font-semibold" style={{ color: "#5D900F" }}>
              {loading ? "Memuat..." : totalBermasalah > 0 ? `${totalBermasalah} siswa jarang absen · alpa tertinggi ${alpaTertinggi}x` : "Tidak ada catatan alpa"}
            </p>
          </div>
          <ArrowRight size={14} className="shrink-0" style={{ color: "#5D900F" }} />
        </button>
      ) : (
      <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        {siswaList && (
          <>
            <div className="mb-3 flex items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#000000]" style={{ background: "#A1F919" }}>
                <ClipboardList size={18} />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-800 dark:text-white">Belum Absen Hari Ini</p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">Hadir & pulang{kelasNama ? ` · ${kelasNama}` : ""}</p>
              </div>
            </div>
            <BelumAbsenPanel siswaList={siswaList} compact />
            <div className="my-4 border-t border-slate-100 dark:border-slate-700" />
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-black" style={{ background: "#A1F919" }}>
              <TrendingDown size={18} />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-800 dark:text-white">Siswa Bermasalah</p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">Jarang absen{kelasNama ? ` di ${kelasNama}` : ""}</p>
            </div>
          </div>
          <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-700/50">
            {([
              { key: "mingguan", label: "7 Hari" },
              { key: "bulanan", label: "30 Hari" },
            ] as { key: PeriodeLaporan; label: string }[]).map((opt) => (
              <button key={opt.key} type="button" onClick={() => setPeriode(opt.key)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  periode === opt.key ? "bg-[#A1F919] text-black shadow-sm" : "text-slate-500 dark:text-slate-400"
                }`}>
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="mt-4 space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-700" />
            ))}
          </div>
        ) : inlineRows.length === 0 ? (
          <div className="mt-4 flex flex-col items-center gap-2 py-6 text-center">
            <ShieldCheck size={22} className="text-[#5D900F] dark:text-[#A1F919]" />
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Tidak ada siswa dengan catatan alpa pada periode ini
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            {inlineRows.map((r, i) => {
              const bar = severityColor(r.summary.persentaseKehadiran);
              return (
                <div key={r.siswaId} className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-700/40">
                  <RankBadge index={i} />
                  <Avatar src={r.fotoProfil} nama={r.nama ?? "-"} sizePx={32} fallbackBg={avatarColorFor(r.nama ?? "-")} textClassName="text-[10px] font-extrabold" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-700 dark:text-slate-200">{r.nama}</p>
                    <p className="truncate text-[10px] text-slate-400">{r.nis ?? "—"} · Alpa {r.summary.ALPA}x</p>
                  </div>
                  <span className="shrink-0 text-xs font-bold" style={{ color: bar }}>{r.summary.persentaseKehadiran}%</span>
                </div>
              );
            })}
          </div>
        )}

        {totalBermasalah > INLINE_LIMIT && (
          <button type="button" onClick={() => setShowModal(true)}
            className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl bg-[#F6FEE8] px-3 py-2 text-xs font-bold text-[#5D900F] dark:text-[#A1F919] hover:bg-[#F6FEE8] dark:bg-[#48700B]/20">
            Lihat semua {totalBermasalah} siswa <ArrowRight size={12} />
          </button>
        )}
      </div>
      )}

      {app && (
        <AppSheet open={showModal} onClose={() => setShowModal(false)} title="Siswa Sering Tidak Hadir"
          subtitle={data ? `${kelasNama ? `${kelasNama} · ` : ""}${formatTgl(data.tanggalMulai)} – ${formatTgl(data.tanggalSelesai)}` : "Memuat..."}>
          <div className="flex gap-2">
            {([
              { key: "mingguan", label: "7 Hari" },
              { key: "bulanan", label: "30 Hari" },
            ] as { key: PeriodeLaporan; label: string }[]).map((opt) => (
              <button key={opt.key} type="button" onClick={() => setPeriode(opt.key)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold ${periode === opt.key ? "bg-[#D7263D] text-white" : "bg-[#FDECEE] text-[#D7263D]"}`}>
                {opt.label}
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { v: String(totalBermasalah), l: "Bermasalah", bg: "#FDECEE", fg: "#D7263D" },
              { v: `${alpaTertinggi}x`, l: "Alpa terbanyak", bg: "#FFF4E0", fg: "#D97706" },
              { v: `${rataKehadiran}%`, l: "Rata hadir", bg: "#E3F8EF", fg: "#059669" },
            ].map((t) => (
              <div key={t.l} className="rounded-2xl px-2 py-2.5 text-center" style={{ background: t.bg }}>
                <p className="text-lg font-extrabold leading-none" style={{ color: t.fg }}>{t.v}</p>
                <p className="mt-1 text-[10px] font-semibold text-slate-700">{t.l}</p>
              </div>
            ))}
          </div>
          {loading ? (
            <p className="py-10 text-center text-xs font-semibold text-slate-600">Memuat data...</p>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <ShieldCheck size={22} className="text-[#059669]" />
              <p className="text-xs font-semibold text-slate-600">Tidak ada siswa dengan catatan alpa pada periode ini</p>
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              {rows.map((r, i) => (
                <div key={r.siswaId} className="flex items-center gap-3 rounded-2xl bg-[#FDECEE] px-3 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-extrabold text-[#D7263D]">{i + 1}</span>
                  <Avatar src={r.fotoProfil} nama={r.nama ?? "-"} sizePx={34} fallbackBg={avatarColorFor(r.nama ?? "-")} textClassName="text-[10px] font-extrabold" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">{r.nama}</p>
                    <p className="truncate text-xs text-slate-600">{r.nis ?? "—"} · Alpa {r.summary.ALPA}x</p>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold text-[#D7263D]">{r.summary.persentaseKehadiran}%</span>
                </div>
              ))}
            </div>
          )}
        </AppSheet>
      )}

      {!app && typeof document !== "undefined" && createPortal(
        <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-100 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowModal(false)} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.94, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: 16 }}
              transition={{ type: "spring", damping: 26, stiffness: 300 }}
              className="relative z-10 flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900">

              <div className="flex shrink-0 flex-wrap items-center gap-3 px-5 py-4" style={{ backgroundColor: DASHBOARD_PASTEL[2] }}>
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-slate-800">
                    <TrendingDown size={17} style={{ color: DASHBOARD_ACCENT[2] }} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-slate-700 dark:text-slate-200">
                      Siswa Sering Tidak Hadir{kelasNama ? ` · ${kelasNama}` : ""}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {data ? `${formatTgl(data.tanggalMulai)} – ${formatTgl(data.tanggalSelesai)}` : "Memuat..."}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                  <div className="flex rounded-xl bg-white p-1 dark:bg-slate-800">
                    {([
                      { key: "mingguan", label: "7 Hari" },
                      { key: "bulanan", label: "30 Hari" },
                    ] as { key: PeriodeLaporan; label: string }[]).map((opt) => (
                      <button key={opt.key} type="button" onClick={() => setPeriode(opt.key)}
                        className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
                          periode === opt.key
                            ? "bg-[#D7263D] text-white shadow-sm"
                            : "text-slate-500 dark:text-slate-400"
                        }`}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => setShowModal(false)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-slate-500 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300">
                    <X size={15} />
                  </button>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap gap-2 px-5 py-3">
                <StatPill icon={AlertTriangle} gradient={CARD_GRADIENTS[1]} iconColor="#5D900F" textColor="#000000" value={String(totalBermasalah)} label="Bermasalah" />
                <StatPill icon={Flame} gradient={CARD_GRADIENTS[2]} iconColor="#5D900F" textColor="#000000" value={`${alpaTertinggi}x`} label="Alpa Terbanyak" />
                <StatPill icon={Gauge} gradient={CARD_GRADIENTS[0]} iconColor="#D7263D" value={`${rataKehadiran}%`} label="Rata Hadir" />
              </div>

              {loading ? (
                <div className="flex-1 py-10 text-center text-xs font-semibold text-slate-400">Memuat data...</div>
              ) : rows.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center">
                  <ShieldCheck size={22} className="text-[#5D900F] dark:text-[#A1F919]" />
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Tidak ada siswa dengan catatan alpa pada periode ini
                  </p>
                </div>
              ) : (
                <div className="flex-1 min-h-0 overflow-auto border-t border-slate-100 dark:border-slate-700">
                  <div className="min-w-150">
                    <div className="grid items-center gap-3 border-b border-slate-100 px-5 py-2.5 dark:border-slate-700"
                      style={{ gridTemplateColumns: GRID_COLS }}>
                      <span />
                      <span />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Siswa</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Kelas</span>
                      <span className="text-center text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Alpa</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Kehadiran</span>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-700">
                      {rows.map((r, i) => {
                        const bar = severityColor(r.summary.persentaseKehadiran);
                        return (
                          <div key={r.siswaId}
                            className="grid items-center gap-3 px-5 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700"
                            style={{ gridTemplateColumns: GRID_COLS }}>
                            <RankBadge index={i} />
                            <Avatar
                              src={r.fotoProfil}
                              nama={r.nama ?? "-"}
                              sizePx={32}
                              fallbackBg={avatarColorFor(r.nama ?? "-")}
                              textClassName="text-[10px] font-extrabold"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-700 dark:text-slate-200">{r.nama}</p>
                            </div>
                            <p className="truncate text-[11px] text-slate-400">{r.kelasNama} · {r.nis ?? "—"}</p>
                            <span className="mx-auto rounded-lg bg-[#F6FEE8] px-2.5 py-1 text-[11px] font-extrabold text-[#5D900F] dark:text-[#A1F919] dark:bg-[#48700B]">
                              {r.summary.ALPA}x
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                                <span className="block h-full rounded-full transition-[width] duration-500 ease-out" style={{ width: `${r.summary.persentaseKehadiran}%`, backgroundColor: bar }} />
                              </span>
                              <span className="w-9 shrink-0 text-right text-[10px] font-bold" style={{ color: bar }}>{r.summary.persentaseKehadiran}%</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}
