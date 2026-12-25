"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Library, Loader2, Search, Trash2, X } from "lucide-react";
import { useToast } from "@/components/shared/ToastSystem";

const GRADIEN = "linear-gradient(135deg, #A61B2E 0%, #D7263D 45%, #F0566A 100%)";

export type SoalBank = { pertanyaan: string; pilihanA: string; pilihanB: string; pilihanC: string; pilihanD: string; jawabanBenar: string };
type ItemBank = { id: string; pertanyaan: string; pilihanA: string | null; pilihanB: string | null; pilihanC: string | null; pilihanD: string | null; jawabanBenar: string | null; milikSaya: boolean; pembuat: { nama: string } };

export async function simpanKeBank(mapel: string, soal: SoalBank[], pilihanGanda: boolean) {
  const res = await fetch("/api/bank-soal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mapel,
      soal: soal.map((s) => (pilihanGanda ? s : { pertanyaan: s.pertanyaan, jawabanBenar: null })),
    }),
  });
  const d = await res.json().catch(() => null);
  if (!res.ok) throw new Error(typeof d?.message === "string" ? d.message : "Gagal menyimpan ke bank soal");
  return d as { ditambah: number; dilewati: number };
}

export function PilihBankSoal({ open, mapel, pilihanGanda, onClose, onPilih }: {
  open: boolean; mapel: string; pilihanGanda: boolean; onClose: () => void; onPilih: (soal: SoalBank[]) => void;
}) {
  const toast = useToast();
  const [data, setData] = useState<ItemBank[] | null>(null);
  const [galat, setGalat] = useState("");
  const [cari, setCari] = useState("");
  const [pilih, setPilih] = useState<Set<string>>(new Set());
  const [hapus, setHapus] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !mapel) return;
    let batal = false;
    queueMicrotask(() => { if (!batal) { setData(null); setGalat(""); setPilih(new Set()); } });
    fetch(`/api/bank-soal?${new URLSearchParams({ mapel, jenis: pilihanGanda ? "PG" : "ESSAY" })}`, { cache: "no-store" })
      .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => null) }))
      .then(({ ok, d }) => { if (!batal) { if (ok && Array.isArray(d)) setData(d); else setGalat(typeof d?.message === "string" ? d.message : "Gagal memuat bank soal"); } })
      .catch(() => { if (!batal) setGalat("Server tidak dapat dijangkau"); });
    return () => { batal = true; };
  }, [open, mapel, pilihanGanda]);

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return (data ?? []).filter((s) => !q || s.pertanyaan.toLowerCase().includes(q));
  }, [data, cari]);

  if (!open || typeof document === "undefined") return null;

  function ubah(id: string) {
    setPilih((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  }

  async function hapusSoal(id: string) {
    if (!window.confirm("Hapus soal ini dari bank soal?")) return;
    setHapus(id);
    try {
      const r = await fetch(`/api/bank-soal/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!r.ok) { toast.error("Gagal menghapus soal"); return; }
      setData((d) => d?.filter((x) => x.id !== id) ?? d);
      setPilih((p) => { const n = new Set(p); n.delete(id); return n; });
    } finally {
      setHapus(null);
    }
  }

  function ambil() {
    const dipilih = (data ?? []).filter((s) => pilih.has(s.id)).map((s) => ({
      pertanyaan: s.pertanyaan, pilihanA: s.pilihanA ?? "", pilihanB: s.pilihanB ?? "", pilihanC: s.pilihanC ?? "", pilihanD: s.pilihanD ?? "", jawabanBenar: s.jawabanBenar ?? "",
    }));
    onPilih(dipilih);
    onClose();
  }

  const semuaTerpilih = tampil.length > 0 && tampil.every((s) => pilih.has(s.id));

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl dark:bg-slate-800 sm:rounded-3xl">
        <div className="app-sheet-header flex shrink-0 items-center gap-3 px-5 py-4" style={{ background: GRADIEN, color: "#FFFFFF" }}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)" }}><Library size={17} /></span>
          <p className="min-w-0 flex-1 truncate text-[15px] font-extrabold" style={{ color: "#FFFFFF" }}>Bank Soal {mapel}</p>
          <button type="button" data-keep-style onClick={onClose} aria-label="Tutup"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}><X size={16} /></button>
        </div>
        <div className="flex shrink-0 items-center gap-2 bg-slate-50 p-3 dark:bg-slate-900/40">
          <div className="relative min-w-0 flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari pertanyaan..."
              className="w-full rounded-xl bg-white py-2.5 pl-9 pr-3 text-xs text-slate-700 outline-none focus:ring-2 focus:ring-[#2962FF]/40 dark:bg-slate-800 dark:text-slate-200" />
          </div>
          <button type="button" disabled={!tampil.length}
            onClick={() => setPilih((p) => { const n = new Set(p); tampil.forEach((s) => (semuaTerpilih ? n.delete(s.id) : n.add(s.id))); return n; })}
            className="shrink-0 rounded-xl bg-white px-3 py-2.5 text-[11.5px] font-bold text-[#A61B2E] disabled:opacity-40 dark:bg-slate-800 dark:text-[#F5A3AE]">
            {semuaTerpilih ? "Batal semua" : "Pilih semua"}
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
          {galat ? (
            <p className="py-14 text-center text-sm font-semibold text-slate-500">{galat}</p>
          ) : !data ? (
            <div className="flex justify-center py-14"><Loader2 className="animate-spin text-[#2962FF]" /></div>
          ) : tampil.length === 0 ? (
            <p className="py-14 text-center text-sm font-semibold text-slate-500 dark:text-slate-400">{data.length ? "Soal tidak ditemukan" : "Bank soal masih kosong. Simpan soal dari tugas yang sudah dibuat."}</p>
          ) : tampil.map((s) => {
            const on = pilih.has(s.id);
            return (
              <div key={s.id} onClick={() => ubah(s.id)}
                className={`flex cursor-pointer gap-3 rounded-2xl p-3 transition-colors ${on ? "bg-[#2962FF]/10 ring-2 ring-[#2962FF] dark:bg-[#2962FF]/20" : "bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/40 dark:hover:bg-slate-900/70"}`}>
                <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${on ? "bg-[#D7263D] text-white" : "bg-white ring-1 ring-slate-300 dark:bg-slate-800 dark:ring-slate-600"}`}>{on && <CheckCircle2 size={13} />}</span>
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-line text-[12.5px] font-semibold text-slate-800 dark:text-slate-100">{s.pertanyaan}</p>
                  {pilihanGanda && (
                    <div className="mt-1.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {(["A", "B", "C", "D"] as const).map((h) => {
                        const isi = s[`pilihan${h}` as const];
                        if (!isi) return null;
                        const benar = s.jawabanBenar === h;
                        return <p key={h} className={`truncate rounded-lg px-2 py-1 text-[11px] ${benar ? "bg-[#22A06B]/12 font-bold text-[#15803D] dark:text-[#86EFAC]" : "text-slate-500 dark:text-slate-400"}`}>{h}. {isi}</p>;
                      })}
                    </div>
                  )}
                  <p className="mt-1.5 text-[10.5px] font-medium text-slate-400">Oleh {s.pembuat.nama}</p>
                </div>
                {s.milikSaya && (
                  <button type="button" onClick={(e) => { e.stopPropagation(); void hapusSoal(s.id); }} disabled={hapus === s.id} aria-label="Hapus dari bank soal"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-[#D97706]/10 hover:text-[#C2410C]">
                    {hapus === s.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex shrink-0 items-center justify-between gap-3 bg-slate-50 px-4 py-3 dark:bg-slate-900/40">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{pilih.size} soal dipilih</span>
          <button type="button" data-keep-style disabled={!pilih.size} onClick={ambil}
            className="rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-50" style={{ background: GRADIEN, color: "#FFFFFF" }}>
            Masukkan ke tugas
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
