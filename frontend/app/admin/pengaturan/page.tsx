import { getCurrentUser } from "@/lib/auth";
import { SUPER_ADMIN_LOGIN_ID } from "@/lib/constants";
import { PengaturanClient } from "@/components/pengaturan/PengaturanClient";

export default async function AdminPengaturanPage() {
  const user = await getCurrentUser();
  return <PengaturanClient superAdmin={user?.loginId === SUPER_ADMIN_LOGIN_ID} />;
}
