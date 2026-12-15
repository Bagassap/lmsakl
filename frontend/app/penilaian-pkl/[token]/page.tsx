"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import { AlertTriangle, Building2, Check, CheckCircle2, ChevronLeft, ChevronRight, Loader2, Send, UserCheck } from "lucide-react";
import { namaOrang } from "@/lib/nama";

const GRADIEN = "linear-gradient(140deg, #A61B2E 0%, #D7263D 50%, #F0566A 100%)";
const KUNCI = Array.from({ length: 10 }, (_, i) => `a${i + 1}`);

type Siswa = { penempatanId: string; nama: string; kelas: string; skor: Record<string, number>; catatan: string | null };
type Data = {
  aspek: string[];
  instansi: { namaTempat: string };
  instruktur: { nama: string | null; ttl: string | null; alamat: string | null };
  diisiAt: string | null;
  pembimbing: string[];
  siswa: Siswa[];
};
type Draf = Record<string, { skor: Record<string, string>; catatan: string }>;

const kelasInput = "w-full rounded-xl bg-slate-100 px-3.5 py-3 text-[14px] text-slate-800 outline-none transition focus:bg-white focus:ring-2 focus:ring-[#2962FF]/40";

function drafDari(d: Data): Draf {
  return Object.fromEntries(d.siswa.map((s) => [s.penempatanId, {
    skor: Object.fromEntries(KUNCI.map((k) => [k, s.skor[k] === undefined || s.skor[k] === null ? "" : String(s.skor[k])])),
    catatan: s.catatan ?? "",
  }]));
}

function lengkap(d?: { skor: Record<string, string> }) {
  return !!d && KUNCI.every((k) => (d.skor[k] ?? "").trim() !== "");
}

function rata(d?: { skor: Record<string, string> }) {
  if (!d) return null;
  const isi = KUNCI.map((k) => Number((d.skor[k] ?? "").replace(",", "."))).filter((v, i) => (d.skor[KUNCI[i]] ?? "").trim() !== "" && Number.isFinite(v));
  if (isi.length !== KUNCI.length) return null;
  const r = Math.round((isi.reduce((a, b) => a + b, 0) / KUNCI.length) * 100) / 100;
  return Number.isInteger(r) ? String(r) : r.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

function tglWaktu(iso: string) {
  return new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) + " WIB";
}

export default function PenilaianInstrukturPage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<Data | null>(null);
  const [galat, setGalat] = useState("");
  const [draf, setDraf] = useState<Draf>({});
  const [instruktur, setInstruktur] = useState({ nama: "", ttl: "", alamat: "" });
  const [aktif, setAktif] = useState(0);
  const [kirim, setKirim] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);

  function terapkan(d: Data) {
    setData(d);
    setDraf(drafDari(d));
    setInstruktur({ nama: d.instruktur.nama ?? "", ttl: d.instruktur.ttl ?? "", alamat: d.instruktur.alamat ?? "" });
  }

  useEffect(() => {
    let batal = false;
    fetch(`/api/publik/penilaian-pkl/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (batal) return;
        if (!r.ok) { setGalat(typeof d?.message === "string" ? d.message : "Link penilaian tidak valid"); return; }
        terapkan(d as Data);
      })
      .catch(() => { if (!batal) setGalat("Server tidak dapat dijangkau. Coba muat ulang halaman."); });
    return () => { batal = true; };
  }, [token]);

  const siswa = useMemo(() => data?.siswa ?? [], [data]);
  const s = siswa[aktif];
  const jumlahLengkap = useMemo(() => siswa.filter((x) => lengkap(draf[x.penempatanId])).length, [siswa, draf]);

  function ubahSkor(k: string, v: string) {
    if (!s) return;
    if (v !== "" && !/^\d{0,3}([.,]\d{0,2})?$/.test(v)) return;
    if (v !== "" && Number(v.replace(",", ".")) > 100) return;
    setDraf((d) => ({ ...d, [s.penempatanId]: { ...d[s.penempatanId], skor: { ...d[s.penempatanId].skor, [k]: v } } }));
    setPesan(null);
  }

  async function kirimNilai() {
    if (!data) return;
    if (!instruktur.nama.trim()) { setPesan({ ok: false, teks: "Nama lengkap instruktur wajib diisi." }); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    setKirim(true);
    setPesan(null);
    try {
      const nilai = data.siswa.map((x) => ({
        penempatanId: x.penempatanId,
        skor: Object.fromEntries(KUNCI.map((k) => [k, (draf[x.penempatanId]?.skor[k] ?? "").replace(",", ".")]).filter(([, v]) => v !== "").map(([k, v]) => [k, Number(v)])),
        catatan: draf[x.penempatanId]?.catatan ?? "",
      }));
      const r = await fetch(`/api/publik/penilaian-pkl/${encodeURIComponent(token)}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ instruktur, nilai }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setPesan({ ok: false, teks: typeof d?.message === "string" ? d.message : "Gagal mengirim penilaian" }); return; }
      terapkan(d as Data);
      setPesan({ ok: true, teks: "Penilaian berhasil dikirim. Terima kasih! Anda masih bisa mengubahnya lewat link ini." });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setPesan({ ok: false, teks: "Server tidak dapat dijangkau. Coba lagi." });
    } finally {
      setKirim(false);
    }
  }

  return (
    <div data-no-tone className="min-h-screen bg-[#F5F3FF] pb-28">
      <div className="relative overflow-hidden px-5 pb-20 pt-7" style={{ background: GRADIEN, color: "#FFFFFF" }}>
        <span className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
        <div className="relative mx-auto flex max-w-3xl items-center gap-3.5">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl" style={{ background: "rgba(255,255,255,0.14)" }}>
            <Image src="/logo-akl-3d.png" alt="LMS AKL" width={48} height={48} className="h-11 w-11 object-contain" />
          </span>
          <div className="min-w-0">
            <p className="text-[11.5px] font-semibold" style={{ color: "rgba(255,255,255,0.78)" }}>SMK Ma&apos;arif NU 01 Limpung · AKL</p>
            <h1 className="text-xl font-extrabold leading-tight" style={{ color: "#FFFFFF" }}>Penilaian Praktik Kerja Lapangan</h1>
          </div>
        </div>
      </div>

      <div className="relative mx-auto -mt-14 max-w-3xl space-y-4 px-4">
        {galat ? (
          <div className="flex flex-col items-center gap-3 rounded-3xl bg-white px-6 py-14 text-center shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)]">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500"><AlertTriangle size={24} /></span>
            <p className="text-base font-extrabold text-slate-900">{galat}</p>
            <p className="text-sm text-slate-500">Hubungi guru pembimbing untuk meminta link yang baru.</p>
          </div>
        ) : !data ? (
          <div className="flex justify-center rounded-3xl bg-white py-20 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)]"><Loader2 className="animate-spin text-[#2962FF]" /></div>
        ) : (
          <>
            <div className="rounded-3xl bg-white p-5 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)]">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0]"><Building2 size={20} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-extrabold text-slate-900">{data.instansi.namaTempat}</p>
                  <p className="truncate text-xs text-slate-500">Pembimbing sekolah: {data.pembimbing.length ? data.pembimbing.map(namaOrang).join(", ") : "-"}</p>
                </div>
                <span className="shrink-0 rounded-full bg-[#2962FF]/10 px-3 py-1.5 text-[11px] font-bold text-[#1745B0]">{siswa.length} siswa</span>
              </div>
              {data.diisiAt && (
                <p className="mt-3 rounded-xl bg-[#2962FF]/6 px-3 py-2 text-[12px] font-semibold text-[#1745B0]">Terakhir dikirim {tglWaktu(data.diisiAt)}</p>
              )}
            </div>

            {pesan && (
              <div className={`flex items-start gap-2.5 rounded-2xl px-4 py-3 text-[13px] font-semibold ${pesan.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"}`}>
                {pesan.ok ? <CheckCircle2 size={17} className="mt-0.5 shrink-0" /> : <AlertTriangle size={17} className="mt-0.5 shrink-0" />}
                <span>{pesan.teks}</span>
              </div>
            )}

            <section className="rounded-3xl bg-white p-5 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)]">
              <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-4">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2962FF]/10 text-[#1745B0]"><UserCheck size={16} /></span>
                <h2 className="text-[15px] font-extrabold text-slate-900">Data Instruktur</h2>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-[12px] font-bold text-slate-500">Nama lengkap instruktur <span className="text-rose-500">*</span></span>
                  <input value={instruktur.nama} onChange={(e) => setInstruktur((x) => ({ ...x, nama: e.target.value }))} placeholder="Nama lengkap beserta gelar" className={kelasInput} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[12px] font-bold text-slate-500">Tempat, tanggal lahir</span>
                  <input value={instruktur.ttl} onChange={(e) => setInstruktur((x) => ({ ...x, ttl: e.target.value }))} placeholder="Batang, 1 Januari 1990" className={kelasInput} />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-[12px] font-bold text-slate-500">Alamat lengkap</span>
                  <textarea rows={2} value={instruktur.alamat} onChange={(e) => setInstruktur((x) => ({ ...x, alamat: e.target.value }))} placeholder="Alamat lengkap" className={`${kelasInput} resize-none`} />
                </label>
              </div>
            </section>

            {siswa.length === 0 ? (
              <p className="rounded-3xl bg-white px-6 py-12 text-center text-sm font-semibold text-slate-500 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)]">Belum ada siswa PKL di instansi ini</p>
            ) : (
              <section className="rounded-3xl bg-white p-5 shadow-[0_8px_24px_-16px_rgba(166,27,46,0.35)]">
                <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
                  {siswa.map((x, i) => {
                    const on = i === aktif;
                    const ok = lengkap(draf[x.penempatanId]);
                    return (
                      <button key={x.penempatanId} type="button" onClick={() => setAktif(i)}
                        className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-bold transition-colors ${on ? "" : ok ? "bg-[#2962FF]/10 text-[#1745B0]" : "bg-slate-100 text-slate-600"}`}
                        style={on ? { background: GRADIEN, color: "#FFFFFF" } : undefined}>
                        {ok && <Check size={13} />}{namaOrang(x.nama).split(" ")[0]}
                      </button>
                    );
                  })}
                </div>

                {s && (
                  <>
                    <div className="mb-4 flex items-center gap-3 rounded-2xl bg-[#2962FF]/6 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-extrabold text-slate-900">{namaOrang(s.nama)}</p>
                        <p className="text-[12px] text-slate-500">Kelas {s.kelas} · Siswa {aktif + 1} dari {siswa.length}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[10.5px] font-semibold text-slate-500">Rata-rata</p>
                        <p className="text-lg font-extrabold leading-none text-[#D7263D]">{rata(draf[s.penempatanId]) ?? "–"}</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {KUNCI.map((k, i) => (
                        <label key={k} className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#2962FF]/10 text-[11px] font-extrabold text-[#1745B0]">{i + 1}</span>
                          <span className="min-w-0 flex-1 text-[13px] leading-snug text-slate-700">{data.aspek[i]}</span>
                          <input inputMode="decimal" value={draf[s.penempatanId]?.skor[k] ?? ""} onChange={(e) => ubahSkor(k, e.target.value)} placeholder="0-100"
                            className="w-20 shrink-0 rounded-xl bg-white px-2 py-2.5 text-center text-[15px] font-extrabold text-slate-900 shadow-sm outline-none focus:ring-2 focus:ring-[#2962FF]/50" />
                        </label>
                      ))}
                    </div>

                    <label className="mt-3 block">
                      <span className="mb-1.5 block text-[12px] font-bold text-slate-500">Catatan atau masukan dari instansi selama PKL</span>
                      <textarea rows={3} value={draf[s.penempatanId]?.catatan ?? ""}
                        onChange={(e) => setDraf((d) => ({ ...d, [s.penempatanId]: { ...d[s.penempatanId], catatan: e.target.value } }))}
                        placeholder="Tulis catatan untuk siswa ini" className={`${kelasInput} resize-none`} />
                    </label>

                    <div className="mt-4 flex gap-2">
                      <button type="button" disabled={aktif === 0} onClick={() => setAktif((a) => a - 1)}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-3 text-[13px] font-bold text-slate-600 disabled:opacity-40">
                        <ChevronLeft size={16} /> Sebelumnya
                      </button>
                      <button type="button" disabled={aktif >= siswa.length - 1} onClick={() => { setAktif((a) => a + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2962FF]/10 py-3 text-[13px] font-bold text-[#1745B0] disabled:opacity-40">
                        Berikutnya <ChevronRight size={16} />
                      </button>
                    </div>
                  </>
                )}
              </section>
            )}
          </>
        )}
      </div>

      {data && !galat && siswa.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 bg-white/95 px-4 py-3 shadow-[0_-10px_30px_-12px_rgba(166,27,46,0.35)] backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold text-slate-500">Siswa lengkap dinilai</p>
              <p className="text-[15px] font-extrabold text-slate-900">{jumlahLengkap} / {siswa.length}</p>
            </div>
            <button type="button" disabled={kirim} onClick={kirimNilai}
              className="flex items-center gap-2 rounded-xl px-5 py-3 text-[14px] font-bold disabled:opacity-60" style={{ background: GRADIEN, color: "#FFFFFF" }}>
              {kirim ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Kirim Penilaian
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
