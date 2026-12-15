"use client";

import { JudulKolom } from "@/components/shared/JudulKolom";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { BarChart3, CheckCircle2, ClipboardList, Clock, Search, Users, XCircle } from "lucide-react";
import { KartuSamping, PanelDesktopShell, PilihanSelect, StatistikRingkas } from "@/components/shared/PanelDesktop";
import { useToast } from "@/components/shared/ToastSystem";
import { PendaftarTempatModal, namaPendaftar } from "@/components/magang/PendaftarTempatModal";
import { DaftarInstansiList, useDaftarInstansi } from "@/components/magang/DaftarInstansiList";
import { BelumDaftarPklCard } from "@/components/magang/BelumDaftarPklCard";
import { KuotaTerpenuhiChip } from "@/components/magang/KuotaTerpenuhiChip";
import { UnduhRekapPklButton } from "@/components/magang/UnduhRekapPklButton";
import { TablePager, usePagedList } from "@/components/shared/TablePager";
import { StatusFilterCard, type StatusFilterItem } from "@/components/magang/StatusFilterCard";
import { TolakPendaftaranModal } from "@/components/magang/TolakPendaftaranModal";
import { pesanError } from "@/components/magang/pkl-form-ui";
import { STATUS_PENDAFTARAN_CFG, type PendaftaranMagang, type StatusPendaftaran } from "@/components/magang/types";
import { useAutoRefresh } from "@/lib/useAutoRefresh";

const TABS: Omit<StatusFilterItem<StatusPendaftaran | "">, "count">[] = [
  { value: "", label: "Semua", bg: "#E0F2FE", clr: "#0EA5E9", icon: Users },
  { value: "MENUNGGU", label: "Menunggu", bg: STATUS_PENDAFTARAN_CFG.MENUNGGU.bg, clr: STATUS_PENDAFTARAN_CFG.MENUNGGU.clr, icon: Clock },
  { value: "DITERIMA", label: "Terverifikasi", bg: STATUS_PENDAFTARAN_CFG.DITERIMA.bg, clr: STATUS_PENDAFTARAN_CFG.DITERIMA.clr, icon: CheckCircle2 },
  { value: "DITOLAK", label: "Ditolak", bg: STATUS_PENDAFTARAN_CFG.DITOLAK.bg, clr: STATUS_PENDAFTARAN_CFG.DITOLAK.clr, icon: XCircle },
];

const namaSiswa = namaPendaftar;
const TANPA = "__tanpa__";
const GRID_COLS = "2.5rem minmax(10rem,1.6fr) 4.5rem 6.5rem minmax(8rem,1fr) 9.5rem";

function GenderChip({ jk }: { jk?: string | null }) {
  const label = jk === "Perempuan" ? "Putri" : jk === "Laki-laki" ? "Putra" : "Putra/Putri";
  const style = jk === "Perempuan" ? { background: "#FEE2E2", color: "#DB2777" } : jk === "Laki-laki" ? { background: "#E0F2FE", color: "#0EA5E9" } : { background: "#FDECEE", color: "#D7263D" };
  return <span className="w-fit rounded-lg px-2 py-0.5 text-[10px] font-bold" style={style}>{label}</span>;
}

export default function AdminPendaftaranPklPage() {
  const toast = useToast();
  const instansi = useDaftarInstansi();
  const [list, setList] = useState<PendaftaranMagang[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<StatusPendaftaran | "">("");
  const [q, setQ] = useState("");
  const [kelasFilter, setKelasFilter] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tolakTarget, setTolakTarget] = useState<PendaftaranMagang | null>(null);
  const [bukaKey, setBukaKey] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/magang/pendaftaran", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setList(Array.isArray(d) ? d : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load);

  async function aksi(p: PendaftaranMagang, jenis: "terima" | "tolak" | "batal-verifikasi", body?: object) {
    setBusyId(p.id);
    try {
      const res = await fetch(`/api/magang/pendaftaran/${p.id}/${jenis}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body ?? {}),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) { toast.error(pesanError(d, "Gagal memproses pendaftaran"), ""); return false; }
      if (Array.isArray(d)) setList(d);
      const pesan = { terima: "Pendaftaran diverifikasi", tolak: "Pendaftaran ditolak", "batal-verifikasi": "Verifikasi dibatalkan" }[jenis];
      toast.success(pesan, namaSiswa(p));
      return true;
    } finally {
      setBusyId(null);
    }
  }

  async function batalVerifikasi(p: PendaftaranMagang) {
    const ok = await toast.confirm("Batalkan verifikasi?", `Pendaftaran ${namaSiswa(p)} kembali berstatus menunggu.`, "Ya, batalkan");
    if (ok) await aksi(p, "batal-verifikasi");
  }

  const hitung = useMemo(() => ({
    MENUNGGU: list.filter((p) => p.status === "MENUNGGU").length,
    DITERIMA: list.filter((p) => p.status === "DITERIMA").length,
    DITOLAK: list.filter((p) => p.status === "DITOLAK").length,
    "": list.length,
  }), [list]);

  const grup = useMemo(() => {
    const k = q.trim().toLowerCase();
    const map = new Map<string, { key: string; nama: string; kuota: number | null; jenisKelamin: string | null; rows: PendaftaranMagang[] }>();
    list
      .filter((p) => (tab ? p.status === tab : true))
      .filter((p) => !kelasFilter || p.siswa?.kelas?.nama === kelasFilter)
      .filter((p) => !k
        || namaSiswa(p).toLowerCase().includes(k)
        || (p.siswa?.nis ?? "").includes(k)
        || (p.siswa?.kelas?.nama ?? "").toLowerCase().includes(k)
        || (p.tempatMagang?.namaTempat ?? "").toLowerCase().includes(k))
      .forEach((p) => {
        const key = p.tempatMagang?.id ?? TANPA;
        const g = map.get(key) ?? { key, nama: p.tempatMagang?.namaTempat ?? "Belum memilih tempat PKL", kuota: p.tempatMagang?.kuota ?? null, jenisKelamin: p.tempatMagang?.jenisKelamin ?? null, rows: [] };
        g.rows.push(p);
        map.set(key, g);
      });
    const cmpSiswa = (a: PendaftaranMagang, b: PendaftaranMagang) =>
      (a.siswa?.kelas?.nama ?? "").localeCompare(b.siswa?.kelas?.nama ?? "", "id") || namaSiswa(a).localeCompare(namaSiswa(b), "id", { sensitivity: "base" });
    return [...map.values()]
      .map((g) => ({ ...g, rows: g.rows.sort(cmpSiswa) }))
      .filter((g) => !genderFilter || (genderFilter === "campur" ? !g.jenisKelamin : g.jenisKelamin === genderFilter))
      .sort((a, b) => Number(a.key === TANPA) - Number(b.key === TANPA) || a.nama.localeCompare(b.nama, "id", { sensitivity: "base" }));
  }, [list, tab, q, kelasFilter, genderFilter]);

  const kelasOpsi = useMemo(() => Array.from(new Set(list.map((p) => p.siswa?.kelas?.nama).filter((k): k is string => !!k))).sort((a, b) => a.localeCompare(b, "id")), [list]);
  const persenVerif = list.length > 0 ? Math.round((hitung.DITERIMA / list.length) * 100) : 0;

  const grupBuka = bukaKey ? grup.find((g) => g.key === bukaKey) ?? null : null;
  const pg = usePagedList(grup, `${tab}|${q}|${kelasFilter}|${genderFilter}`);
  const kuotaPeta = useMemo(() => new Map(instansi.list.map((i) => [i.id, i])), [instansi.list]);

  const tabelInstansi = (
          <div className="overflow-x-auto">
            <div className="min-w-[720px]">
              <div className="grid items-center gap-3 px-4 py-3" style={{ gridTemplateColumns: GRID_COLS, backgroundColor: "#0F172A" }}>
                <span className="text-center text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom tengah>No</JudulKolom></span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom>Nama Instansi</JudulKolom></span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom>Kuota</JudulKolom></span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom>Gender</JudulKolom></span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom>Status</JudulKolom></span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-white"><JudulKolom>Siswa</JudulKolom></span>
              </div>
              {loading ? (
                <div className="space-y-2 p-4">
                  {[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-700" />)}
                </div>
              ) : grup.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm font-semibold text-slate-500 dark:text-slate-400">Tidak ada pendaftaran</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-700/40">
                  {pg.pageItems.map((g, idx) => {
                    const jumlah = (st: StatusPendaftaran) => g.rows.filter((r) => r.status === st).length;
                    const tanpa = g.key === TANPA;
                    return (
                      <div key={g.key} className="grid items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/50"
                        style={{ gridTemplateColumns: GRID_COLS }}>
                        <span className="text-center text-xs font-bold text-slate-400">{pg.start + idx}</span>
                        <p className={`truncate text-sm font-bold ${tanpa ? "text-slate-500 dark:text-slate-400" : "text-slate-800 dark:text-white"}`} title={g.nama}>{g.nama}</p>
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{tanpa ? "-" : kuotaPeta.has(g.key) ? `${kuotaPeta.get(g.key)!.terisi}/${g.kuota ?? "-"}` : g.kuota ?? "-"}</span>
                        {tanpa ? <span className="text-xs text-slate-400">-</span> : <GenderChip jk={g.jenisKelamin} />}
                        <div className="flex flex-wrap gap-1">
                          {kuotaPeta.get(g.key)?.penuh && <KuotaTerpenuhiChip />}
                          {(["MENUNGGU", "DITERIMA", "DITOLAK"] as StatusPendaftaran[]).map((st) => {
                            const n = jumlah(st);
                            if (!n) return null;
                            const cfg = STATUS_PENDAFTARAN_CFG[st];
                            return (
                              <span key={st} className="rounded-lg px-2 py-0.5 text-[10px] font-bold" style={{ background: cfg.bg, color: cfg.clr }}>
                                {n} {st === "MENUNGGU" ? "menunggu" : st === "DITERIMA" ? "terverifikasi" : "ditolak"}
                              </span>
                            );
                          })}
                        </div>
                        <div className="flex justify-start">
                          <button type="button" onClick={() => setBukaKey(g.key)}
                            className="flex h-8 items-center gap-1.5 rounded-lg bg-[#D7263D] px-3 text-xs font-bold text-white">
                            <Users size={13} /> Lihat siswa ({g.rows.length})
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
  );

  return (
    <>
    <PanelDesktopShell
      judul="Pendaftaran PKL"
      aksi={<UnduhRekapPklButton className="px-4" />}
      filter={<>
        <PilihanSelect label="Status" value={tab} onChange={setTab}
          options={TABS.map((t) => ({ value: t.value, label: `${t.label} (${hitung[t.value]})` }))} />
        <PilihanSelect label="Kelas" value={kelasFilter} onChange={setKelasFilter}
          options={[{ value: "", label: "Semua kelas" }, ...kelasOpsi.map((k) => ({ value: k, label: k }))]} />
        <PilihanSelect label="Kebutuhan Instansi" value={genderFilter} onChange={setGenderFilter}
          options={[{ value: "", label: "Semua" }, { value: "Laki-laki", label: "Putra" }, { value: "Perempuan", label: "Putri" }, { value: "campur", label: "Putra/Putri" }]} />
        <BelumDaftarPklCard kotak />
      </>}
      kolomFilter={4}
      sampingIkutTinggi
      judulData="Daftar Instansi"
      jumlah={grup.length}
      cari={q}
      onCari={setQ}
      placeholderCari="Cari tempat, siswa, NIS, kelas…"
      tabel={<>
        {tabelInstansi}
        {!loading && <TablePager pg={pg} className="px-5 py-3" />}
      </>}
      samping={<>
        <KartuSamping judul="Statistik Pendaftaran" ikon={<BarChart3 size={18} />}>
          <StatistikRingkas
            persen={persenVerif}
            labelPersen="pendaftar terverifikasi"
            status={{ teks: hitung.MENUNGGU === 0 ? "Semua diproses" : `${hitung.MENUNGGU} menunggu`, ok: hitung.MENUNGGU === 0 }}
            segmen={[
              { label: "Terverifikasi", nilai: hitung.DITERIMA, warna: "#22A06B" },
              { label: "Menunggu", nilai: hitung.MENUNGGU, warna: "#F0566A" },
              { label: "Ditolak", nilai: hitung.DITOLAK, warna: "#EF4444" },
            ]}
            kaki={[
              { label: "Total pendaftar", nilai: `${list.length}` },
              { label: "Instansi dipilih", nilai: `${grup.filter((g) => g.key !== TANPA).length}` },
            ]}
          />
        </KartuSamping>
        <DaftarInstansiList list={instansi.list} loading={instansi.loading} pagerLengkap />
      </>}
    />
    <div className="grid grid-cols-1 items-start gap-5 lg:hidden">
      <div className="flex min-w-0 flex-col gap-4">
        <StatusFilterCard items={TABS.map((t) => ({ ...t, count: hitung[t.value] }))} value={tab} onChange={setTab} aksi={<UnduhRekapPklButton />} />
        <BelumDaftarPklCard />
      </div>

      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: "#E0F2FE", color: "#0EA5E9" }}><ClipboardList size={18} /></span>
          <p className="min-w-0 flex-1 text-base font-extrabold text-slate-900 dark:text-white">Pendaftaran PKL</p>
          <div className="relative w-full sm:w-72">
            <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari tempat, siswa, NIS, kelas…"
              className="h-10 w-full rounded-xl border-0 bg-slate-50 pl-9 pr-3 text-sm font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D7263D] dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400" />
          </div>
        </div>



        <div className="space-y-2 md:hidden">
          {loading ? (
            [0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-700" />)
          ) : grup.length === 0 ? (
            <p className="py-10 text-center text-sm font-semibold text-slate-500 dark:text-slate-400">Tidak ada pendaftaran</p>
          ) : pg.pageItems.map((g) => (
            <div key={g.key} className="rounded-3xl bg-white p-3.5 shadow-[0_4px_16px_-6px_rgba(15,23,42,0.14)] dark:bg-[#1E293B]">
              <p className={`text-sm font-bold ${g.key === TANPA ? "text-slate-500 dark:text-slate-400" : "text-slate-800 dark:text-white"}`}>{g.nama}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1">
                {g.key !== TANPA && <span className="rounded-lg bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-600 dark:text-slate-200">Kuota {kuotaPeta.has(g.key) ? `${kuotaPeta.get(g.key)!.terisi}/${g.kuota ?? "-"}` : g.kuota ?? "-"}</span>}
                {g.key !== TANPA && <GenderChip jk={g.jenisKelamin} />}
                {kuotaPeta.get(g.key)?.penuh && <KuotaTerpenuhiChip />}
                {(["MENUNGGU", "DITERIMA", "DITOLAK"] as StatusPendaftaran[]).map((st) => {
                  const n = g.rows.filter((r) => r.status === st).length;
                  if (!n) return null;
                  const cfg = STATUS_PENDAFTARAN_CFG[st];
                  return (
                    <span key={st} className="rounded-lg px-2 py-0.5 text-[10px] font-bold" style={{ background: cfg.bg, color: cfg.clr }}>
                      {n} {st === "MENUNGGU" ? "menunggu" : st === "DITERIMA" ? "terverifikasi" : "ditolak"}
                    </span>
                  );
                })}
              </div>
              <button type="button" onClick={() => setBukaKey(g.key)}
                className="mt-2.5 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#D7263D] text-xs font-bold text-white">
                <Users size={13} /> Lihat siswa ({g.rows.length})
              </button>
            </div>
          ))}
        </div>

        <div className="hidden overflow-hidden rounded-2xl border border-slate-100 dark:border-slate-700 md:block">
          {tabelInstansi}
        </div>
        {!loading && <TablePager pg={pg} className="mt-3" />}
      </div>

      <DaftarInstansiList list={instansi.list} loading={instansi.loading} pagerLengkap />
    </div>

      <AnimatePresence>
        {grupBuka && (
          <PendaftarTempatModal judul={grupBuka.nama} rows={grupBuka.rows} busyId={busyId}
            onTerima={(p) => aksi(p, "terima")} onTolak={setTolakTarget} onBatal={batalVerifikasi}
            onClose={() => setBukaKey(null)} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {tolakTarget && (
          <TolakPendaftaranModal onClose={() => setTolakTarget(null)}
            onTolak={async (alasan) => { if (await aksi(tolakTarget, "tolak", { alasan })) setTolakTarget(null); }} />
        )}
      </AnimatePresence>
    </>
  );
}
