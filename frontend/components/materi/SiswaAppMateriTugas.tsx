"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import {
  Award, BookOpen, ClipboardList, Send, Clock, FileText, Search, Paperclip,
  Users, CheckCircle2,
} from "lucide-react";
import { LayarDetailApp, type AksiDetail } from "@/components/materi/LayarDetailApp";
import { gayaTugas, jenisMateri } from "@/components/materi/warnaJenis";
import { namaOrang } from "@/lib/nama";
import {
  formatTgl, formatTglJam, isTugasActive, statusInfo, type TugasItem, type TugasSubmisiItem,
} from "@/components/tugas/types";
import type { MateriItem } from "@/components/materi/MateriFormModal";
import { BarisItem, KartuUnggulan, PilMapel, TabSegmen } from "@/components/materi/AppMateriTugasUI";


type Tab = "materi" | "tugas";
type Selected = { kind: "materi"; item: MateriItem; i: number } | { kind: "tugas"; item: TugasItem; i: number } | null;

const TIPE_LABEL: Record<string, string> = {
  SUBMIT: "Unggah File",
  SPREADSHEET: "Spreadsheet",
  PILIHAN_GANDA: "Pilihan Ganda",
  ESSAY: "Esai",
};

function relDeadline(deadline: string) {
  const ms = new Date(deadline).getTime() - Date.now();
  if (ms <= 0) return "Berakhir";
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 24) return `${Math.max(hours, 1)} jam lagi`;
  return `${Math.floor(hours / 24)} hari lagi`;
}

export function SiswaAppMateriTugas({
  materi, tugas, loading, initialTab, onKumpulkan, onLihatSubmisi,
}: {
  materi: MateriItem[];
  tugas: TugasItem[];
  loading: boolean;
  initialTab: Tab;
  onKumpulkan: (t: TugasItem) => void;
  onLihatSubmisi: (s: TugasSubmisiItem, t: TugasItem) => void;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [search, setSearch] = useState("");
  const [mapel, setMapel] = useState<string>("Semua");
  const [selected, setSelected] = useState<Selected>(null);

  const materiSorted = useMemo(
    () => [...materi].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
    [materi],
  );
  const tugasSorted = useMemo(() => {
    const aktif = tugas.filter(isTugasActive).sort((a, b) => +new Date(a.deadline) - +new Date(b.deadline));
    const lewat = tugas.filter((t) => !isTugasActive(t)).sort((a, b) => +new Date(b.deadline) - +new Date(a.deadline));
    return [...aktif, ...lewat];
  }, [tugas]);

  const source = tab === "materi" ? materiSorted : tugasSorted;
  const mapelList = useMemo(
    () => ["Semua", ...Array.from(new Set(source.map((x) => x.mapel).filter(Boolean)))],
    [source],
  );

  const q = search.trim().toLowerCase();
  const filtered = source.filter(
    (x) => (mapel === "Semua" || x.mapel === mapel) && (!q || x.judul.toLowerCase().includes(q) || x.mapel.toLowerCase().includes(q)),
  );
  const featured = filtered.slice(0, 5);

  function switchTab(t: Tab) {
    setTab(t);
    setMapel("Semua");
    setSearch("");
  }

  function openDetail(item: MateriItem | TugasItem, i: number) {
    setSelected(tab === "materi" ? { kind: "materi", item: item as MateriItem, i } : { kind: "tugas", item: item as TugasItem, i });
  }

  function gayaItem(item: MateriItem | TugasItem) {
    return tab === "materi" ? jenisMateri((item as MateriItem).fileName ?? (item as MateriItem).fileUrl) : gayaTugas((item as TugasItem).tipe);
  }

  function itemMeta(item: MateriItem | TugasItem) {
    if (tab === "materi") {
      return { icon: Clock, text: formatTgl((item as MateriItem).createdAt), done: false };
    }
    const t = item as TugasItem;
    if ((t.submisi?.length ?? 0) > 0) return { icon: CheckCircle2, text: "Terkumpul", done: true };
    return { icon: Clock, text: relDeadline(t.deadline), done: false };
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">Belajar &amp; Praktik</p>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Materi &amp; Tugas</h1>
      </div>

      <div className="relative">
        <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={tab === "materi" ? "Cari materi..." : "Cari tugas..."}
          className="w-full rounded-xl bg-slate-100 py-3.5 pl-11 pr-4 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-[#D7263D]/30 dark:bg-slate-800 dark:text-slate-200"
        />
      </div>

      <TabSegmen tabs={[["materi", "Materi"], ["tugas", "Tugas"]] as const} value={tab} onChange={switchTab} layoutId="app-mt-tab" />

      {mapelList.length > 1 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {mapelList.map((m) => {
            const active = mapel === m;
            return (
              <PilMapel key={m} aktif={active} onClick={() => setMapel(m)}>{m}</PilMapel>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />)}
        </div>
      ) : filtered.length === 0 ? (
        <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
          {q || mapel !== "Semua" ? "Tidak ada hasil" : tab === "materi" ? "Belum ada materi" : "Belum ada tugas"}
        </p>
      ) : (
        <>
          <section>
            <h2 className="mb-3 text-[15px] font-extrabold text-slate-900 dark:text-white">
              {tab === "materi" ? "Materi Terbaru" : "Tugas Terdekat"}
            </h2>
            <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {featured.map((item, i) => {
                const meta = itemMeta(item);
                return (
                  <KartuUnggulan key={item.id} icon={tab === "materi" ? BookOpen : ClipboardList} jenis={tab} judul={item.judul} mapel={item.mapel} meta={meta} onOpen={() => openDetail(item, i)}
                    gaya={gayaItem(item)} />
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-[15px] font-extrabold text-slate-900 dark:text-white">
              {tab === "materi" ? "Semua Materi" : "Semua Tugas"}
            </h2>
            <ul className="space-y-3">
              {filtered.map((item, i) => {
                const meta = itemMeta(item);
                return (
                  <li key={item.id}>
                    <BarisItem icon={tab === "materi" ? BookOpen : ClipboardList} jenis={tab} judul={item.judul} mapel={item.mapel}
                      tanggal={tab === "materi" ? formatTgl((item as MateriItem).createdAt) : formatTgl((item as TugasItem).deadline)}
                      meta={meta} onOpen={() => openDetail(item, i)}
                      gaya={gayaItem(item)} pengajar={item.createdBy?.nama ? namaOrang(item.createdBy.nama) : undefined} />
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}

      <AnimatePresence>
        {selected && (
          <DetailScreen
            key={selected.item.id}
            selected={selected}
            onBack={() => setSelected(null)}
            onBuka={(id) => router.push(`/siswa/materi/${id}`)}
            onKumpulkan={(t) => { setSelected(null); onKumpulkan(t); }}
            onLihatSubmisi={(s, t) => { setSelected(null); onLihatSubmisi(s, t); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function DetailScreen({ selected, onBack, onBuka, onKumpulkan, onLihatSubmisi }: {
  selected: NonNullable<Selected>;
  onBack: () => void;
  onBuka: (materiId: string) => void;
  onKumpulkan: (t: TugasItem) => void;
  onLihatSubmisi: (s: TugasSubmisiItem, t: TugasItem) => void;
}) {
  if (selected.kind === "materi") {
    const m = selected.item;
    return (
      <LayarDetailApp
        jenis="materi" icon={BookOpen} judul={m.judul} mapel={m.mapel} onBack={onBack}
        info={[
          { icon: FileText, label: "Mata Pelajaran", value: m.mapel },
          { icon: Clock, label: "Diunggah", value: formatTgl(m.createdAt) },
          { icon: Paperclip, label: "Berkas", value: m.fileName ?? "Materi interaktif" },
          { icon: Users, label: "Kelas", value: m.kelasList.length ? `${m.kelasList.length} kelas` : "-" },
        ]}
        deskripsi={m.deskripsi}
        kelas={m.kelasList.map((k) => k.nama)}
        utama={{ label: "Buka Materi", icon: BookOpen, onClick: () => onBuka(m.id) }}
      />
    );
  }

  const t = selected.item;
  const submisi = t.submisi?.[0];
  const aktif = isTugasActive(t);
  const status = submisi
    ? { icon: CheckCircle2, text: statusInfo(submisi.status).label, done: true }
    : { icon: Clock, text: aktif ? relDeadline(t.deadline) : "Berakhir" };

  let utama: AksiDetail;
  if (submisi) utama = { label: "Lihat Pengumpulan", icon: Send, onClick: () => onLihatSubmisi(submisi, t) };
  else if (!aktif) utama = { label: "Waktu Habis", disabled: true };
  else utama = { label: t.tipe === "SUBMIT" ? "Kumpulkan Tugas" : "Kerjakan Sekarang", icon: Send, onClick: () => onKumpulkan(t) };

  return (
    <LayarDetailApp
      jenis="tugas" icon={ClipboardList} judul={t.judul} mapel={t.mapel} status={status} onBack={onBack}
      info={[
        { icon: ClipboardList, label: "Jenis Tugas", value: TIPE_LABEL[t.tipe] ?? t.tipe },
        { icon: Clock, label: "Batas Waktu", value: formatTglJam(t.deadline) },
        { icon: FileText, label: "Mata Pelajaran", value: t.mapel },
        submisi && typeof submisi.nilai === "number"
          ? { icon: Award, label: "Nilai", value: String(submisi.nilai) }
          : { icon: CheckCircle2, label: "Status", value: submisi ? statusInfo(submisi.status).label : aktif ? "Belum dikumpulkan" : "Berakhir" },
      ]}
      deskripsi={t.deskripsi}
      lampiran={t.fileUrl ? { nama: t.fileName ?? "Lampiran tugas", href: t.fileUrl } : null}
      utama={utama}
    />
  );
}
