"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, Briefcase, ChevronLeft } from "lucide-react";
import { KartuSamping, PanelDesktopShell, PilihanSelect, StatistikRingkas } from "@/components/shared/PanelDesktop";
import { STATUS_PENEMPATAN_CFG, type StatusPenempatan } from "@/components/magang/types";
import { namaSiswa } from "@/lib/nama";
import { PenempatanTable } from "@/components/magang/PenempatanTable";
import type { PenempatanMagang } from "@/components/magang/types";
import { AppEmpty } from "@/components/app/AppUI";
import { useIsAppMode } from "@/lib/pwaInstall";
import { useAutoRefresh } from "@/lib/useAutoRefresh";

export default function GuruMagangPenempatanPage() {
  const router = useRouter();
  const appMode = useIsAppMode();
  const [list, setList] = useState<PenempatanMagang[]>([]);
  const [loading, setLoading] = useState(true);

  const muat = useCallback(() => {
    fetch("/api/magang/penempatan/bimbingan", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setList(Array.isArray(d) ? d : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { muat(); }, [muat]);
  useAutoRefresh(muat);

  const [cari, setCari] = useState("");
  const [status, setStatus] = useState<StatusPenempatan | "">("");
  const [instansi, setInstansi] = useState("");
  const [kelas, setKelas] = useState("");
  const jumlah = (st: StatusPenempatan) => list.filter((p) => p.status === st).length;
  const daftarInstansi = useMemo(() => {
    const peta = new Map<string, { id: string; nama: string; n: number }>();
    list.forEach((p) => {
      const g = peta.get(p.tempatMagang.id) ?? { id: p.tempatMagang.id, nama: p.tempatMagang.namaTempat, n: 0 };
      g.n += 1;
      peta.set(p.tempatMagang.id, g);
    });
    return [...peta.values()].sort((a, b) => a.nama.localeCompare(b.nama, "id", { sensitivity: "base" }));
  }, [list]);
  const kelasOpsi = useMemo(() => Array.from(new Set(list.map((p) => p.siswa.kelas.nama))).sort((a, b) => a.localeCompare(b, "id")), [list]);
  const tersaring = useMemo(() => {
    const k = cari.trim().toLowerCase();
    return list.filter((p) => (!status || p.status === status)
      && (!instansi || p.tempatMagang.id === instansi)
      && (!kelas || p.siswa.kelas.nama === kelas)
      && (!k || namaSiswa(p.siswa.nama ?? p.siswa.user?.nama ?? "").toLowerCase().includes(k) || p.siswa.nis.includes(k) || p.tempatMagang.namaTempat.toLowerCase().includes(k)));
  }, [list, status, instansi, kelas, cari]);
  const bukanBatal = list.length - jumlah("BATAL");
  const persenAktif = bukanBatal > 0 ? Math.round(((jumlah("AKTIF") + jumlah("SELESAI")) / bukanBatal) * 100) : 0;
  const STATUS_OPSI: StatusPenempatan[] = ["AKTIF", "MENUNGGU", "SELESAI", "BATAL"];

  return (
    <>
    <PanelDesktopShell
      judul="Siswa Bimbingan PKL"
      filter={<>
        <PilihanSelect label="Status" value={status} onChange={setStatus}
          options={[{ value: "", label: `Semua (${list.length})` }, ...STATUS_OPSI.map((st) => ({ value: st, label: `${STATUS_PENEMPATAN_CFG[st].label} (${jumlah(st)})` }))]} />
        <PilihanSelect label="Instansi" value={instansi} onChange={setInstansi}
          options={[{ value: "", label: "Semua instansi" }, ...daftarInstansi.map((i) => ({ value: i.id, label: i.nama }))]} />
        <PilihanSelect label="Kelas" value={kelas} onChange={setKelas}
          options={[{ value: "", label: "Semua kelas" }, ...kelasOpsi.map((k) => ({ value: k, label: k }))]} />
      </>}
      sampingAlami
      judulData="Daftar Siswa Bimbingan"
      jumlah={tersaring.length}
      cari={cari}
      onCari={setCari}
      placeholderCari="Cari siswa, NIS, instansi…"
      tabel={!loading && list.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-700">
            <Briefcase size={24} className="text-slate-300 dark:text-slate-500" />
          </div>
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-300">Belum ada siswa bimbingan PKL</p>
          <p className="max-w-sm text-xs text-slate-400">Admin akan menetapkan Anda sebagai pembimbing saat menempatkan siswa ke tempat magang.</p>
        </div>
      ) : <PenempatanTable loading={loading} list={tersaring} canManage={false} tanpaBingkai halamanInstansi />}
      samping={<>
        <KartuSamping judul="Statistik Bimbingan" ikon={<BarChart3 size={18} />}>
          <StatistikRingkas
            persen={persenAktif}
            labelPersen="siswa sudah berjalan PKL"
            status={{ teks: jumlah("MENUNGGU") === 0 ? "Semua terverifikasi" : `${jumlah("MENUNGGU")} menunggu`, ok: jumlah("MENUNGGU") === 0 }}
            segmen={[
              { label: "Aktif", nilai: jumlah("AKTIF"), warna: "#22A06B" },
              { label: "Selesai", nilai: jumlah("SELESAI"), warna: "#D97706" },
              { label: "Menunggu", nilai: jumlah("MENUNGGU"), warna: "#F0566A" },
              { label: "Batal", nilai: jumlah("BATAL"), warna: "#EF4444" },
            ]}
            kaki={[
              { label: "Total siswa", nilai: `${list.length}` },
              { label: "Instansi", nilai: `${daftarInstansi.length}` },
            ]}
          />
        </KartuSamping>
      </>}
    />
    <div className="lg:hidden">

      {appMode ? (
        <div data-pkl-header className="mb-5 lg:hidden">
          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">PKL</p>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Siswa Bimbingan PKL</h1>
        </div>
      ) : (
      <div className="relative -mx-4 -mt-4 lg:hidden" style={{ background: "#D7263D" }}>
        <div data-pkl-header className="relative flex items-center px-4 pb-3 pt-4">
          <button type="button" onClick={() => router.push("/guru/dashboard")}
            className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white active:bg-white/25">
            <ChevronLeft size={18} />
          </button>
          <h1 className="absolute inset-x-0 text-center text-base font-bold text-white">Siswa Bimbingan PKL</h1>
        </div>
        <div className="h-7 rounded-t-[28px] bg-surface dark:bg-[#0F172A]" />
      </div>
      )}

      <div className="mt-0 lg:mt-5">
        {!loading && list.length === 0 && appMode ? (
          <div className="lg:hidden"><AppEmpty icon={Briefcase} title="Belum ada siswa bimbingan PKL" desc="Admin akan menetapkan Anda sebagai pembimbing saat menempatkan siswa ke tempat magang." /></div>
        ) : !loading && list.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-slate-100 bg-white py-16 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-700">
              <Briefcase size={24} className="text-slate-300 dark:text-slate-500" />
            </div>
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-300">Belum ada siswa bimbingan PKL</p>
            <p className="max-w-sm text-xs text-slate-400">Admin akan menetapkan Anda sebagai pembimbing saat menempatkan siswa ke tempat magang.</p>
          </div>
        ) : (
          <PenempatanTable loading={loading} list={list} canManage={false} mobileNative />
        )}
      </div>
    </div>
    </>
  );
}
