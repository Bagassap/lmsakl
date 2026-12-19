import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND = process.env.BACKEND_URL || "http://localhost:3001";

type Ctx = { params: Promise<{ path?: string[] }> };

async function teruskan(request: Request, ctx: Ctx, method: "GET" | "POST" | "PUT" | "DELETE") {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ message: "Tidak terautentikasi" }, { status: 401 });
  const { path = [] } = await ctx.params;
  const sub = path.map(encodeURIComponent).join("/");
  const qs = new URL(request.url).search;
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  let body: BodyInit | undefined;
  const tipeMasuk = request.headers.get("content-type") ?? "";
  if (method === "POST" || method === "PUT") {
    if (tipeMasuk.includes("multipart/form-data")) {
      headers["Content-Type"] = tipeMasuk;
      body = await request.arrayBuffer();
    } else {
      headers["Content-Type"] = "application/json";
      body = await request.text();
    }
  }
  let res: Response;
  try {
    res = await fetch(`${BACKEND}/api/magang/penilaian${sub ? `/${sub}` : ""}${qs}`, { method, headers, body, cache: "no-store" });
  } catch {
    return NextResponse.json({ message: "Server tidak dapat dijangkau" }, { status: 502 });
  }
  const tipe = res.headers.get("content-type") ?? "";
  if (res.ok && (tipe.includes("spreadsheetml") || tipe.includes("application/pdf")) && res.body) {
    const h = new Headers();
    h.set("Content-Type", tipe);
    h.set("Content-Disposition", res.headers.get("content-disposition") ?? (tipe.includes("pdf") ? 'attachment; filename="Lembar_Penilaian_PKL.pdf"' : 'attachment; filename="Penilaian_PKL.xlsx"'));
    h.set("Cache-Control", "no-store");
    return new NextResponse(res.body, { status: 200, headers: h });
  }
  if (res.ok && tipe.startsWith("image/") && res.body) {
    return new NextResponse(res.body, { status: 200, headers: { "Content-Type": tipe, "Cache-Control": "no-store" } });
  }
  const data = await res.json().catch(() => null);
  return NextResponse.json(data ?? { message: res.ok ? "OK" : "Permintaan gagal" }, { status: res.status });
}

export function GET(request: Request, ctx: Ctx) { return teruskan(request, ctx, "GET"); }
export function POST(request: Request, ctx: Ctx) { return teruskan(request, ctx, "POST"); }
export function PUT(request: Request, ctx: Ctx) { return teruskan(request, ctx, "PUT"); }
export function DELETE(request: Request, ctx: Ctx) { return teruskan(request, ctx, "DELETE"); }
