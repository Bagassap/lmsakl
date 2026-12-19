export const SUPER_ADMIN_LOGIN_IDS: readonly string[] = ["bagas"];

export const isSuperAdmin = (loginId?: string | null) => !!loginId && SUPER_ADMIN_LOGIN_IDS.includes(loginId);
