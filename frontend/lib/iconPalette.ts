import type { CSSProperties } from "react";

// 4 warna utama ikon, mengikuti dashboard admin Lungo. Semua ikon berwarna wajib memakai salah satunya,
// dan deretan ikon diwarnai bergiliran dengan iconColor(i) agar ikon yang berdampingan tidak pernah sama.
export const ICON_BLUE = "#0540F2";
export const ICON_YELLOW = "#F2CB05";
export const ICON_RED = "#DC2626";
export const ICON_PURPLE = "#7C3AED";

export const ICON_TINT_BLUE = "#E0E8FF";
export const ICON_TINT_YELLOW = "#FEF3C7";
export const ICON_TINT_RED = "#FEE2E2";
export const ICON_TINT_PURPLE = "#EDE9FE";

// Kombinasi warna menu: biru + kuning bergiliran. Merah & ungu hanya untuk status bermakna (Alpa, Sakit, Revisi, dll).
// Panjang tetap 4 karena ada pemakaian index tetap seperti [2] / [3].
export const ICON_COLORS = [ICON_BLUE, ICON_YELLOW, ICON_BLUE, ICON_YELLOW] as const;
export const ICON_TINTS = [ICON_TINT_BLUE, ICON_TINT_YELLOW, ICON_TINT_BLUE, ICON_TINT_YELLOW] as const;

export function iconColor(i: number): string {
  return ICON_COLORS[((i % ICON_COLORS.length) + ICON_COLORS.length) % ICON_COLORS.length];
}

export function iconTint(i: number): string {
  return ICON_TINTS[((i % ICON_TINTS.length) + ICON_TINTS.length) % ICON_TINTS.length];
}

// Warna glyph/teks di atas ikon: kuning terlalu terang untuk putih, jadi pakai navy
export function iconFg(clr: string): string {
  return clr.toUpperCase() === ICON_YELLOW ? "#0B0940" : "#FFFFFF";
}

// Tile ikon 3D glossy (kilau atas + bayangan dalam)
export function glossyIcon(clr: string): CSSProperties {
  return {
    background: `linear-gradient(155deg, rgba(255,255,255,0.4), rgba(255,255,255,0) 55%), ${clr}`,
    boxShadow: `0 5px 10px -3px ${clr}80, inset 0 2px 2px rgba(255,255,255,0.5), inset 0 -3px 4px rgba(0,0,0,0.18)`,
    color: iconFg(clr),
  };
}

// Ikon gaya lembut (latar tint + glyph berwarna). Kuning dibuat solid dengan glyph navy agar tetap terlihat.
export function iconSoft(clr: string): CSSProperties {
  return clr.toUpperCase() === ICON_YELLOW
    ? { background: ICON_YELLOW, color: "#0B0940" }
    : { background: `${clr}18`, color: clr };
}
