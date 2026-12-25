"use client";

import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, type LucideIcon } from "lucide-react";
import { useIsAppMode } from "@/lib/pwaInstall";

const GRADIEN = "linear-gradient(135deg, #A61B2E 0%, #D7263D 45%, #F0566A 100%)";

export function HeaderHalaman({ judul, ikon: Ikon, aksi }: { judul: string; ikon: LucideIcon; aksi?: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const app = useIsAppMode();
  const akar = pathname?.split("/")[1] ?? "";
  return (
    <>
      {!app && (
        <div className="relative -mx-4 -mt-4 lg:hidden" style={{ background: "#D7263D" }}>
          <div className="relative flex items-center px-4 pb-3 pt-4">
            <button type="button" onClick={() => router.push(`/${akar}/dashboard`)} aria-label="Kembali"
              className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
              <ChevronLeft size={18} />
            </button>
            <h1 className="absolute inset-x-14 truncate text-center text-base font-bold text-white">{judul}</h1>
          </div>
          <div className="h-7 rounded-t-[28px] bg-surface dark:bg-[#0F172A]" />
        </div>
      )}
      <div className="relative mb-5 hidden overflow-hidden rounded-3xl p-6 text-white shadow-[0_16px_36px_-18px_rgba(215,38,61,0.8)] lg:block" style={{ background: GRADIEN }}>
        <span className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
        <div className="relative flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: "rgba(255,255,255,0.16)" }}><Ikon size={22} /></span>
          <h1 className="min-w-0 flex-1 truncate text-xl font-extrabold">{judul}</h1>
          {aksi}
        </div>
      </div>
    </>
  );
}
