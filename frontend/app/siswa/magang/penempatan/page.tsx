"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Building2, ClipboardList, FileText, History, Lock } from "lucide-react";
import { DaftarInstansiList, useDaftarInstansi } from "@/components/magang/DaftarInstansiList";
import { FormInstansiPkl } from "@/components/magang/FormInstansiPkl";
import { PendaftaranPklForm } from "@/components/magang/PendaftaranPklForm";
import { StatusPenempatanSiswa } from "@/components/magang/StatusPenempatanSiswa";
import { STATUS_PENDAFTARAN_CFG, STATUS_PENEMPATAN_CFG, type Instansi, type PendaftaranSaya, type PenempatanMagang } from "@/components/magang/types";
import { useAutoRefresh } from "@/lib/useAutoRefresh";
import { GRADIEN_PKL, KategoriSampingPkl, KosongPkl, SeksiPkl } from "@/components/magang/SeksiPkl";

type Kategori = "daftar" | "penempatan";

const KATEGORI: { key: Kategori; label: string; ikon: typeof Building2 }[] = [
  { key: "daftar", label: "Daftar", ikon: ClipboardList },
  { key: "penempatan", label: "Penempatan", ikon: Building2 },
];

export default function SiswaMagangPenempatanPage() {
  const instansi = useDaftarInstansi();
  const [list, setList] = useState<PenempatanMagang[]>([]);
  const [daftar, setDaftar] = useState<PendaftaranSaya | null>(null);
  const [loading, setLoading] = useState(true);
  const [kategoriPilihan, setKategori] = useState<Kategori | null>(null);
  const [pilihanManual, setDipilih] = useState<Instansi | null | undefined>(undefined);

  const reload = useCallback(() => {
    Promise.all([
      fetch("/api/magang/penempatan/saya", { cache: "no-store" }).then((r) => r.json()).then((d) => setList(Array.isArray(d) ? d : [])),
      fetch("/api/magang/pendaftaran/saya", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => setDaftar(d?.profil ? d : null)),
    ]).catch(() => {}).finally(() => setLoading(false));
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const berjalan = list.find((p) => p.status === "AKTIF") ?? list.find((p) => p.status === "MENUNGGU");
  const riwayat = list.filter((p) => p.status === "SELESAI" || p.status === "BATAL");
  const terverifikasi = daftar?.pendaftaran?.status === "DITERIMA";
  const kategori: Kategori = kategoriPilihan ?? (berjalan || terverifikasi ? "penempatan" : "daftar");
  const bolehIsi = kategori === "penempatan" && !berjalan && terverifikasi;
  const menungguAdmin = daftar?.pendaftaran?.status === "MENUNGGU" || berjalan?.status === "MENUNGGU";
  useAutoRefresh(reload, 3_000, menungguAdmin);

  const rencanaId = daftar?.pendaftaran?.tempatMagangId ?? null;
  const rencana = instansi.list.find((x) => x.id === rencanaId) ?? null;
  const dipilih = pilihanManual === undefined ? rencana : pilihanManual;

  function terkirim() {
    setDipilih(undefined);
    reload();
    instansi.reload();
  }

  const panelDaftar = loading ? (
    <div className="h-96 animate-pulse rounded-3xl bg-white dark:bg-[#1E293B]" />
  ) : !daftar ? (
    <KosongPkl ikon={Lock} judul="Profil siswa tidak ditemukan">
      <p className="text-xs text-slate-500 dark:text-slate-400">Hubungi admin.</p>
    </KosongPkl>
  ) : (
    <PendaftaranPklForm data={daftar} onChange={(d) => { setDaftar(d); setDipilih(undefined); instansi.reload(); }} instansi={instansi.list} instansiLoading={instansi.loading}
      onLanjut={() => setKategori("penempatan")} />
  );

  const panelPenempatan = (
    <div className="flex flex-col gap-4 [&>*:last-child]:flex-1">
      {loading ? (
        <div className="h-72 animate-pulse rounded-3xl bg-white dark:bg-[#1E293B]" />
      ) : berjalan ? (
        <StatusPenempatanSiswa p={berjalan} onChanged={reload} />
      ) : !terverifikasi ? (
        <KosongPkl ikon={Lock} judul="Penempatan belum bisa diisi">
          <p className="max-w-sm text-xs text-slate-600 dark:text-slate-300">
            {!daftar?.pendaftaran
              ? "Kamu belum mendaftar PKL. Isi formulir di kategori Daftar terlebih dahulu."
              : `Status pendaftaran: ${STATUS_PENDAFTARAN_CFG[daftar.pendaftaran.status].label}. Penempatan terbuka setelah pendaftaran diverifikasi admin.`}
          </p>
          <button type="button" data-keep-style onClick={() => setKategori("daftar")} className="mt-1 inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold"
            style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
            Buka Daftar <ArrowRight size={14} />
          </button>
        </KosongPkl>
      ) : (
        <>
        <div className="relative flex items-start gap-4 overflow-hidden rounded-3xl p-5 shadow-[0_18px_40px_-22px_rgba(166,27,46,0.9)]" style={{ background: GRADIEN_PKL, color: "#FFFFFF" }}>
          <span className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}><FileText size={20} /></span>
          <div className="relative min-w-0 flex-1">
            <p className="text-sm font-extrabold" style={{ color: "#FFFFFF" }}>Ambil surat permohonan PKL</p>
            <p className="mt-0.5 text-xs leading-relaxed" style={{ color: "rgba(255,255,255,0.85)" }}>
              Pendaftaranmu sudah diverifikasi. Ambil surat permohonan PKL di <b>Lab AKL</b>, serahkan ke instansi, lalu isi form penempatan di bawah ini beserta bukti surat dari instansi.
            </p>
          </div>
        </div>
        <FormInstansiPkl key={dipilih?.id ?? "manual"} awal={dipilih} onTerkirim={terkirim} />
        </>
      )}

      {riwayat.length > 0 && (
        <SeksiPkl ikon={History} judul="Riwayat Penempatan">
          <div className="space-y-2">
            {riwayat.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-800">
                <p className="min-w-0 truncate text-sm font-bold text-slate-900 dark:text-white">{p.tempatMagang.namaTempat}</p>
                <span className="shrink-0 rounded-xl px-2.5 py-1 text-[10px] font-bold" style={{ background: STATUS_PENEMPATAN_CFG[p.status].bg, color: STATUS_PENEMPATAN_CFG[p.status].clr }}>
                  {STATUS_PENEMPATAN_CFG[p.status].label}
                </span>
              </div>
            ))}
          </div>
        </SeksiPkl>
      )}
    </div>
  );

  return (
    <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-stretch">
      <div>
      <KategoriSampingPkl value={kategori} onChange={setKategori}
        items={KATEGORI.map((k) => ({ ...k, warna: k.key === "daftar" ? "#D7263D" : "#2962FF" }))} />

      <div className="isolate flex gap-1.5 rounded-2xl bg-white p-1.5 shadow-sm dark:bg-slate-800 lg:hidden">
        {KATEGORI.map((k) => {
          const aktif = kategori === k.key;
          return (
            <button key={k.key} type="button" onClick={() => setKategori(k.key)}
              className="relative flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-bold transition-colors"
              style={{ color: aktif ? "#fff" : "#94a3b8" }}>
              {aktif && (
                <motion.span layoutId="penempatanPklTabPill" className="absolute inset-0 rounded-xl"
                  style={{ background: "#D7263D" }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
              )}
              <span className="relative z-10 flex items-center gap-1.5"><k.ikon size={15} /> {k.label}</span>
            </button>
          );
        })}
      </div>
      </div>

    <div className="grid grid-cols-1 items-start gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-stretch 2xl:grid-cols-[minmax(0,1fr)_23rem]">
      {kategori === "daftar" ? panelDaftar : panelPenempatan}

      <div className="xl:relative xl:min-h-[38rem]">
      <div className="flex flex-col xl:absolute xl:inset-0">
      <DaftarInstansiList penuh list={instansi.list} loading={instansi.loading} judul="Daftar Instansi PKL" mode={kategori === "penempatan" ? "ditempati" : "daftar"}
        onPilih={bolehIsi ? (i) => { setDipilih(i); window.scrollTo({ top: 0, behavior: "smooth" }); } : undefined}
        pilihId={kategori === "penempatan" ? dipilih?.id ?? null : null}
        jenisKelaminSiswa={daftar?.profil.jenisKelamin} />
      </div>
      </div>
    </div>
    </div>
  );
}
