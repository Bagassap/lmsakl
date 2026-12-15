import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND = process.env.BACKEND_URL || "http://localhost:3001";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ message: "Tidak terautentikasi" }, { status: 401 });
  const { id } = await params;
  let backendRes: Response;
  try {
    backendRes = await fetch(`${BACKEND}/api/berkas-penting/${encodeURIComponent(id)}/lihat`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ message: "Server tidak dapat dijangkau" }, { status: 502 });
  }
  if (!backendRes.ok || !backendRes.body) {
    const data = await backendRes.json().catch(() => null);
    return NextResponse.json(data ?? { message: "Gagal membuka berkas" }, { status: backendRes.status || 500 });
  }
  const headers = new Headers();
  headers.set("Content-Type", backendRes.headers.get("content-type") ?? "application/octet-stream");
  headers.set("Content-Disposition", backendRes.headers.get("content-disposition") ?? "inline");
  headers.set("Cache-Control", "private, max-age=300");
  const csp = backendRes.headers.get("content-security-policy");
  if (csp) headers.set("Content-Security-Policy", csp);
  headers.set("X-Content-Type-Options", "nosniff");
  const len = backendRes.headers.get("content-length");
  if (len) headers.set("Content-Length", len);
  return new NextResponse(backendRes.body, { status: 200, headers });
}
