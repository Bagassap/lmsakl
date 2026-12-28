"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, LayoutGrid } from "lucide-react";
import { MENUS } from "@/components/dashboard/useDashboardMenu";

const WARNA = ["#D7263D", "#2962FF", "#D97706", "#1745B0", "#0EA5E9", "#9333EA", "#22A06B"];

export function KategoriPklLayout({ role, children }: { role: "admin" | "guru" | "siswa"; children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const dasar = `/${role}/magang`;
  const subs = MENUS[role.toUpperCase()]?.find((m) => m.key === "magang")?.submenu ?? [];
  if (pathname === dasar || subs.length === 0) return <>{children}</>;

  return (
    <div className="lg:grid lg:grid-cols-[236px_minmax(0,1fr)] lg:items-start lg:gap-5 2xl:grid-cols-[272px_minmax(0,1fr)]">
      <nav aria-label="Kategori PKL" className="hidden rounded-3xl bg-white p-4 shadow-sm dark:bg-slate-800 lg:sticky lg:top-24 lg:block">
        <div className="flex items-center gap-2 px-1 pb-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D7263D]/10 text-[#D7263D] dark:bg-[#D7263D]/30 dark:text-[#F5A3AE]"><LayoutGrid size={14} /></span>
          <p className="text-sm font-bold text-slate-900 dark:text-white">Kategori</p>
        </div>
        <div className="space-y-2">
          {subs.map(({ href, label, icon: Ikon }, i) => {
            const warna = WARNA[i % WARNA.length];
            const aktif = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link key={href} href={href} aria-current={aktif ? "page" : undefined}
                className="group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl p-2.5 text-left transition-all hover:shadow-sm"
                style={{ background: aktif ? `${warna}24` : `${warna}10` }}>
                <span className={`absolute inset-y-2 left-0 w-1 rounded-r-full transition-opacity ${aktif ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`} style={{ background: warna }} />
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: warna }}>
                  <Ikon size={17} />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-extrabold text-slate-900 dark:text-white">{label}</span>
                <ChevronRight size={15} className="shrink-0 transition-transform group-hover:translate-x-0.5" style={{ color: warna }} />
              </Link>
            );
          })}
        </div>
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
