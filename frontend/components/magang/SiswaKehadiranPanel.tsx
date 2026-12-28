"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarCheck2, CalendarRange, ClipboardList, Loader2 } from "lucide-react";
import { tglDMY } from "@/lib/tanggal";
import { daftarBulan } from "@/lib/periode";
import { STATUS_CFG } from "@/components/absensi-harian/shared";
import { HeroStatusPkl, KosongPkl, SeksiPkl } from "./SeksiPkl";

type St = "HADIR" | "IZIN" | "SAKIT" | "LIBUR" | "ALPA";
type Rekap = Record<St, number> & { hariEfektif: number; persen: number | null; tidakHadir: { tanggal: string; status: St }[] };
type Data = { hasPenempatan: false } | { hasPenempatan: true; instansi: string; dari: string; sampai: string; rekap?: Rekap };

const URUTAN: St[] = ["HADIR", "IZIN", "SAKIT", "LIBUR", "ALPA"];

export function SiswaKehadiranPanel() {
  const bulan = useMemo(() => daftarBulan(), []);
  const [periode, setPeriode] = useState(bulan[0].key);
  const [data, setData] = useState<Data | null>(null);
  const [galat, setGalat] = useState("");
  const rentang = bulan.find((b) => b.key === periode) ?? bulan[0];

  useEffect(() => {
    let batal = false;
    queueMicrotask(() => { if (!batal) { setData(null); setGalat(""); } });
    fetch(`/api/rekap-kehadiran-pkl/saya?dari=${rentang.dari}&sampai=${rentang.sampai}`, { cache: "no-store" })
      .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => null) }))
      .then(({ ok, d }) => {
        if (batal) return;
        if (!ok) { setGalat(typeof d?.message === "string" ? d.message : "Gagal memuat rekap kehadiran"); return; }
        setData(d as Data);
      })
      .catch(() => { if (!batal) setGalat("Server tidak dapat dijangkau"); });
    return () => { batal = true; };
  }, [rentang.dari, rentang.sampai]);

  const pilihPeriode = (
    <label className="relative flex items-center">
      <CalendarRange size={13} className="pointer-events-none absolute left-3 text-[#A61B2E] dark:text-[#F5A3AE]" />
      <select value={periode} onChange={(e) => setPeriode(e.target.value)} aria-label="Periode"
        className="rounded-xl bg-slate-100 py-2 pl-8 pr-3 text-[12px] font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-900/60 dark:text-slate-200">
        {bulan.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
      </select>
    </label>
  );

  if (galat) return <KosongPkl ikon={CalendarCheck2} judul={galat} />;
  if (!data) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-[#2962FF]" /></div>;
  if (!data.hasPenempatan) {
    return (
      <KosongPkl ikon={CalendarCheck2} judul="Belum ada penempatan PKL aktif">
        <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">Rekap kehadiran muncul setelah Anda ditempatkan di instansi PKL.</p>
      </KosongPkl>
    );
  }
  const r = data.rekap;

  return (
    <div className="space-y-4">
      <HeroStatusPkl ikon={CalendarCheck2} kicker={data.instansi} judul={r?.persen == null ? "Belum ada hari kerja" : `${r.persen}% hadir`} chip={rentang.label}>
        <p className="text-xs font-semibold" style={{ color: "rgba(255,255,255,0.8)" }}>
          {r ? `${r.hariEfektif} hari efektif · ${r.LIBUR} hari libur tidak dihitung` : "—"} · {tglDMY(data.dari)} s/d {tglDMY(data.sampai)}
        </p>
      </HeroStatusPkl>

      <div className="grid grid-cols-5 gap-2">
        {URUTAN.map((k) => (
          <div key={k} className="rounded-2xl px-1 py-2.5 text-center shadow-[0_6px_18px_-14px_rgba(166,27,46,0.5)]" style={{ background: STATUS_CFG[k].bg, color: STATUS_CFG[k].clr }}>
            <p className="text-base font-extrabold tabular-nums lg:text-xl">{r?.[k] ?? 0}</p>
            <p className="text-[10px] font-bold lg:text-[11px]">{STATUS_CFG[k].label}</p>
          </div>
        ))}
      </div>

      <SeksiPkl ikon={ClipboardList} judul="Tidak hadir dan libur" aksi={pilihPeriode}>
        {!r || r.tidakHadir.length === 0 ? (
          <p className="rounded-2xl bg-slate-50 py-6 text-center text-xs font-semibold text-slate-500 dark:bg-slate-900/40 dark:text-slate-400">
            {r && r.hariEfektif > 0 ? "Hadir setiap hari kerja" : "Belum ada data pada periode ini"}
          </p>
        ) : (
          <div className="space-y-1.5">
            {r.tidakHadir.map((t) => (
              <div key={t.tanggal} className="flex items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-900/40">
                <span className="text-[12.5px] font-semibold text-slate-700 dark:text-slate-200">{tglDMY(t.tanggal, { hari: "short" })}</span>
                <span className="rounded-lg px-2 py-0.5 text-[10.5px] font-bold" style={{ background: STATUS_CFG[t.status].bg, color: STATUS_CFG[t.status].clr }}>{STATUS_CFG[t.status].label}</span>
              </div>
            ))}
          </div>
        )}
      </SeksiPkl>
    </div>
  );
}
