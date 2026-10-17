"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Send, X } from "lucide-react";

// Nomor WA bantuan: 0856-4016-8132 (format internasional untuk wa.me)
const WA_BANTUAN = "6285640168132";
const WA_GREEN = "#25D366";

// Halaman dashboard punya bottom nav di mobile, jadi tombol dinaikkan agar tidak menutupinya
const DASHBOARD_PREFIX = ["/admin", "/guru", "/siswa"];

function WhatsAppIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

export function WhatsAppBantuan() {
  const pathname = usePathname() ?? "";
  const [open, setOpen] = useState(false);
  const [pesan, setPesan] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const diDashboard = DASHBOARD_PREFIX.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  function kirim() {
    const teks = pesan.trim();
    if (!teks) return;
    window.open(`https://wa.me/${WA_BANTUAN}?text=${encodeURIComponent(teks)}`, "_blank", "noopener,noreferrer");
    setPesan("");
    setOpen(false);
  }

  return (
    <div
      className={`fixed right-4 z-35 flex flex-col items-end gap-3 lg:right-6 ${
        diDashboard
          ? "bottom-[calc(env(safe-area-inset-bottom)+84px)] lg:bottom-6"
          : "bottom-[calc(env(safe-area-inset-bottom)+20px)] lg:bottom-6"
      }`}
    >
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: "spring", damping: 24, stiffness: 320 }}
            className="w-[min(20rem,calc(100vw-2rem))] origin-bottom-right overflow-hidden rounded-3xl bg-white shadow-[0_18px_40px_-12px_rgba(0,0,0,0.35)] dark:bg-[#1c2434]"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 text-white" style={{ background: WA_GREEN }}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20">
                <WhatsAppIcon size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold">Bantuan</p>
                <p className="truncate text-[11px] font-medium text-white/85">Chat admin via WhatsApp</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Tutup bantuan"
                className="flex h-8 w-8 items-center justify-center rounded-full text-white/90 active:bg-white/20">
                <X size={16} />
              </button>
            </div>

            <form className="p-4" onSubmit={(e) => { e.preventDefault(); kirim(); }}>
              <p className="rounded-2xl rounded-tl-sm bg-slate-100 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                Halo! Ada kendala? Tulis pesan Anda, nanti langsung diarahkan ke WhatsApp bantuan.
              </p>
              <div className="mt-3 flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  value={pesan}
                  onChange={(e) => setPesan(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); kirim(); }
                  }}
                  rows={2}
                  placeholder="Ketik pesan..."
                  className="min-h-11 flex-1 resize-none rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-[#25D366] focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                />
                <button type="submit" disabled={!pesan.trim()} aria-label="Kirim ke WhatsApp"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition-opacity disabled:opacity-40"
                  style={{ background: WA_GREEN }}>
                  <Send size={17} />
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        whileTap={{ scale: 0.92 }}
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Tutup bantuan" : "Bantuan via WhatsApp"}
        className={`flex h-13 items-center justify-center gap-2 rounded-full text-white ${open ? "w-13" : "pl-3.5 pr-4.5"}`}
        style={{
          background: `linear-gradient(155deg, rgba(255,255,255,0.35), rgba(255,255,255,0) 55%), ${WA_GREEN}`,
          boxShadow: `0 10px 22px -6px ${WA_GREEN}99, inset 0 2px 2px rgba(255,255,255,0.45), inset 0 -3px 4px rgba(0,0,0,0.15)`,
        }}
      >
        {open ? <X size={22} /> : (
          <>
            <WhatsAppIcon size={24} />
            <span className="text-sm font-extrabold">Bantuan</span>
          </>
        )}
      </motion.button>
    </div>
  );
}
