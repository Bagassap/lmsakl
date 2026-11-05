import type { CSSProperties } from "react";

export const ICON_BLUE = "#D7263D";
export const ICON_YELLOW = "#A1F919";
export const ICON_RED = "#D7263D";
export const ICON_PURPLE = "#D7263D";

export const ICON_TINT_BLUE = "#FDECEE";
export const ICON_TINT_YELLOW = "#F6FEE8";
export const ICON_TINT_RED = "#FDECEE";
export const ICON_TINT_PURPLE = "#FDECEE";

export const ICON_COLORS = [ICON_BLUE, ICON_YELLOW, ICON_BLUE, ICON_YELLOW] as const;
export const ICON_TINTS = [ICON_TINT_BLUE, ICON_TINT_YELLOW, ICON_TINT_BLUE, ICON_TINT_YELLOW] as const;

export function iconColor(i: number): string {
  return ICON_COLORS[((i % ICON_COLORS.length) + ICON_COLORS.length) % ICON_COLORS.length];
}

export function iconTint(i: number): string {
  return ICON_TINTS[((i % ICON_TINTS.length) + ICON_TINTS.length) % ICON_TINTS.length];
}

export function iconFg(clr: string): string {
  return clr.toUpperCase() === ICON_YELLOW ? "#000000" : "#FFFFFF";
}

export function glossyIcon(clr: string): CSSProperties {
  return {
    background: `linear-gradient(155deg, rgba(255,255,255,0.4), rgba(255,255,255,0) 55%), ${clr}`,
    boxShadow: `0 5px 10px -3px ${clr}80, inset 0 2px 2px rgba(255,255,255,0.5), inset 0 -3px 4px rgba(0,0,0,0.18)`,
    color: iconFg(clr),
  };
}

export function iconSoft(clr: string): CSSProperties {
  return clr.toUpperCase() === ICON_YELLOW
    ? { background: ICON_YELLOW, color: "#000000" }
    : { background: "#F1F5F9", color: clr };
}
