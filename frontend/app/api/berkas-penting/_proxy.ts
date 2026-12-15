import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND = process.env.BACKEND_URL || "http://localhost:3001";

export async function proxyBerkas(path: string, init: { method?: string; json?: unknown; body?: BodyInit } = {}) {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ message: "Tidak terautentikasi" }, { status: 401 });
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (init.json !== undefined) headers["Content-Type"] = "application/json";
  try {
    const res = await fetch(`${BACKEND}/api/berkas-penting${path}`, {
      method: init.method ?? "GET",
      headers,
      body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
      cache: "no-store",
    });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: "Server tidak dapat dijangkau" }, { status: 502 });
  }
}

export async function proxyUnggah(request: Request) {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ message: "Tidak terautentikasi" }, { status: 401 });
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ message: "Berkas gagal diterima, coba unggah ulang" }, { status: 400 });
  }
  try {
    const res = await fetch(`${BACKEND}/api/berkas-penting`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
      cache: "no-store",
      signal: AbortSignal.timeout(300000),
    });
    const teks = await res.text();
    let data: unknown;
    try { data = JSON.parse(teks); } catch { data = { message: teks.trim() || `Gagal mengunggah (${res.status})` }; }
    return NextResponse.json(data, { status: res.status });
  } catch (e) {
    const err = e as Error & { cause?: { code?: string; message?: string } };
    const kode = err.cause?.code ?? err.name;
    console.error("[berkas-penting] unggah gagal:", kode, err.cause?.message ?? err.message);
    const pesan = kode === "ECONNREFUSED" ? "Server sedang tidak aktif, coba lagi sebentar"
      : kode === "TimeoutError" ? "Unggahan terlalu lama, coba lagi"
      : `Koneksi ke server terputus saat mengunggah (${kode})`;
    return NextResponse.json({ message: pesan }, { status: 502 });
  }
}
