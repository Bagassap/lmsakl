import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND = process.env.BACKEND_URL || "http://localhost:3001";

type Ctx = { params: Promise<{ path?: string[] }> };

/** Nilai PKL siswa yang login + unduhan Lembar Penilaian / Sertifikat miliknya (PDF diteruskan apa adanya). */
export async function GET(_request: Request, ctx: Ctx) {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ message: "Tidak terautentikasi" }, { status: 401 });
  const { path = [] } = await ctx.params;
  const sub = path.map(encodeURIComponent).join("/");
  let res: Response;
  try {
    res = await fetch(`${BACKEND}/api/magang/penilaian-saya${sub ? `/${sub}` : ""}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  } catch {
    return NextResponse.json({ message: "Server tidak dapat dijangkau" }, { status: 502 });
  }
  const tipe = res.headers.get("content-type") ?? "";
  if (res.ok && tipe.includes("application/pdf") && res.body) {
    return new NextResponse(res.body, {
      status: 200,
      headers: {
        "Content-Type": tipe,
        "Content-Disposition": res.headers.get("content-disposition") ?? 'attachment; filename="PKL.pdf"',
        "Cache-Control": "no-store",
      },
    });
  }
  const data = await res.json().catch(() => null);
  return NextResponse.json(data ?? { message: res.ok ? "OK" : "Permintaan gagal" }, { status: res.status });
}
