import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND = process.env.BACKEND_URL || "http://localhost:3001";

export type CtxPath = { params: Promise<{ path?: string[] }> };

const BINER = /application\/(pdf|vnd\.openxmlformats|octet-stream|zip)|^image\//;

async function teruskan(prefix: string, request: Request, ctx: CtxPath, method: string) {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ message: "Tidak terautentikasi" }, { status: 401 });
  const { path = [] } = await ctx.params;
  const sub = path.map(encodeURIComponent).join("/");
  const qs = new URL(request.url).search;
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  const ua = request.headers.get("user-agent");
  if (ua) headers["User-Agent"] = ua;
  const ip = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
  if (ip) headers["X-Forwarded-For"] = ip;
  let body: BodyInit | undefined;
  if (method !== "GET" && method !== "DELETE") {
    const tipe = request.headers.get("content-type") ?? "";
    if (tipe.includes("multipart/form-data")) {
      headers["Content-Type"] = tipe;
      body = await request.arrayBuffer();
    } else {
      headers["Content-Type"] = "application/json";
      body = await request.text();
    }
  }
  let res: Response;
  try {
    res = await fetch(`${BACKEND}/api/${prefix}${sub ? `/${sub}` : ""}${qs}`, { method, headers, body, cache: "no-store" });
  } catch {
    return NextResponse.json({ message: "Server tidak dapat dijangkau" }, { status: 502 });
  }
  const tipe = res.headers.get("content-type") ?? "";
  if (res.ok && BINER.test(tipe) && res.body) {
    const h = new Headers({ "Content-Type": tipe, "Cache-Control": "no-store" });
    const cd = res.headers.get("content-disposition");
    if (cd) h.set("Content-Disposition", cd);
    return new NextResponse(res.body, { status: 200, headers: h });
  }
  const data = await res.json().catch(() => null);
  return NextResponse.json(data ?? { message: res.ok ? "OK" : "Permintaan gagal" }, { status: res.status });
}

export function buatProxy(prefix: string) {
  return {
    GET: (r: Request, c: CtxPath) => teruskan(prefix, r, c, "GET"),
    POST: (r: Request, c: CtxPath) => teruskan(prefix, r, c, "POST"),
    PUT: (r: Request, c: CtxPath) => teruskan(prefix, r, c, "PUT"),
    PATCH: (r: Request, c: CtxPath) => teruskan(prefix, r, c, "PATCH"),
    DELETE: (r: Request, c: CtxPath) => teruskan(prefix, r, c, "DELETE"),
  };
}
