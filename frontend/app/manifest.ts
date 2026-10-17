import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "LMS AKL | SMK Ma'arif NU 01 Limpung",
    short_name: "LMS AKL",
    description:
      "Sistem pembelajaran digital untuk siswa, guru, dan admin jurusan Akuntansi dan Keuangan Lembaga SMK Ma'arif NU 01 Limpung.",
    lang: "id",
    start_url: "/login",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFFFFF",
    theme_color: "#D7263D",
    categories: ["education"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
