"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { halamanSelaluTerang, terapkanTema } from "@/lib/tema";

export function TemaHalaman() {
  const pathname = usePathname();
  useEffect(() => {
    const publik = halamanSelaluTerang(pathname);
    document.documentElement.toggleAttribute("data-publik", publik);
    if (publik) document.documentElement.classList.remove("dark");
    else terapkanTema();
  }, [pathname]);
  return null;
}
