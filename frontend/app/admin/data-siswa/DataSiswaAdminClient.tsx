"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useToast } from "@/components/shared/ToastSystem";
import { WaliKelasBaris, type WaliKelasInfo } from "@/components/data-siswa/WaliKelasBaris";
import { PasswordSiswaModal } from "@/components/shared/PasswordSiswaModal";
import { namaOrang } from "@/lib/nama";
import { ArrowUpCircle } from "lucide-react";
import { ResetPasswordModal } from "@/components/shared/ResetPasswordModal";
import { DataSiswaHeader } from "@/components/data-siswa/DataSiswaHeader";
import { FilterBar } from "@/components/data-siswa/FilterBar";
import { DataSiswaAksiCard } from "@/components/data-siswa/DataSiswaAksiCard";
import { DataSiswaPanelAksi } from "@/components/data-siswa/DataSiswaPanelAksi";
import { KenaikanKelasModal } from "@/components/data-siswa/KenaikanKelasModal";
import { SiswaTable } from "@/components/data-siswa/SiswaTable";
import { DataSiswaDesktop, type FilterLengkap } from "@/components/data-siswa/DataSiswaDesktop";
import { EditSiswaModal } from "@/components/data-siswa/EditSiswaModal";
import { type SiswaCardData, type KelasRef, getNama, completeness } from "@/components/data-siswa/shared";
import { namaSiswa } from "@/lib/nama";

export default function DataSiswaAdminClient({ superAdmin }: { superAdmin: boolean }) {
  const [statusAkun, setStatusAkun] = useState<Record<string, { mustChangePassword: boolean; fotoProfil?: string | null }>>({});
  const [waliAksi, setWaliAksi] = useState<{ jenis: "lihat" | "reset"; wali: WaliKelasInfo } | null>(null);
  const [siswaList, setSiswaList] = useState<SiswaCardData[]>([]);
  const [kelasList, setKelasList] = useState<KelasRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedKelasId, setSelectedKelasId] = useState("");
  const [search, setSearch] = useState("");
  const [filterGender, setFilterGender] = useState("");
  const [filterLengkap, setFilterLengkap] = useState<FilterLengkap>("");
  const [editTarget, setEditTarget] = useState<SiswaCardData | null>(null);
  const [resetTarget, setResetTarget] = useState<SiswaCardData | null>(null);
  const [kenaikanOpen, setKenaikanOpen] = useState(false);
  const toast = useToast();

  const loadKelasList = useCallback(async () => {
    const res = await fetch("/api/kelas");
    const list = await res.json().catch(() => []);
    setKelasList(Array.isArray(list) ? list : []);
  }, []);

  useEffect(() => { loadKelasList(); }, [loadKelasList]);

  useEffect(() => {
    if (!selectedKelasId && kelasList.length > 0) setSelectedKelasId(kelasList[0].id);
  }, [kelasList, selectedKelasId]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/siswa");
      if (res.ok) setSiswaList(await res.json());
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const inKelas = useMemo(
    () => siswaList.filter((s) => s.kelas.id === selectedKelasId),
    [siswaList, selectedKelasId],
  );

  const displayed = inKelas
    .filter((s) => (filterGender ? s.jenisKelamin === filterGender : true))
    .filter((s) => (filterLengkap === "lengkap" ? completeness(s) === 100 : filterLengkap === "belum" ? completeness(s) < 100 : true))
    .filter((s) => (search ? (getNama(s).toLowerCase().includes(search.toLowerCase()) || s.nis.includes(search)) : true));

  function handleSaved() {
    fetchData();
    setEditTarget(null);
  }
  async function handleImpersonate(s: SiswaCardData) {
    if (!s.user) return;
    try {
      const res = await fetch(`/api/users/${s.user.id}/impersonate`, { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message ?? `Error ${res.status}`);
      sessionStorage.setItem("lms_session", "1");
      window.location.href = data.redirectTo || "/siswa/dashboard";
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Gagal memulai mode pemantauan.";
      toast.error("Gagal memantau akun", msg);
    }
  }

  async function handleKeluarkan(s: SiswaCardData) {
    const nama = namaSiswa(getNama(s));
    const ok = await toast.confirm(
      "Hapus siswa ini secara permanen?",
      `"${nama}" beserta SELURUH riwayatnya (absensi, tugas, PKL, UKK) dan akun login (kalau ada) akan DIHAPUS PERMANEN dari sistem. Aksi ini TIDAK BISA DIBATALKAN.`,
    );
    if (!ok) return;
    const res = await fetch(`/api/siswa/${s.id}/keluarkan`, { method: "PATCH" });
    if (res.ok) {
      toast.success("Siswa dihapus permanen", nama);
      fetchData();
    } else {
      const d = await res.json().catch(() => null);
      toast.error(d?.message ?? "Gagal menghapus siswa", "");
    }
  }

  useEffect(() => {
    if (!superAdmin) return;
    let batal = false;
    fetch("/api/users/password-status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((list: { id: string; mustChangePassword: boolean; fotoProfil?: string | null }[]) => {
        if (batal || !Array.isArray(list)) return;
        const peta: Record<string, { mustChangePassword: boolean; fotoProfil?: string | null }> = {};
        for (const a of list) peta[a.id] = { mustChangePassword: a.mustChangePassword, fotoProfil: a.fotoProfil };
        setStatusAkun(peta);
      })
      .catch(() => {});
    return () => { batal = true; };
  }, [superAdmin]);

  const isFiltered = !!(search || filterGender || filterLengkap);
  const selectedKelas = kelasList.find((k) => k.id === selectedKelasId);
  const waliUser = selectedKelas?.waliKelasGuru?.user;
  const wali: WaliKelasInfo | null = waliUser
    ? { id: waliUser.id, nama: waliUser.nama, fotoProfil: statusAkun[waliUser.id]?.fotoProfil, mustChangePassword: statusAkun[waliUser.id]?.mustChangePassword }
    : null;
  const barisWali = (
    <WaliKelasBaris wali={wali} kelasNama={selectedKelas?.nama}
      onLihat={wali ? () => setWaliAksi({ jenis: "lihat", wali }) : undefined}
      onReset={wali ? () => setWaliAksi({ jenis: "reset", wali }) : undefined} />
  );

  return (
    <div>
      <DataSiswaHeader title="Data Siswa" />

      <DataSiswaDesktop
        kelasList={kelasList} selectedKelasId={selectedKelasId} onKelas={setSelectedKelasId}
        search={search} onSearch={setSearch}
        filterGender={filterGender} onGender={setFilterGender}
        filterLengkap={filterLengkap} onLengkap={setFilterLengkap}
        inKelas={inKelas} jumlahTampil={displayed.length}
        pemberitahuan={barisWali}
        aksi={<button type="button" onClick={() => setKenaikanOpen(true)}
          className="flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-white hover:brightness-110">
          <ArrowUpCircle size={14} /> Kenaikan Kelas
        </button>}
        tabel={
          <SiswaTable
              loading={loading}
              siswas={displayed}
              onEdit={setEditTarget}
              onResetPassword={setResetTarget}
              lihatPassword
              onImpersonate={handleImpersonate}
              onKeluarkan={handleKeluarkan}
              mobileNative
            />
        }
        sampingBawah={<DataSiswaPanelAksi role="admin" kelasId={selectedKelasId || undefined} kelasNama={selectedKelas?.nama} onKenaikan={() => setKenaikanOpen(true)} />}
      />

      <div className="mt-0 grid grid-cols-1 items-start gap-4 lg:hidden">
        <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800 lg:col-span-3">
          <FilterBar
            search={search} onSearch={setSearch}
            filterGender={filterGender} onFilterGender={setFilterGender}
            kelasList={kelasList} selectedKelasId={selectedKelasId} onSelectKelas={setSelectedKelasId}
            siswaList={inKelas}
            isFiltered={isFiltered}
            onReset={() => { setSearch(""); setFilterGender(""); setFilterLengkap(""); }}
            loading={loading}
            totalCount={inKelas.length}
            displayedCount={displayed.length}
            compact
          />
          <div className="border-t border-slate-100 pt-3 dark:border-slate-700/50">
            {barisWali}
            <SiswaTable
              loading={loading}
              siswas={displayed}
              onEdit={setEditTarget}
              onResetPassword={setResetTarget}
              lihatPassword
              onImpersonate={handleImpersonate}
              onKeluarkan={handleKeluarkan}
              mobileNative
            />
          </div>
        </div>

        <DataSiswaAksiCard role="admin" kelasId={selectedKelasId || undefined} kelasNama={selectedKelas?.nama} onKenaikan={() => setKenaikanOpen(true)} />
      </div>

      <KenaikanKelasModal
        open={kenaikanOpen}
        onClose={() => setKenaikanOpen(false)}
        kelasList={kelasList}
        onDone={() => { loadKelasList(); fetchData(); }}
      />

      {editTarget && <EditSiswaModal siswa={editTarget} kelasList={kelasList} onClose={() => setEditTarget(null)} onSave={handleSaved} />}

      {waliAksi?.jenis === "lihat" && (
        <PasswordSiswaModal
          jenis="guru"
          userId={waliAksi.wali.id}
          nama={namaOrang(waliAksi.wali.nama)}
          onClose={() => setWaliAksi(null)}
          onReset={() => setWaliAksi({ jenis: "reset", wali: waliAksi.wali })}
        />
      )}

      {waliAksi?.jenis === "reset" && (
        <ResetPasswordModal
          userId={waliAksi.wali.id}
          userName={namaOrang(waliAksi.wali.nama)}
          mustChangePassword={!!waliAksi.wali.mustChangePassword}
          onClose={() => setWaliAksi(null)}
          onSuccess={() => { fetchData(); loadKelasList(); }}
        />
      )}

      {resetTarget?.user && (
        <ResetPasswordModal
          userId={resetTarget.user.id}
          userName={namaSiswa(getNama(resetTarget))}
          nis={resetTarget.nis}
          mustChangePassword={resetTarget.user.mustChangePassword}
          onClose={() => setResetTarget(null)}
          onSuccess={fetchData}
        />
      )}
    </div>
  );
}
