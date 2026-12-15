"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageSizeToggle, paginate } from "./PageSizeToggle";

export function usePaginasi<T>(items: T[], ukuranAwal = 10) {
  const [halaman, setHalaman] = useState(0);
  const [ukuran, setUkuran] = useState(ukuranAwal);
  const jumlah = Number.isFinite(ukuran) ? Math.max(1, Math.ceil(items.length / ukuran)) : 1;
  const aman = Math.min(halaman, jumlah - 1);
  const hasil = paginate(items, aman, ukuran);
  return {
    items: hasil.pageItems,
    offset: Math.max(0, hasil.start - 1),
    props: { total: items.length, start: hasil.start, end: hasil.end, page: aman, pageCount: hasil.pageCount, onPage: setHalaman, pageSize: ukuran, onPageSize: setUkuran },
  };
}

export function TabelPaginasi({ total, start, end, page, pageCount, onPage, pageSize, onPageSize, className = "flex" }: {
  className?: string;
  total: number; start: number; end: number; page: number; pageCount: number;
  onPage: (p: number) => void; pageSize: number; onPageSize: (n: number) => void;
}) {
  if (total === 0) return null;
  return (
    <div className={`${className} flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 dark:border-slate-700/40`}>
      <span className="text-xs text-slate-400 dark:text-slate-500">{start}–{end} dari {total}</span>
      <div className="flex items-center gap-2.5">
        <PageSizeToggle value={pageSize} onChange={(n) => { onPageSize(n); onPage(0); }} />
        {pageCount > 1 && (
          <div className="flex items-center gap-1">
            <button type="button" data-keep-style onClick={() => onPage(Math.max(0, page - 1))} disabled={page === 0} aria-label="Halaman sebelumnya"
              className="flex h-7 w-7 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-500 dark:hover:bg-slate-700">
              <ChevronLeft size={14} />
            </button>
            {Array.from({ length: pageCount }, (_, i) => i)
              .filter((i) => i === 0 || i === pageCount - 1 || Math.abs(i - page) <= 1)
              .map((i, idx, arr) => (
                <span key={i} className="flex items-center">
                  {idx > 0 && arr[idx - 1] !== i - 1 && <span className="px-1 text-xs font-semibold text-slate-300 dark:text-slate-600">…</span>}
                  <button type="button" data-keep-style onClick={() => onPage(i)}
                    className={`flex h-7 w-7 items-center justify-center rounded-xl text-xs font-bold transition-colors ${
                      i === page ? "bg-[#D7263D] text-white shadow-sm" : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700"
                    }`}>
                    {i + 1}
                  </button>
                </span>
              ))}
            <button type="button" data-keep-style onClick={() => onPage(Math.min(pageCount - 1, page + 1))} disabled={page >= pageCount - 1} aria-label="Halaman berikutnya"
              className="flex h-7 w-7 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-500 dark:hover:bg-slate-700">
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
