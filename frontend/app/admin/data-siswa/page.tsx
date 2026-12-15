import { getCurrentUser } from "@/lib/auth";
import { SUPER_ADMIN_LOGIN_ID } from "@/lib/constants";
import DataSiswaAdminClient from "./DataSiswaAdminClient";

export default async function AdminDataSiswaPage() {
  const user = await getCurrentUser();
  return <DataSiswaAdminClient superAdmin={user?.loginId === SUPER_ADMIN_LOGIN_ID} />;
}
