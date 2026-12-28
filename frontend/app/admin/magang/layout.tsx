import { KategoriPklLayout } from "@/components/magang/KategoriPklLayout";

export default function AdminMagangLayout({ children }: { children: React.ReactNode }) {
  return <KategoriPklLayout role="admin">{children}</KategoriPklLayout>;
}
