export async function unduhBerkas(url: string, cadangan: string) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const d = await res.json().catch(() => null);
    throw new Error(typeof d?.message === "string" ? d.message : "Gagal mengunduh berkas");
  }
  const blob = await res.blob();
  const nama = /filename="?([^";]+)"?/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? cadangan;
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
