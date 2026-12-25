import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ToastProvider } from "@/components/shared/ToastSystem";
import { PwaInstall } from "@/components/shared/PwaInstall";
import { AppModeFlag } from "@/components/shared/AppModeFlag";
import { TemaHalaman } from "@/components/shared/TemaHalaman";
import { PwaReinstallGate } from "@/components/shared/PwaReinstallGate";
import { IconToneRotator } from "@/components/shared/IconToneRotator";

const satoshi = localFont({
  src: [
    {
      path: "./fonts/Satoshi-Variable.woff2",
      weight: "300 900",
      style: "normal",
    },
    {
      path: "./fonts/Satoshi-VariableItalic.woff2",
      weight: "300 900",
      style: "italic",
    },
  ],
  variable: "--font-satoshi",
  display: "swap",
});

const digital = localFont({
  src: "./fonts/DSEG7Classic-Bold.woff2",
  weight: "700",
  style: "normal",
  variable: "--font-digital",
  display: "swap",
});

export const metadata: Metadata = {
  title: "LMS AKL | SMK Ma'arif NU 01 Limpung",
  description:
    "Sistem pembelajaran digital untuk siswa, guru, dan admin jurusan Akuntansi dan Keuangan Lembaga SMK Ma'arif NU 01 Limpung.",
  appleWebApp: {
    capable: true,
    title: "LMS AKL",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#D7263D",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning className={`${satoshi.variable} ${digital.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: 'try{if(window.matchMedia("(max-width:1023px)").matches)document.documentElement.setAttribute("data-boot-mobile","1")}catch(e){}' }} />
        <script dangerouslySetInnerHTML={{ __html: 'try{var t=null;try{t=localStorage.getItem("theme")}catch(e){}var p=location.pathname,l=p==="/"||/^\/(login|lupa-password|change-password|lengkapi-profil|lengkapi-foto-profil|penilaian-pkl|kunjungan-pkl)(\/|$)/.test(p);var d=!l&&(t==="dark"||t==="light"?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);if(l)document.documentElement.setAttribute("data-publik","")}catch(e){}' }} />
        <script dangerouslySetInnerHTML={{ __html: 'try{var m=function(){try{localStorage.setItem("lms_pwa_ok","3")}catch(e){}};addEventListener("appinstalled",m);if(matchMedia("(display-mode: standalone)").matches&&new URLSearchParams(location.search).get("pwa")==="3")m()}catch(e){}' }} />
      </head>
      <body className="min-h-full flex flex-col bg-white text-black">
        <ToastProvider>
          {children}
          <PwaInstall />
          <AppModeFlag />
          <TemaHalaman />
          <IconToneRotator />
          <PwaReinstallGate />
        </ToastProvider>
      </body>
    </html>
  );
}
