import type { MetadataRoute } from "next";

const ICON_VERSION = 6;
const PWA_VERSION = "3";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "LMS AKL | SMK Ma'arif NU 01 Limpung",
    short_name: "LMS AKL",
    description:
      "Sistem pembelajaran digital untuk siswa, guru, dan admin jurusan Akuntansi dan Keuangan Lembaga SMK Ma'arif NU 01 Limpung.",
    lang: "id",
    start_url: `/?pwa=${PWA_VERSION}`,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFFFFF",
    theme_color: "#D7263D",
    categories: ["education"],
    icons: [
      { src: `/icon-192.png?v=${ICON_VERSION}`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `/icon-512.png?v=${ICON_VERSION}`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `/icon-maskable-192.png?v=${ICON_VERSION}`, sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: `/icon-maskable-512.png?v=${ICON_VERSION}`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
