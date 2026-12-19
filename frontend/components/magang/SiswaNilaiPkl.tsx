"use client";

import { useCallback, useEffect, useState } from "react";
import { Award, Building2, CalendarCheck, ChevronDown, ClipboardList, Download, Loader2, MessageSquareText, Printer, RefreshCw, Trophy, UserCheck } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";
import { namaOrang } from "@/lib/nama";
import { HeroStatusPkl, KosongPkl, SeksiPkl } from "./SeksiPkl";

type Aspek = { id: string; label: string };
type Elemen = { id: string; nama: string; kelompok: { nama: string; aspek: Aspek[] }[] };
type Penempatan = {
  penempatanId: string;
  tp: string;
  instansi: string;
  pembimbingSekolah: string | null;
  pembimbingDudi: string | null;
  tanggalMulai: string;
  tanggalSelesai: string | null;
  divisi: string | null;
  skor: Record<string, number>;
  elemen: Record<string, number | null>;
  nilaiDudi: number | null;
  predikatDudi: string | null;
  laporDiri: { id: string; nama: string; nilai: number | null }[];
  nilaiAkhir: number | null;
  predikat: string | null;
  kehadiran: { sakit: number; izin: number; alpa: number };
  catatan: string | null;
  lengkap: boolean;
};
type Data = { mode: "DUDI" | "LAPOR_DIRI_DUDI"; elemen: Elemen[]; penempatan: Penempatan[] };

const WARNA_ELEMEN = ["#2962FF", "#0EA5E9", "#7C3AED", "#D7263D"];

function fmt(n: number | null | undefined) {
  if (n === null || n === undefined) return "–";
  return Number.isInteger(n) ? String(n) : n.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

function tgl(iso: string | null) {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
}

const kapital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function WarnaPredikat({ p }: { p: string | null }) {
  if (!p) return <span className="text-[11px] font-semibold text-slate-400">Belum lengkap</span>;
  const w = p === "Sangat Baik" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
    : p === "Baik" ? "bg-[#2962FF]/12 text-[#1745B0] dark:text-[#93C5FD]"
    : p === "Cukup Baik" ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
    : "bg-rose-500/15 text-rose-700 dark:text-rose-300";
  return <span className={`inline-block rounded-lg px-2.5 py-1 text-[11.5px] font-extrabold ${w}`}>{p}</span>;
}

export function SiswaNilaiPkl() {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [galat, setGalat] = useState(false);
  const [pilih, setPilih] = useState(0);
  const [buka, setBuka] = useState<string | null>(null);
  const [unduh, setUnduh] = useState<string | null>(null);

  const muat = useCallback(() => {
    setGalat(false);
    setData(null);
    fetch("/api/magang/penilaian-saya", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok) throw new Error(typeof d?.message === "string" ? d.message : "Gagal memuat nilai");
        setData(d as Data);
      })
      .catch(() => setGalat(true));
  }, []);

  useEffect(() => { muat(); }, [muat]);

  async function ambilPdf(p: Penempatan, jenis: "lembar" | "sertifikat") {
    setUnduh(jenis);
    try {
      const r = await fetch(`/api/magang/penilaian-saya/${encodeURIComponent(p.penempatanId)}/${jenis}`, { cache: "no-store" });
      if (!r.ok) {
        const d = await r.json().catch(() => null);
        throw new Error(typeof d?.message === "string" ? d.message : "Coba lagi");
      }
      const blob = await r.blob();
      const nama = /filename="?([^";]+)"?/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? (jenis === "sertifikat" ? "Sertifikat_PKL.pdf" : "Lembar_Penilaian_PKL.pdf");
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = nama;
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (e) {
      toast.error(jenis === "sertifikat" ? "Gagal mengunduh sertifikat" : "Gagal mengunduh lembar penilaian", e instanceof Error ? e.message : "Coba lagi");
    } finally {
      setUnduh(null);
    }
  }

  if (galat) {
    return (
      <KosongPkl ikon={Trophy} judul="Nilai PKL gagal dimuat">
        <button type="button" onClick={muat} className="flex items-center gap-1.5 rounded-xl bg-[#2962FF]/10 px-4 py-2.5 text-[13px] font-bold text-[#1745B0] dark:bg-[#2962FF]/25 dark:text-[#93C5FD]">
          <RefreshCw size={14} /> Coba lagi
        </button>
      </KosongPkl>
    );
  }
  if (!data) return <div className="flex justify-center rounded-3xl bg-white py-20 dark:bg-[#1E293B]"><Loader2 className="animate-spin text-[#2962FF]" /></div>;
  if (data.penempatan.length === 0) {
    return (
      <KosongPkl ikon={Trophy} judul="Belum ada nilai PKL">
        <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">Nilai muncul setelah Anda ditempatkan PKL dan instansi atau guru pembimbing mengisi lembar penilaian.</p>
      </KosongPkl>
    );
  }

  const p = data.penempatan[Math.min(pilih, data.penempatan.length - 1)];
  const adaLaporDiri = data.mode === "LAPOR_DIRI_DUDI" && p.laporDiri.length > 0;
  const tombol = "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-bold transition-opacity hover:opacity-90 disabled:opacity-50";

  return (
    <div className="space-y-4">
      {data.penempatan.length > 1 && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {data.penempatan.map((x, i) => (
            <button key={x.penempatanId} type="button" data-keep-style onClick={() => { setPilih(i); setBuka(null); }}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-bold transition-colors ${i === pilih ? "bg-[#D7263D] text-white" : "bg-white text-slate-600 dark:bg-[#1E293B] dark:text-slate-300"}`}>
              <Building2 size={14} /> {x.instansi}
            </button>
          ))}
        </div>
      )}

      <HeroStatusPkl ikon={Trophy} kicker={`Nilai PKL · TP ${p.tp}`} judul={p.instansi}
        chip={p.predikat ?? (p.lengkap ? undefined : "Sedang dinilai")}>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <div>
            <p className="text-[11.5px] font-semibold" style={{ color: "rgba(255,255,255,0.75)" }}>{adaLaporDiri ? "Nilai akhir (Lapor Diri + DU/DI)" : "Nilai akhir"}</p>
            <p className="text-4xl font-extrabold leading-none tabular-nums" style={{ color: "#FFFFFF" }}>{fmt(p.nilaiAkhir)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" data-keep-style disabled={unduh !== null} onClick={() => ambilPdf(p, "lembar")} className={tombol}
              style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
              {unduh === "lembar" ? <Loader2 size={15} className="animate-spin" /> : <Printer size={15} />} Lembar Penilaian
            </button>
            <button type="button" data-keep-style disabled={unduh !== null || !p.lengkap} onClick={() => ambilPdf(p, "sertifikat")} className={tombol}
              title={p.lengkap ? "Unduh sertifikat PKL" : "Sertifikat tersedia setelah semua aspek dinilai"}
              style={{ background: "rgba(255,255,255,0.96)", color: "#A61B2E" }}>
              {unduh === "sertifikat" ? <Loader2 size={15} className="animate-spin" /> : <Award size={15} />} Sertifikat
            </button>
          </div>
        </div>
        {!p.lengkap && (
          <p className="mt-3 text-[12px]" style={{ color: "rgba(255,255,255,0.8)" }}>Penilaian belum lengkap. Sertifikat bisa diunduh setelah ke-12 aspek dinilai.</p>
        )}
      </HeroStatusPkl>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          {adaLaporDiri && (
            <SeksiPkl ikon={ClipboardList} judul="Komponen Nilai">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {[...p.laporDiri.map((k) => ({ id: k.id, nama: k.nama, nilai: k.nilai })), { id: "dudi", nama: "Nilai DU/DI", nilai: p.nilaiDudi }].map((k) => (
                  <div key={k.id} className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/50">
                    <p className="truncate text-[11.5px] font-bold text-slate-500 dark:text-slate-400">{k.nama}</p>
                    <p className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">{fmt(k.nilai)}</p>
                  </div>
                ))}
              </div>
            </SeksiPkl>
          )}

          <SeksiPkl ikon={Trophy} judul="Lembar Penilaian DU/DI" aksi={<WarnaPredikat p={p.predikatDudi} />}>
            <div className="space-y-2.5">
              {data.elemen.map((e, ei) => {
                const warna = WARNA_ELEMEN[ei % WARNA_ELEMEN.length];
                const nilai = p.elemen[e.id] ?? null;
                const terbuka = buka === e.id;
                const aspek = e.kelompok.flatMap((k) => k.aspek);
                return (
                  <div key={e.id} className="overflow-hidden rounded-2xl bg-slate-50 dark:bg-slate-800/50">
                    <button type="button" data-keep-style onClick={() => setBuka(terbuka ? null : e.id)} className="flex w-full items-center gap-3 p-3 text-left">
                      <span className="flex h-9 w-10 shrink-0 items-center justify-center rounded-xl text-[12px] font-extrabold text-white" style={{ background: warna }}>E{ei + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-extrabold leading-snug text-slate-800 dark:text-slate-100">{kapital(e.nama)}</span>
                        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                          <span className="block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, nilai ?? 0))}%`, background: warna }} />
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-lg font-extrabold leading-none tabular-nums" style={{ color: warna }}>{fmt(nilai)}</span>
                        <span className="text-[10px] font-semibold text-slate-400">rata-rata</span>
                      </span>
                      <ChevronDown size={16} className={`shrink-0 text-slate-400 transition-transform ${terbuka ? "rotate-180" : ""}`} />
                    </button>
                    {terbuka && (
                      <ol className="space-y-1.5 border-t border-slate-200/70 px-3 pb-3 pt-2.5 dark:border-slate-700/60">
                        {aspek.map((a) => (
                          <li key={a.id} className="flex items-start gap-2.5 text-[12.5px] leading-snug">
                            <span className="w-5 shrink-0 text-right font-extrabold text-slate-400">{a.id.slice(1)}.</span>
                            <span className="min-w-0 flex-1 text-slate-700 dark:text-slate-200">{kapital(a.label)}</span>
                            <span className="w-10 shrink-0 text-right font-extrabold tabular-nums text-slate-900 dark:text-white">{fmt(p.skor[a.id])}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                );
              })}
              <div className="flex items-center justify-between rounded-2xl px-3 py-2.5" style={{ background: "#0F172A" }}>
                <span className="text-[12.5px] font-bold" style={{ color: "#FFFFFF" }}>Nilai DU/DI</span>
                <span className="text-lg font-extrabold tabular-nums" style={{ color: "#FFFFFF" }}>{fmt(p.nilaiDudi)}</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Rubrik: 91–100 Sangat Baik · 81–90 Baik · 71–80 Cukup Baik · 0–70 Kurang Baik</p>
            </div>
          </SeksiPkl>
        </div>

        <div className="space-y-4">
          <SeksiPkl ikon={UserCheck} judul="Info PKL">
            <dl className="space-y-2.5 text-[12.5px]">
              {[
                ["Periode", p.tanggalSelesai ? `${tgl(p.tanggalMulai)} – ${tgl(p.tanggalSelesai)}` : `Sejak ${tgl(p.tanggalMulai)}`],
                ["Divisi / pekerjaan", p.divisi || "-"],
                ["Pembimbing DU/DI", p.pembimbingDudi || "-"],
                ["Guru pembimbing", p.pembimbingSekolah ? namaOrang(p.pembimbingSekolah) : "-"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] font-bold text-slate-400">{k}</dt>
                  <dd className="font-semibold text-slate-800 dark:text-slate-100">{v}</dd>
                </div>
              ))}
            </dl>
          </SeksiPkl>

          <SeksiPkl ikon={CalendarCheck} judul="Kehadiran">
            <div className="grid grid-cols-3 gap-2">
              {([["Sakit", p.kehadiran.sakit], ["Ijin", p.kehadiran.izin], ["Tanpa ket.", p.kehadiran.alpa]] as const).map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-slate-50 p-2.5 text-center dark:bg-slate-800/50">
                  <p className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">{v}</p>
                  <p className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400">{k} (hari)</p>
                </div>
              ))}
            </div>
          </SeksiPkl>

          <SeksiPkl ikon={MessageSquareText} judul="Catatan Guru Pembimbing">
            <p className="whitespace-pre-line text-[13px] leading-relaxed text-slate-700 dark:text-slate-200">{p.catatan?.trim() || "Belum ada catatan."}</p>
          </SeksiPkl>

          {p.lengkap && (
            <button type="button" data-keep-style disabled={unduh !== null} onClick={() => ambilPdf(p, "sertifikat")}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-[13.5px] font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60 lg:hidden">
              {unduh === "sertifikat" ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Unduh Sertifikat PKL
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
