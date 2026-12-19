import { getCurrentUser } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/constants";
import DataSiswaAdminClient from "./DataSiswaAdminClient";

export default async function AdminDataSiswaPage() {
  const user = await getCurrentUser();
  return <DataSiswaAdminClient superAdmin={isSuperAdmin(user?.loginId)} />;
}
