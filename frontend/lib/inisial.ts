const WARNA_INISIAL = ["#D7263D", "#D97706", "#0EA5E9", "#22A06B", "#A855F7", "#D97706"];

export function inisial(nama: string): string {
  const kata = nama.split(",")[0].replace(/[^A-Za-z\s]/g, " ").trim().split(/\s+/).filter(Boolean);
  return ((kata[0]?.[0] ?? "") + (kata.length > 1 ? kata[kata.length - 1][0] : "")).toUpperCase() || "?";
}

export function warnaInisial(nama: string): string {
  let h = 0;
  for (const c of nama) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return WARNA_INISIAL[h % WARNA_INISIAL.length];
}
