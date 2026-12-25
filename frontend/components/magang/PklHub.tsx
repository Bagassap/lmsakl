"use client";

import { useEffect, useMemo, useState, type ComponentType } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Award, BarChart3, Briefcase, Building2, ChevronDown, ChevronLeft, ChevronRight, ClipboardCheck, ClipboardList, ClipboardPen, Lock, MapPinned, LogIn, LogOut, Trophy } from "lucide-react";
import type { Tone3D } from "@/components/shared/Icon3D";
import { RiwayatAbsenPkl } from "./RiwayatAbsenPkl";
import { LoadingState } from "@/components/shared/LoadingState";
import { LaporDiriSiswaList } from "./LaporDiriSiswaList";

type Role = "admin" | "guru" | "siswa";

type Sub = { key: string; label: string; href: string; icon: typeof Building2; tone: Tone3D; Comp: ComponentType };

const WARNA: Record<Tone3D, string> = { violet: "#2962FF", amber: "#D97706", emerald: "#22A06B", sky: "#0EA5E9" } as Record<Tone3D, string>;
const HERO = "linear-gradient(180deg, #A61B2E 0%, #D7263D 50%, #A61B2E 100%)";

const KETERANGAN: Record<string, string> = {
  "admin:pendaftaran": "Verifikasi siswa yang mendaftar",
  "admin:penempatan": "Instansi, surat, dan pembimbing",
  "admin:absensi": "Kehadiran siswa di tempat PKL",
  "admin:rekap": "Rekap kehadiran dan laporan",
  "guru:penempatan": "Siswa bimbingan dan instansinya",
  "guru:absensi": "Pantau kehadiran siswa bimbingan",
  "guru:rekap": "Rekap kehadiran dan laporan",
  "siswa:penempatan": "Daftar PKL dan isi data instansi",
  "siswa:instansi": "Lihat instansi dan sisa kuota",
  "siswa:absensi": "Absen datang dan pulang",
  "siswa:rekap": "Riwayat kehadiran PKL",
  "siswa:nilai": "Nilai PKL per elemen dan aspek",
  "siswa:sertifikat": "Lihat dan unduh sertifikat PKL",
  "admin:sertifikat": "Nomor dan cetak sertifikat PKL",
  "guru:sertifikat": "Sertifikat PKL siswa bimbingan",
  "admin:penilaian": "Nilai PKL dari instansi",
  "guru:penilaian": "Nilai PKL dari instansi",
  "admin:kunjungan": "Catatan monitoring ke instansi",
  "guru:kunjungan": "Catatan monitoring ke instansi",
};

type Ringkas = { label: string; nilai: string }[];

const memuat = () => <LoadingState />;

const HALAMAN: Record<Role, Omit<Sub, "href">[]> = {
  admin: [
    { key: "pendaftaran", label: "Pendaftaran", icon: ClipboardList, tone: "violet", Comp: dynamic(() => import("@/app/admin/magang/pendaftaran/page"), { ssr: false, loading: memuat }) },
    { key: "penempatan", label: "Penempatan", icon: Building2, tone: "amber", Comp: dynamic(() => import("@/app/admin/magang/penempatan/page"), { ssr: false, loading: memuat }) },
    { key: "absensi", label: "Absensi", icon: ClipboardCheck, tone: "emerald", Comp: dynamic(() => import("@/app/admin/magang/absensi/page"), { ssr: false, loading: memuat }) },
    { key: "rekap", label: "Rekap & Laporan", icon: BarChart3, tone: "sky", Comp: dynamic(() => import("@/app/admin/magang/rekap/page"), { ssr: false, loading: memuat }) },
    { key: "penilaian", label: "Penilaian", icon: ClipboardPen, tone: "violet", Comp: dynamic(() => import("@/app/admin/magang/penilaian/page"), { ssr: false, loading: memuat }) },
    { key: "sertifikat", label: "Sertifikat", icon: Award, tone: "amber", Comp: dynamic(() => import("@/app/admin/magang/sertifikat/page"), { ssr: false, loading: memuat }) },
    { key: "kunjungan", label: "Kunjungan", icon: MapPinned, tone: "emerald", Comp: dynamic(() => import("@/app/admin/magang/kunjungan/page"), { ssr: false, loading: memuat }) },
  ],
  guru: [
    { key: "penempatan", label: "Penempatan", icon: Building2, tone: "amber", Comp: dynamic(() => import("@/app/guru/magang/penempatan/page"), { ssr: false, loading: memuat }) },
    { key: "absensi", label: "Absensi", icon: ClipboardCheck, tone: "emerald", Comp: dynamic(() => import("@/app/guru/magang/absensi/page"), { ssr: false, loading: memuat }) },
    { key: "rekap", label: "Rekap & Laporan", icon: BarChart3, tone: "sky", Comp: dynamic(() => import("@/app/guru/magang/rekap/page"), { ssr: false, loading: memuat }) },
    { key: "penilaian", label: "Penilaian", icon: ClipboardPen, tone: "violet", Comp: dynamic(() => import("@/app/guru/magang/penilaian/page"), { ssr: false, loading: memuat }) },
    { key: "sertifikat", label: "Sertifikat", icon: Award, tone: "amber", Comp: dynamic(() => import("@/app/guru/magang/sertifikat/page"), { ssr: false, loading: memuat }) },
    { key: "kunjungan", label: "Kunjungan", icon: MapPinned, tone: "emerald", Comp: dynamic(() => import("@/app/guru/magang/kunjungan/page"), { ssr: false, loading: memuat }) },
  ],
  siswa: [
    { key: "penempatan", label: "Pendaftaran & Penempatan", icon: Building2, tone: "amber", Comp: dynamic(() => import("@/app/siswa/magang/penempatan/page"), { ssr: false, loading: memuat }) },
    { key: "instansi", label: "Daftar Instansi", icon: ClipboardList, tone: "violet", Comp: dynamic(() => import("./DaftarInstansiPkl"), { ssr: false, loading: memuat }) },
    { key: "absensi", label: "Absensi", icon: ClipboardCheck, tone: "emerald", Comp: dynamic(() => import("@/app/siswa/magang/absensi/page"), { ssr: false, loading: memuat }) },
    { key: "rekap", label: "Rekap", icon: BarChart3, tone: "sky", Comp: dynamic(() => import("@/app/siswa/magang/rekap/page"), { ssr: false, loading: memuat }) },
    { key: "nilai", label: "Nilai PKL", icon: Trophy, tone: "violet", Comp: dynamic(() => import("@/app/siswa/magang/nilai/page"), { ssr: false, loading: memuat }) },
    { key: "sertifikat", label: "Sertifikat", icon: Award, tone: "amber", Comp: dynamic(() => import("@/app/siswa/magang/sertifikat/page"), { ssr: false, loading: memuat }) },
  ],
};

export function PklHub({ role }: { role: Role }) {
  const router = useRouter();
  const subs: Sub[] = useMemo(() => HALAMAN[role].map((s) => ({ ...s, href: `/${role}/magang/${s.key}` })), [role]);
  const [buka, setBuka] = useState<Sub | null>(null);
  const [pklAktif, setPklAktif] = useState(false);
  const [absensiBuka, setAbsensiBuka] = useState(true);

  const [ringkas, setRingkas] = useState<Ringkas | null>(null);
  const [statusTeks, setStatusTeks] = useState("");

  useEffect(() => {
    let batal = false;
    const ambil = (url: string) => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).then((d) => (Array.isArray(d) ? d : [])).catch(() => []);
    type Pen = { status: string; tempatMagang?: { id: string; namaTempat: string } };
    if (role === "siswa") {
      ambil("/api/magang/penempatan/saya").then((d: Pen[]) => {
        if (batal) return;
        const aktif = d.find((p) => p.status === "AKTIF");
        const tunggu = d.find((p) => p.status === "MENUNGGU");
        setPklAktif(!!aktif);
        setStatusTeks(aktif ? "PKL sedang berjalan" : tunggu ? "Penempatan menunggu verifikasi" : "Belum ada penempatan aktif");
        setRingkas([
          { label: "Status", nilai: aktif ? "Aktif" : tunggu ? "Menunggu" : "Belum" },
          { label: "Instansi", nilai: (aktif ?? tunggu)?.tempatMagang?.namaTempat ?? "-" },
        ]);
      });
    } else if (role === "guru") {
      ambil("/api/magang/penempatan/bimbingan").then((d: Pen[]) => {
        if (batal) return;
        const aktif = d.filter((p) => p.status === "AKTIF").length;
        setStatusTeks(`${d.length} siswa dalam bimbingan Anda`);
        setRingkas([
          { label: "Siswa bimbingan", nilai: `${d.length}` },
          { label: "PKL aktif", nilai: `${aktif}` },
          { label: "Instansi", nilai: `${new Set(d.map((p) => p.tempatMagang?.id)).size}` },
        ]);
      });
    } else {
      Promise.all([ambil("/api/magang/pendaftaran"), ambil("/api/magang/penempatan")]).then(([daftar, tempat]: [Pen[], Pen[]]) => {
        if (batal) return;
        const daftarTunggu = daftar.filter((p) => p.status === "MENUNGGU").length;
        const tempatTunggu = tempat.filter((p) => p.status === "MENUNGGU").length;
        setStatusTeks(daftarTunggu + tempatTunggu > 0 ? `${daftarTunggu + tempatTunggu} pengajuan perlu diproses` : "Semua pengajuan sudah diproses");
        setRingkas([
          { label: "Pendaftar", nilai: `${daftar.length}` },
          { label: "Perlu verifikasi", nilai: `${daftarTunggu + tempatTunggu}` },
          { label: "PKL aktif", nilai: `${tempat.filter((p) => p.status === "AKTIF").length}` },
        ]);
      });
    }
    return () => { batal = true; };
  }, [role]);

  const AbsensiSiswa = HALAMAN.siswa.find((h) => h.key === "absensi")!.Comp;

  useEffect(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) router.replace(subs[0].href);
  }, [router, subs]);

  useEffect(() => {
    if (!buka) return;
    const lama = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = lama; };
  }, [buka]);

  return (
    <div className="space-y-5 lg:hidden">
      <div>
        <div className="relative -mx-4 -mt-4 overflow-hidden px-6 pb-16 pt-4 text-center md:-mx-6 md:-mt-6" style={{ background: HERO }}>
          <div className="pointer-events-none absolute -left-16 top-6 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }} />
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
          <span className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white" style={{ background: "rgba(255,255,255,0.16)" }}>
            <Briefcase size={22} />
          </span>
          <p className="relative mt-3 text-[22px] font-extrabold leading-tight text-white">Praktik Kerja Lapangan</p>
          <p className="relative mt-1 text-xs font-medium" style={{ color: "rgba(255,255,255,0.82)" }}>{statusTeks || "\u00A0"}</p>
        </div>
        <div className={`relative z-10 -mt-11 grid gap-2 rounded-3xl bg-white p-3 shadow-[0_14px_30px_-12px_rgba(215,38,61,0.45)] dark:bg-[#1E293B] ${(ringkas?.length ?? 3) === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
          {(ringkas ?? [{ label: "", nilai: "" }, { label: "", nilai: "" }, { label: "", nilai: "" }]).map((r, i) => (
            <div key={i} className="min-w-0 rounded-2xl bg-slate-50 px-2 py-2.5 text-center dark:bg-slate-800">
              {ringkas ? (
                <>
                  <p className="truncate text-sm font-extrabold text-[#D7263D] dark:text-[#F5A3AE]">{r.nilai}</p>
                  <p className="mt-0.5 truncate text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">{r.label}</p>
                </>
              ) : <div className="mx-auto h-8 w-12 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />}
            </div>
          ))}
        </div>
      </div>

      <section>
        <h2 className="mb-3 text-[15px] font-extrabold text-slate-900 dark:text-white">Menu PKL</h2>
        <ul className="space-y-2.5">
          {subs.map((s, i) => {
            const dropdown = role === "siswa" && s.key === "absensi";
            const warna = WARNA[s.tone] ?? "#2962FF";
            return (
              <motion.li key={s.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: i * 0.04 }}
                className="overflow-hidden rounded-3xl bg-white shadow-[0_4px_16px_-8px_rgba(15,23,42,0.18)] dark:bg-[#1E293B]">
                <button type="button" onClick={() => (dropdown ? setAbsensiBuka((v) => !v) : setBuka(s))} aria-expanded={dropdown ? absensiBuka : undefined}
                  className="flex w-full items-center gap-3 p-3 text-left active:bg-slate-50 dark:active:bg-slate-800">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: `${warna}1A`, color: warna }}>
                    <s.icon size={21} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold text-slate-900 dark:text-white">{s.label}</span>
                    <span className="block truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{KETERANGAN[`${role}:${s.key}`] ?? ""}</span>
                  </span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                    {dropdown ? <ChevronDown size={16} className={`transition-transform ${absensiBuka ? "rotate-180" : ""}`} /> : <ChevronRight size={16} />}
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {dropdown && absensiBuka && (
                    <motion.div key="isi" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }} className="overflow-hidden">
                      <div className="space-y-5 px-3 pb-4 pt-1">
                        {pklAktif ? (
                          <>
                            <div className="pkl-inline"><AbsensiSiswa /></div>
                            <RiwayatAbsenPkl />
                          </>
                        ) : (
                          <>
                            <div className="grid grid-cols-2 gap-3">
                              {([["Absen Datang", LogIn], ["Absen Pulang", LogOut]] as const).map(([label, Ikon]) => (
                                <button key={label} type="button" disabled
                                  className="flex items-center gap-2.5 rounded-2xl bg-slate-100 px-3 py-3 text-slate-400 disabled:cursor-not-allowed dark:bg-slate-800 dark:text-slate-500">
                                  <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-slate-700">
                                    <Ikon size={17} />
                                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-400 text-white dark:bg-slate-600">
                                      <Lock size={8} />
                                    </span>
                                  </span>
                                  <span className="min-w-0 truncate text-xs font-bold">{label}</span>
                                </button>
                              ))}
                            </div>
                            <p className="flex items-start gap-2 rounded-2xl bg-[#FDECEE] px-3 py-2.5 text-xs font-semibold text-[#D7263D] dark:bg-slate-800 dark:text-[#F5A3AE]">
                              <Lock size={13} className="mt-0.5 shrink-0" /> Absen terbuka setelah pendaftaran dan penempatan PKL diverifikasi admin
                            </p>
                            <RiwayatAbsenPkl />
                          </>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </ul>
      </section>

      {role === "siswa" && pklAktif && <LaporDiriSiswaList />}

      <AnimatePresence>
        {buka && (
          <div key={buka.key} className="fixed inset-0 z-[70] flex items-end">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setBuka(null)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-md" />
            <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="pkl-embed relative z-10 flex h-[88dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-surface shadow-[0_-12px_40px_-12px_rgba(15,23,42,0.35)] dark:bg-[#0F172A]">
              <div className="shrink-0 px-4 pb-4 pt-2" style={{ background: "linear-gradient(140deg, #A61B2E 0%, #D7263D 55%, #F0566A 100%)" }}>
                <span className="mx-auto mb-2 block h-1.5 w-10 rounded-full" style={{ background: "rgba(255,255,255,0.4)" }} />
                <div className="flex items-center gap-3">
                  <button type="button" data-keep-style onClick={() => setBuka(null)} aria-label="Tutup"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}>
                    <ChevronLeft size={18} />
                  </button>
                  <h2 className="min-w-0 flex-1 truncate text-base font-bold" style={{ color: "#FFFFFF" }}>{buka.label}</h2>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-4 pb-10">
                <buka.Comp />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
