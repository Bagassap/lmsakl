"use client";

import { useEffect, useState } from "react";
import { aturTema, terapkanTema } from "@/lib/tema";
import Link from "next/link";
import { ChevronRight, Lock, LogOut, UserCircle, CreditCard, BellRing, Moon, Sun, Palette } from "lucide-react";
import { useWebPush } from "@/lib/webPush";
import { useToast } from "@/components/shared/ToastSystem";
import type { UserPayload } from "@/lib/auth";
import { AppProfileCard } from "@/components/app/AppProfileCard";
import { icon3dStyle, toneAt } from "@/components/shared/Icon3D";
import { KARTU_PELAJAR_URL } from "@/components/shared/KartuPelajarBanner";
import { useDashboardMenu, type MenuItem } from "@/components/dashboard/useDashboardMenu";
import { AppCard } from "@/components/app/AppUI";

const SKIP_KEYS = ["dashboard", "absensi-harian", "materi", "magang"];

function Row({ href, icon: Icon, label, hint, tone, badge, locked, onClick, external }: {
  href?: string; icon: React.ElementType; label: string; hint?: string; tone: number;
  badge?: number; locked?: boolean; onClick?: () => void; external?: boolean;
}) {
  const body = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={icon3dStyle(toneAt(tone))}>
        <Icon size={20} color="#fff" />
      </span>
      <div className="min-w-0 flex-1 text-left">
        <p className="truncate text-[15px] font-bold text-slate-900 dark:text-white">{label}</p>
        {hint && <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>}
      </div>
      {!!badge && badge > 0 && (
        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-xl bg-[#D97706] px-1.5 text-[10px] font-bold text-white">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
      {locked ? <Lock size={16} className="shrink-0 text-slate-300" /> : <ChevronRight size={18} className="shrink-0 text-slate-300" />}
    </>
  );
  const cls = "flex w-full items-center gap-3 px-4 py-3 active:bg-[#FDECEE] dark:active:bg-white/5";
  if (href && external) return <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{body}</a>;
  if (href) return <Link href={href} className={cls}>{body}</Link>;
  return <button type="button" onClick={onClick} className={cls}>{body}</button>;
}

function BarisTema({ tone }: { tone: number }) {
  const [gelap, setGelap] = useState<boolean | null>(null);
  useEffect(() => {
    const sinkron = () => setGelap(document.documentElement.classList.contains("dark"));
    sinkron();
    window.addEventListener("lms-tema", sinkron);
    return () => window.removeEventListener("lms-tema", sinkron);
  }, []);
  const pilih = (d: boolean) => { aturTema(d); setGelap(d); terapkanTema(); };
  return (
    <div className="flex w-full items-center gap-3 px-4 py-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={icon3dStyle(toneAt(tone))}>
        <Palette size={20} color="#fff" />
      </span>
      <div className="min-w-0 flex-1 text-left">
        <p className="truncate text-[15px] font-bold text-slate-900 dark:text-white">Tampilan</p>
        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{gelap === null ? "" : gelap ? "Mode gelap" : "Mode terang"}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1 rounded-xl bg-[#FDECEE] p-1 dark:bg-white/10">
        {([[false, Sun, "Terang"], [true, Moon, "Gelap"]] as const).map(([d, Ikon, label]) => {
          const aktif = gelap === d;
          return (
            <button key={label} type="button" onClick={() => pilih(d)} aria-label={`Mode ${label.toLowerCase()}`} aria-pressed={aktif}
              className={`flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition-colors ${aktif ? "bg-[#D7263D] text-white" : "text-[#D7263D] dark:text-slate-300"}`}>
              <Ikon size={13} /> {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <p className="px-1 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{title}</p>
      <AppCard className="divide-y divide-slate-100 overflow-hidden !p-0 dark:divide-white/5">{children}</AppCard>
    </section>
  );
}

export function AppMenuPage({ user }: { user: UserPayload }) {
  const { items, pendingResetCount } = useDashboardMenu(user);
  const [out, setOut] = useState(false);
  const push = useWebPush();
  const toast = useToast();

  async function togglePush() {
    if (push.state === "on") { await push.disable(); toast.info("Notifikasi perangkat dimatikan", ""); return; }
    const err = await push.enable();
    if (err) toast.warning("Notifikasi belum aktif", err);
    else toast.success("Notifikasi aktif", "Kamu akan menerima pengingat absen, tugas, dan pengumuman.");
  }


  async function logout() {
    setOut(true);
    try { sessionStorage.removeItem("lms_session"); sessionStorage.removeItem("lms_siswa_fitur"); } catch {}
    try { localStorage.removeItem("lms_last_path"); } catch {}
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.replace("/login");
  }

  const list = items.filter((i) => !SKIP_KEYS.includes(i.key));
  const single = list.filter((i) => !i.submenu || i.locked);
  const grouped = list.filter((i): i is MenuItem & { submenu: NonNullable<MenuItem["submenu"]> } => !!i.submenu && !i.locked);
  let n = 0;

  return (
    <div className="space-y-5 pb-4">
      <AppProfileCard fallback={{ nama: user.nama, fotoProfil: user.fotoProfil, role: user.role }} />

      <Group title="Akun">
        {user.role === "SISWA" && <Row href="/siswa/profil" icon={UserCircle} label="Profil Saya" hint="Data diri dan foto profil" tone={n++} />}
        {user.role === "SISWA" && <Row href={KARTU_PELAJAR_URL} external icon={CreditCard} label="Kartu Pelajar Digital" hint="Buka kartu pelajar" tone={n++} />}
        <BarisTema tone={n++} />
        {push.state !== "unsupported" && push.state !== "loading" && (
          <Row icon={BellRing} label="Notifikasi Perangkat"
            hint={push.state === "on" ? "Aktif · ketuk untuk mematikan" : push.state === "denied" ? "Diblokir di pengaturan browser" : push.state === "server-off" ? "Belum tersedia di server" : "Ketuk untuk mengaktifkan"}
            tone={n++} onClick={push.busy || push.state === "denied" ? undefined : togglePush} />
        )}
      </Group>

      {single.length > 0 && (
        <Group title="Menu">
          {single.map((m) => (
            <Row key={m.key} href={m.href} icon={m.icon} label={m.label} tone={n++} locked={m.locked}
              badge={m.key === "data-siswa" ? pendingResetCount : undefined} />
          ))}
        </Group>
      )}

      {grouped.map((g) => (
        <Group key={g.key} title={g.label}>
          {g.submenu.map((s) => <Row key={s.href} href={s.href} icon={s.icon} label={s.label} tone={n++} />)}
        </Group>
      ))}

      <button type="button" onClick={logout} disabled={out}
        className="flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-white disabled:opacity-60"
        style={{ background: "#D7263D", boxShadow: "0 10px 24px -8px rgba(215,38,61,0.55)" }}>
        <LogOut size={18} /> {out ? "Keluar..." : "Keluar"}
      </button>
      <p className="text-center text-[11px] text-slate-400">LMS AKL • SMK Ma&apos;arif NU 01 Limpung</p>
    </div>
  );
}
