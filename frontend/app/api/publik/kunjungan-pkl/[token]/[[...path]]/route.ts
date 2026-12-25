import { NextResponse } from "next/server";

const BACKEND = process.env.BACKEND_URL || "http://localhost:3001";
const MAKS = 40 * 1024 * 1024;

type Ctx = { params: Promise<{ token: string; path?: string[] }> };

async function teruskan(request: Request, ctx: Ctx, method: "GET" | "POST") {
  const { token, path = [] } = await ctx.params;
  const sub = path.map(encodeURIComponent).join("/");
  const qs = new URL(request.url).search;
  const headers: Record<string, string> = {};
  const ua = request.headers.get("user-agent");
  if (ua) headers["User-Agent"] = ua;
  let body: BodyInit | undefined;
  if (method === "POST") {
    const tipe = request.headers.get("content-type") ?? "";
    if (!tipe.includes("multipart/form-data")) return NextResponse.json({ message: "Format tidak didukung" }, { status: 415 });
    const buf = await request.arrayBuffer();
    if (buf.byteLength > MAKS) return NextResponse.json({ message: "Foto terlalu besar" }, { status: 413 });
    headers["Content-Type"] = tipe;
    body = buf;
  }
  let res: Response;
  try {
    res = await fetch(`${BACKEND}/api/publik/kunjungan-pkl/${encodeURIComponent(token)}${sub ? `/${sub}` : ""}${qs}`, { method, headers, body, cache: "no-store" });
  } catch {
    return NextResponse.json({ message: "Server tidak dapat dijangkau" }, { status: 502 });
  }
  const tipe = res.headers.get("content-type") ?? "";
  if (res.ok && /^image\//.test(tipe) && res.body) {
    return new NextResponse(res.body, { status: 200, headers: { "Content-Type": tipe, "Cache-Control": "private, max-age=300" } });
  }
  const data = await res.json().catch(() => null);
  return NextResponse.json(data ?? { message: res.ok ? "OK" : "Permintaan gagal" }, { status: res.status, headers: { "Cache-Control": "no-store" } });
}

export function GET(request: Request, ctx: Ctx) { return teruskan(request, ctx, "GET"); }
export function POST(request: Request, ctx: Ctx) { return teruskan(request, ctx, "POST"); }
