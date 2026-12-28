import { GerbangInstansiPkl } from "@/components/magang/GerbangInstansiPkl";
import { KategoriPklLayout } from "@/components/magang/KategoriPklLayout";

export default function SiswaMagangLayout({ children }: { children: React.ReactNode }) {
  return (
    <GerbangInstansiPkl>
      <KategoriPklLayout role="siswa">{children}</KategoriPklLayout>
    </GerbangInstansiPkl>
  );
}
