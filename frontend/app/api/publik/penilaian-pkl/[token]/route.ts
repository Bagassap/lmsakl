import { NextResponse } from "next/server";

const BACKEND = process.env.BACKEND_URL || "http://localhost:3001";

type Ctx = { params: Promise<{ token: string }> };

async function teruskan(request: Request, ctx: Ctx, method: "GET" | "PUT") {
  const { token } = await ctx.params;
  const init: RequestInit = { method, cache: "no-store" };
  if (method === "PUT") {
    const body = await request.text();
    if (body.length > 200_000) return NextResponse.json({ message: "Data terlalu besar" }, { status: 413 });
    init.headers = { "Content-Type": "application/json" };
    init.body = body;
  }
  let res: Response;
  try {
    res = await fetch(`${BACKEND}/api/publik/penilaian-pkl/${encodeURIComponent(token)}`, init);
  } catch {
    return NextResponse.json({ message: "Server tidak dapat dijangkau" }, { status: 502 });
  }
  const data = await res.json().catch(() => null);
  return NextResponse.json(data ?? { message: "Permintaan gagal" }, { status: res.status, headers: { "Cache-Control": "no-store" } });
}

export function GET(request: Request, ctx: Ctx) { return teruskan(request, ctx, "GET"); }
export function PUT(request: Request, ctx: Ctx) { return teruskan(request, ctx, "PUT"); }
