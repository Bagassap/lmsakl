import { getCurrentUser } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/constants";
import { PengaturanClient } from "@/components/pengaturan/PengaturanClient";

export default async function AdminPengaturanPage() {
  const user = await getCurrentUser();
  return <PengaturanClient superAdmin={isSuperAdmin(user?.loginId)} />;
}
