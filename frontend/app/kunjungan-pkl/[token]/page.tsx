"use client";

import { tglDMY } from "@/lib/tanggal";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import { AlertTriangle, Building2, ChevronLeft, ChevronRight, Loader2, MapPin, Plus, Search, UserRound } from "lucide-react";
import { namaOrang, namaSiswa } from "@/lib/nama";
import { FormKunjungan, KartuKunjungan, Lightbox, type Instansi, type Kunjungan } from "@/components/magang/KunjunganPkl";

const GRADIEN = "linear-gradient(140deg, #A61B2E 0%, #D7263D 50%, #F0566A 100%)";
const BAYANG = "shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)]";
const KUNCI_GURU = "lms_kunjungan_guru";

type Guru = { id: string; nama: string; instansi: Instansi[] };
type Data = { tp: string; guru: Guru[] };

const tglPendek = (v: string | null) => {
  if (!v) return "-";
  return tglDMY(v.slice(0, 10));
};

export default function KunjunganPklPublikPage() {
  const { token } = useParams<{ token: string }>();
  const api = `/api/publik/kunjungan-pkl/${encodeURIComponent(token)}`;
  const srcFoto = useCallback((u: string) => `${api}/foto/${encodeURIComponent(u.split("/").pop() ?? "")}`, [api]);
  const [data, setData] = useState<Data | null>(null);
  const [galat, setGalat] = useState("");
  const [guruId, setGuruId] = useState<string | null>(null);
  const [cari, setCari] = useState("");
  const [instansiId, setInstansiId] = useState<string | null>(null);
  const [riwayat, setRiwayat] = useState<Kunjungan[] | null>(null);
  const [form, setForm] = useState(false);
  const [lihat, setLihat] = useState<{ foto: string[]; i: number } | null>(null);
  const [sukses, setSukses] = useState("");

  const muat = useCallback(async () => {
    try {
      const r = await fetch(api, { cache: "no-store" });
      const d = await r.json().catch(() => null);
      if (!r.ok || !Array.isArray(d?.guru)) { setGalat(typeof d?.message === "string" ? d.message : "Link kunjungan tidak valid"); return null; }
      setGalat("");
      setData(d);
      return d as Data;
    } catch {
      setGalat("Server tidak dapat dijangkau. Coba muat ulang halaman.");
      return null;
    }
  }, [api]);

  const muatRiwayat = useCallback(async (gId: string, tp: string, iId: string) => {
    try {
      const r = await fetch(`${api}/riwayat?guruId=${encodeURIComponent(gId)}&tp=${encodeURIComponent(tp)}&tempatMagangId=${encodeURIComponent(iId)}`, { cache: "no-store" });
      const d = await r.json().catch(() => null);
      setRiwayat(Array.isArray(d) ? d : []);
    } catch {
      setRiwayat([]);
    }
  }, [api]);

  useEffect(() => {
    queueMicrotask(() => {
      void muat().then((d) => {
        let simpan: string | null = null;
        try { simpan = localStorage.getItem(KUNCI_GURU); } catch {}
        if (d && simpan && d.guru.some((g) => g.id === simpan)) setGuruId(simpan);
      });
    });
  }, [muat]);

  const guru = useMemo(() => data?.guru.find((g) => g.id === guruId) ?? null, [data, guruId]);
  const instansi = useMemo(() => guru?.instansi.find((x) => x.tempatMagangId === instansiId) ?? null, [guru, instansiId]);
  const daftarGuru = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return (data?.guru ?? []).filter((g) => !q || g.nama.toLowerCase().includes(q));
  }, [data, cari]);

  function pilihGuru(id: string | null) {
    setGuruId(id);
    setInstansiId(null);
    setSukses("");
    try { if (id) localStorage.setItem(KUNCI_GURU, id); else localStorage.removeItem(KUNCI_GURU); } catch {}
  }

  function bukaInstansi(id: string) {
    if (!guru || !data) return;
    setInstansiId(id);
    setRiwayat(null);
    setSukses("");
    window.scrollTo({ top: 0, behavior: "smooth" });
    void muatRiwayat(guru.id, data.tp, id);
  }

  async function setelahSimpan() {
    setForm(false);
    setSukses("Kunjungan berhasil dicatat. Terima kasih!");
    const d = await muat();
    if (d && guru && instansiId) await muatRiwayat(guru.id, d.tp, instansiId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const kembali = () => (instansi ? setInstansiId(null) : pilihGuru(null));

  return (
    <div data-no-tone className="min-h-screen bg-[#F5F3FF] pb-16">
      <div className="relative overflow-hidden px-5 pb-20 pt-7" style={{ background: GRADIEN, color: "#FFFFFF" }}>
        <span className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
        <div className="relative mx-auto flex max-w-3xl items-center gap-3.5">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl" style={{ background: "rgba(255,255,255,0.14)" }}>
            <Image src="/logo-akl-3d.png" alt="LMS AKL" width={48} height={48} className="h-11 w-11 object-contain" />
          </span>
          <div className="min-w-0">
            <p className="text-[11.5px] font-semibold" style={{ color: "rgba(255,255,255,0.78)" }}>SMK Ma&apos;arif NU 01 Limpung · AKL</p>
            <h1 className="text-xl font-extrabold leading-tight" style={{ color: "#FFFFFF" }}>Monitoring &amp; Kunjungan PKL</h1>
          </div>
        </div>
      </div>

      <div className="relative mx-auto -mt-14 max-w-3xl space-y-3.5 px-4">
        {galat ? (
          <div className={`flex flex-col items-center gap-3 rounded-3xl bg-white px-6 py-14 text-center ${BAYANG}`}>
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500"><AlertTriangle size={24} /></span>
            <p className="text-base font-extrabold text-slate-900">{galat}</p>
            <p className="text-sm text-slate-500">Hubungi admin untuk meminta link yang baru.</p>
          </div>
        ) : !data ? (
          <div className={`flex justify-center rounded-3xl bg-white py-20 ${BAYANG}`}><Loader2 className="animate-spin text-[#2962FF]" /></div>
        ) : !guru ? (
          <div className={`rounded-3xl bg-white p-4 ${BAYANG} sm:p-5`}>
            <h2 className="text-[15px] font-extrabold text-slate-900">Pilih nama Anda</h2>
            <div className="relative mt-3">
              <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama guru pembimbing..."
                className="w-full rounded-xl bg-slate-100 py-3 pl-10 pr-3 text-[14px] text-slate-800 outline-none focus:bg-white focus:ring-2 focus:ring-[#2962FF]/40" />
            </div>
            <div className="mt-3 space-y-2">
              {daftarGuru.length === 0 ? (
                <p className="py-10 text-center text-sm font-semibold text-slate-400">{data.guru.length ? "Nama tidak ditemukan" : "Belum ada guru pembimbing PKL"}</p>
              ) : daftarGuru.map((g) => (
                <button key={g.id} type="button" onClick={() => pilihGuru(g.id)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-slate-50 p-3 text-left transition-colors hover:bg-[#2962FF]/10 active:bg-[#2962FF]/15">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0]"><UserRound size={18} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold text-slate-900">{namaOrang(g.nama)}</p>
                    <p className="text-[12px] text-slate-500">{g.instansi.length} instansi · {g.instansi.reduce((a, x) => a + x.siswa.length, 0)} siswa</p>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className={`flex items-center gap-3 rounded-3xl bg-white p-3.5 ${BAYANG}`}>
              <button type="button" onClick={kembali} aria-label="Kembali" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0]"><ChevronLeft size={18} /></button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-extrabold text-slate-900">{namaOrang(guru.nama)}</p>
                <p className="truncate text-[12px] text-slate-500">{instansi ? instansi.namaTempat : `Tahun Pelajaran ${data.tp}`}</p>
              </div>
              {!instansi && <button type="button" onClick={() => pilihGuru(null)} className="shrink-0 rounded-xl bg-slate-100 px-3 py-2 text-[12px] font-bold text-slate-600">Ganti</button>}
            </div>

            {sukses && <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-[13px] font-semibold text-emerald-700">{sukses}</p>}

            {!instansi ? (
              <div className="space-y-2.5">
                <h2 className="px-1 text-[13px] font-extrabold text-[#A61B2E]">Pilih tempat PKL yang dikunjungi</h2>
                {guru.instansi.length === 0 ? (
                  <p className={`rounded-3xl bg-white py-12 text-center text-sm font-semibold text-slate-400 ${BAYANG}`}>Belum ada siswa bimbingan</p>
                ) : guru.instansi.map((x) => (
                  <button key={x.tempatMagangId} type="button" onClick={() => bukaInstansi(x.tempatMagangId)}
                    className={`flex w-full items-center gap-3 rounded-2xl bg-white p-3.5 text-left ${BAYANG} active:bg-slate-50`}>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0]"><Building2 size={19} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-bold text-slate-900">{x.namaTempat}</p>
                      <p className="truncate text-[12px] text-slate-500">{x.siswa.length} siswa · {x.terakhir ? `terakhir ${tglPendek(x.terakhir)}` : "belum dikunjungi"}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${x.jumlahKunjungan ? "bg-[#2962FF]/10 text-[#1745B0]" : "bg-slate-100 text-slate-400"}`}>{x.jumlahKunjungan}x</span>
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className={`rounded-3xl bg-white p-4 ${BAYANG}`}>
                  {instansi.alamat && <p className="flex items-start gap-1.5 text-[12.5px] text-slate-500"><MapPin size={14} className="mt-0.5 shrink-0" /> {instansi.alamat}</p>}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {instansi.siswa.map((s) => (
                      <span key={s.id} className="rounded-full bg-slate-100 px-2.5 py-1 text-[11.5px] font-bold text-slate-600">{namaSiswa(s.nama)} · {s.kelas}</span>
                    ))}
                  </div>
                  <button type="button" onClick={() => { setSukses(""); setForm(true); }}
                    className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[14px] font-bold" style={{ background: GRADIEN, color: "#FFFFFF" }}>
                    <Plus size={17} /> Catat Kunjungan
                  </button>
                </div>

                <h2 className="px-1 pt-1 text-[13px] font-extrabold text-[#A61B2E]">Riwayat kunjungan</h2>
                {!riwayat ? (
                  <div className="flex justify-center py-10"><Loader2 className="animate-spin text-[#2962FF]" /></div>
                ) : riwayat.length === 0 ? (
                  <p className={`rounded-3xl bg-white py-10 text-center text-sm font-semibold text-slate-400 ${BAYANG}`}>Belum ada catatan kunjungan</p>
                ) : riwayat.map((k) => (
                  <KartuKunjungan key={k.id} k={k} bisaUbah={false} src={srcFoto} onFoto={(i) => setLihat({ foto: k.foto, i })} />
                ))}
              </>
            )}
          </>
        )}
      </div>

      {form && guru && instansi && (
        <FormKunjungan instansi={instansi} awal={null} src={srcFoto} tujuan={api} tambahan={{ guruId: guru.id }}
          onClose={() => setForm(false)} onSaved={() => void setelahSimpan()} />
      )}
      {lihat && <Lightbox foto={lihat.foto} awal={lihat.i} src={srcFoto} onClose={() => setLihat(null)} />}
    </div>
  );
}
