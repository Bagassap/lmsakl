"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { PartyPopper, Search, Copy, Check, X, Clock, Info, MinusCircle, AlertCircle, Users } from "lucide-react";
import { avatarColorFor } from "@/components/data-siswa/shared";
import { PULANG_CFG, DASHBOARD_GRADIENTS, DASHBOARD_ACCENT, DASHBOARD_PASTEL } from "./shared";
import { Avatar } from "@/components/shared/Avatar";
import { useToast } from "@/components/shared/ToastSystem";
import type { SiswaAbsensi } from "./types";
import { useIsAppMode } from "@/lib/pwaInstall";
import { AppSheet } from "@/components/app/AppSheet";
import { icon3dStyle, type Tone3D } from "@/components/shared/Icon3D";
import { namaSiswa } from "@/lib/nama";

function formatJam(waktu?: string | null) {
  return waktu && waktu.trim() ? waktu : "-";
}

function StatTrigger({
  title, compactTitle, icon: Icon, gradient, accent, pastel, items, total, hint, onOpen, compact, kotak, tone = "amber",
}: {
  kotak?: boolean;
  tone?: Tone3D;
  title: string;
  compactTitle?: string;
  icon: React.ElementType;
  gradient: string;
  accent: string;
  pastel: string;
  items: SiswaAbsensi[];
  total: number;
  hint: string;
  onOpen: () => void;
  compact?: boolean;
}) {
  const pct = total > 0 ? Math.round((items.length / total) * 100) : 0;

  if (kotak) {
    return (
      <button type="button" onClick={onOpen}
        className="flex min-w-0 items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2 text-left transition-colors hover:bg-slate-100 dark:bg-slate-900/60 dark:hover:bg-slate-900">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[10px] font-semibold text-slate-500 dark:text-slate-400">{title}</p>
          <p className="truncate text-sm font-bold tabular-nums text-slate-900 dark:text-white">
            {items.length} siswa <span className="text-[11px] font-semibold text-slate-400">· {pct}%</span>
          </p>
        </div>
        <Icon size={16} className="shrink-0" style={{ color: accent }} />
      </button>
    );
  }

  if (compact) {
    return (
      <motion.button type="button" onClick={onOpen}
        whileTap={{ scale: 0.97 }}
        className="flex items-center gap-3 rounded-2xl bg-[#FDECEE] p-3 text-left">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={icon3dStyle(tone)}>
          <Icon size={19} color="#fff" />
        </span>
        <div className="min-w-0">
          <p className="text-lg font-extrabold leading-none text-slate-900">{items.length}</p>
          <p className="mt-1 truncate text-[11px] font-semibold text-slate-600">{compactTitle ?? title}</p>
        </div>
      </motion.button>
    );
  }

  return (
    <motion.button type="button" onClick={onOpen}
      whileHover={{ y: -2, scale: 1.01 }} whileTap={{ scale: 0.98 }}
      className="flex w-full items-center gap-3 rounded-2xl border-2 border-slate-300 bg-slate-100 p-3 text-left shadow-sm transition-shadow hover:shadow-md dark:border-slate-500 dark:bg-slate-700 dark:shadow-none">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: pastel, color: accent }}>
        <Icon size={17} />
      </span>
      <div className="flex min-w-0 flex-1 items-baseline gap-1.5 whitespace-nowrap">
        <span className="text-xl font-extrabold tabular-nums text-slate-800 dark:text-white">{items.length}</span>
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-300">{pct}%</span>
        <span className="truncate text-xs font-semibold text-slate-500 dark:text-slate-400">{title.toLowerCase()}</span>
      </div>
    </motion.button>
  );
}

function DetailModal({
  title, icon: Icon, headerBg, iconColor, emptyMessage, items, mode, onClose,
}: {
  title: string;
  icon: React.ElementType;
  headerBg: string;
  iconColor: string;
  emptyMessage: string;
  items: SiswaAbsensi[];
  mode: "hadir" | "pulang";
  onClose: () => void;
}) {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((s) => s.nama.toLowerCase().includes(q) || (s.nis ?? "").toLowerCase().includes(q) || (s.namaTempat ?? "").toLowerCase().includes(q));
  }, [items, query]);

  async function copyNames() {
    const text = items.map((s, i) => `${i + 1}. ${s.nama}${s.nis ? ` (${s.nis})` : ""}${s.namaTempat ? ` - ${s.namaTempat}` : ""}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Daftar disalin", `${items.length} nama siap ditempel ke pesan pengingat`);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Gagal menyalin", "Coba lagi atau salin manual");
    }
  }

  const app = useIsAppMode();
  if (app) {
    return (
      <AppSheet open onClose={onClose} title={title}>
        {items.length === 0 ? (
          <p className="py-10 text-center text-sm font-semibold text-slate-600">{emptyMessage}</p>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama / NIS"
                  className="h-10 w-full rounded-xl border-0 bg-[#FDECEE] pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D7263D]" />
              </div>
              <button type="button" onClick={copyNames}
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#D7263D] px-4 text-xs font-bold text-white active:scale-95">
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? "Disalin" : "Salin"}
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {filtered.length === 0 && <p className="py-6 text-center text-xs font-semibold text-slate-600">Tidak ada yang cocok</p>}
              {filtered.map((s) => (
                <div key={s.siswaId} className="flex items-center gap-3 rounded-2xl bg-[#FDECEE] px-3 py-2.5">
                  <Avatar src={s.fotoProfil} nama={s.nama} sizePx={36} fallbackBg={avatarColorFor(s.nama)} textClassName="text-[10px] font-extrabold" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">{namaSiswa(s.nama)}</p>
                    {s.namaTempat && <p className="truncate text-[10.5px] font-semibold text-[#A61B2E]">{s.namaTempat}</p>}
                    <p className="truncate text-xs text-slate-600">
                      {mode === "pulang" ? `Hadir pukul ${formatJam(s.waktuAbsen)}` : s.status === "ALPA" ? "Ditandai alpa" : "Belum ada catatan absen"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-xl bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#D7263D]">{s.nis ?? "—"}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </AppSheet>
    );
  }

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-100 flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <motion.div initial={{ opacity: 0, scale: 0.94, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: 16 }}
        transition={{ type: "spring", damping: 26, stiffness: 300 }}
        className="relative z-10 flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900">
        <div className="flex shrink-0 items-center justify-between gap-3 px-5 py-4" style={{ backgroundColor: headerBg }}>
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white">
              <Icon size={17} style={{ color: iconColor }} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold" style={{ color: iconColor }}>{title}</p>
              <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                <Users size={10} /> {items.length} siswa dalam daftar ini
              </p>
            </div>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-slate-500 hover:bg-slate-100 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600">
            <X size={15} />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <PartyPopper size={24} style={{ color: iconColor }} />
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{emptyMessage}</p>
          </div>
        ) : (
          <>
            <div className="flex shrink-0 items-start gap-1.5 border-b border-slate-100 bg-slate-50/70 px-4 py-2 dark:border-slate-700 dark:bg-slate-700">
              <Info size={12} className="mt-0.5 shrink-0 text-slate-400" />
              <p className="text-[10px] font-medium leading-snug text-slate-400 dark:text-slate-500">
                Klik <span className="font-bold" style={{ color: iconColor }}>Salin</span> untuk menyalin daftar nama, lalu tempel ke grup WhatsApp sebagai pesan pengingat.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-700">
              <div className="relative flex-1">
                <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama / NIS..." autoFocus
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2 text-xs font-semibold text-slate-600 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                  style={{ "--tw-ring-color": iconColor } as React.CSSProperties} />
              </div>
              <button type="button" onClick={copyNames}
                className="flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white transition-transform active:scale-95"
                style={{ backgroundColor: iconColor }}>
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? "Disalin" : "Salin"}
              </button>
            </div>
            {filtered.length === 0 ? (
              <p className="py-8 text-center text-xs font-semibold text-slate-400">Tidak ada yang cocok dengan &ldquo;{query}&rdquo;</p>
            ) : (
              <div className="flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-700">
                {filtered.map((s) => (
                  <div key={s.siswaId} className="flex items-center gap-3 px-5 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800">
                    <Avatar
                      src={s.fotoProfil}
                      nama={s.nama}
                      sizePx={34}
                      fallbackBg={avatarColorFor(s.nama)}
                      textClassName="text-[10px] font-extrabold"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-700 dark:text-slate-200">{namaSiswa(s.nama)}</p>
                      {s.namaTempat && <p className="truncate text-[10.5px] font-semibold text-[#A61B2E] dark:text-[#F5A3AE]">{s.namaTempat}</p>}
                      {mode === "pulang" ? (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] font-medium text-slate-400 dark:text-slate-500">
                          <Clock size={10} className="shrink-0" /> Hadir pukul {formatJam(s.waktuAbsen)}
                        </p>
                      ) : s.status === "ALPA" ? (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] font-medium text-[#5D900F] dark:text-[#F5A3AE]">
                          <MinusCircle size={10} className="shrink-0" /> Ditandai alpa
                        </p>
                      ) : (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] font-medium text-slate-400 dark:text-slate-500">
                          <AlertCircle size={10} className="shrink-0" /> Belum ada catatan absen
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: headerBg, color: iconColor }}>
                      {s.nis ?? "—"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </motion.div>
    </div>,
    document.body
  );
}

export function BelumAbsenPanel({ siswaList, compact, inline, kotak }: { siswaList: SiswaAbsensi[]; compact?: boolean; inline?: boolean; kotak?: boolean }) {
  const [activeModal, setActiveModal] = useState<"hadir" | "pulang" | null>(null);

  const belumHadir = siswaList.filter((s) => !s.status || s.status === "ALPA");
  const belumPulang = siswaList.filter((s) => !s.waktuPulang && s.status !== "LIBUR");
  const hadirIdx = 3;
  const pulangIdx = 2;

  return (
    <>
      <div className={inline || kotak ? "contents" : compact ? "grid grid-cols-2 gap-2.5" : "flex h-full flex-col justify-center gap-3"}>
        <StatTrigger
          title="Belum Absen Hadir"
          compactTitle="Belum Hadir"
          icon={Clock}
          gradient={DASHBOARD_GRADIENTS[hadirIdx]}
          accent={DASHBOARD_ACCENT[hadirIdx]}
          pastel={DASHBOARD_PASTEL[hadirIdx]}
          items={belumHadir}
          total={siswaList.length}
          hint="Perlu tindak lanjut segera →"
          onOpen={() => setActiveModal("hadir")}
          compact={compact}
          kotak={kotak}
          tone="violet"
        />
        <StatTrigger
          title="Belum Absen Pulang"
          compactTitle="Belum Pulang"
          icon={PULANG_CFG.icon}
          gradient={DASHBOARD_GRADIENTS[pulangIdx]}
          accent={DASHBOARD_ACCENT[pulangIdx]}
          pastel={DASHBOARD_PASTEL[pulangIdx]}
          items={belumPulang}
          total={siswaList.length}
          hint="Klik untuk kirim pengingat →"
          onOpen={() => setActiveModal("pulang")}
          compact={compact}
          kotak={kotak}
          tone="amber"
        />
      </div>

      <AnimatePresence>
        {activeModal === "hadir" && (
          <DetailModal
            title="Siswa Belum Absen Hadir"
            icon={Clock}
            headerBg={DASHBOARD_PASTEL[hadirIdx]}
            iconColor={DASHBOARD_ACCENT[hadirIdx]}
            emptyMessage="Semua siswa sudah absen hadir!"
            items={belumHadir}
            mode="hadir"
            onClose={() => setActiveModal(null)}
          />
        )}
        {activeModal === "pulang" && (
          <DetailModal
            title="Siswa Belum Absen Pulang"
            icon={PULANG_CFG.icon}
            headerBg={DASHBOARD_PASTEL[pulangIdx]}
            iconColor={DASHBOARD_ACCENT[pulangIdx]}
            emptyMessage="Semua siswa sudah absen pulang!"
            items={belumPulang}
            mode="pulang"
            onClose={() => setActiveModal(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
