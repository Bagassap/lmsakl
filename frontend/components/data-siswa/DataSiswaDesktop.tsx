"use client";

import type { ReactNode } from "react";
import { BarChart3 } from "lucide-react";
import { KartuSamping, PanelDesktopShell, PilihanSelect, StatistikRingkas } from "@/components/shared/PanelDesktop";
import { completeness, kelasShort, type KelasRef, type SiswaCardData } from "./shared";

export type FilterLengkap = "" | "lengkap" | "belum";

export function DataSiswaDesktop({
  kelasList, selectedKelasId, onKelas, search, onSearch, filterGender, onGender, filterLengkap, onLengkap,
  inKelas, jumlahTampil, aksi, tabel, sampingBawah, pemberitahuan,
}: {
  kelasList: KelasRef[];
  selectedKelasId: string;
  onKelas: (id: string) => void;
  search: string;
  onSearch: (v: string) => void;
  filterGender: string;
  onGender: (v: string) => void;
  filterLengkap: FilterLengkap;
  onLengkap: (v: FilterLengkap) => void;
  inKelas: SiswaCardData[];
  jumlahTampil: number;
  aksi?: ReactNode;
  tabel: ReactNode;
  sampingBawah?: ReactNode;
  pemberitahuan?: ReactNode;
}) {
  const total = inKelas.length;
  const lengkap = inKelas.filter((s) => completeness(s) === 100).length;
  const laki = inKelas.filter((s) => s.jenisKelamin === "Laki-laki").length;
  const perempuan = inKelas.filter((s) => s.jenisKelamin === "Perempuan").length;
  const punyaAkun = inKelas.filter((s) => s.user).length;
  const persen = total > 0 ? Math.round((lengkap / total) * 100) : 0;

  return (
    <PanelDesktopShell
      judul="Data Siswa"
      aksi={aksi}
      filter={<>
        <PilihanSelect label="Kelas" value={selectedKelasId} onChange={onKelas}
          options={kelasList.map((k) => ({ value: k.id, label: kelasShort(k.nama) }))} />
        <PilihanSelect label="Jenis Kelamin" value={filterGender} onChange={onGender}
          options={[{ value: "", label: `Semua (${total})` }, { value: "Laki-laki", label: `Laki-laki (${laki})` }, { value: "Perempuan", label: `Perempuan (${perempuan})` }]} />
        <PilihanSelect<FilterLengkap> label="Kelengkapan Data" value={filterLengkap} onChange={onLengkap}
          options={[{ value: "", label: "Semua" }, { value: "lengkap", label: `Lengkap (${lengkap})` }, { value: "belum", label: `Belum lengkap (${total - lengkap})` }]} />
      </>}
      judulData="Daftar Siswa"
      jumlah={jumlahTampil}
      cari={search}
      onCari={onSearch}
      placeholderCari="Cari nama atau NIS..."
      pemberitahuan={pemberitahuan}
      tabel={tabel}
      samping={<>
        <KartuSamping judul="Statistik Data Siswa" ikon={<BarChart3 size={18} />}>
          <StatistikRingkas
            persen={persen}
            labelPersen="data siswa sudah lengkap"
            status={{ teks: total - lengkap === 0 ? "Semua lengkap" : `${total - lengkap} belum lengkap`, ok: total > 0 && total === lengkap }}
            segmen={[
              { label: "Laki-laki", nilai: laki, warna: "#3B82F6" },
              { label: "Perempuan", nilai: perempuan, warna: "#EC4899" },
              { label: "Jenis kelamin kosong", nilai: Math.max(0, total - laki - perempuan), warna: "#94A3B8" },
            ]}
            kaki={[
              { label: "Total siswa", nilai: `${total}` },
              { label: "Punya akun", nilai: `${punyaAkun}/${total}` },
            ]}
          />
        </KartuSamping>
        {sampingBawah}
      </>}
    />
  );
}
