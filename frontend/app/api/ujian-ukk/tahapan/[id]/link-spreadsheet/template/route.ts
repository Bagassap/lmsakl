import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND = process.env.BACKEND_URL || "http://localhost:3001";

async function getToken() {
  const s = await cookies();
  return s.get("token")?.value;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const token = await getToken();
  if (!token) return NextResponse.json({ message: "Tidak terautentikasi" }, { status: 401 });
  const { id } = await params;

  let backendRes: Response;
  try {
    backendRes = await fetch(`${BACKEND}/api/ujian-ukk/tahapan/${encodeURIComponent(id)}/link-spreadsheet/template`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ message: "Server tidak dapat dijangkau" }, { status: 502 });
  }

  if (!backendRes.ok || !backendRes.body) {
    const data = await backendRes.json().catch(() => null);
    return NextResponse.json(data ?? { message: "Gagal membuat template" }, { status: backendRes.status || 500 });
  }

  const headers = new Headers();
  headers.set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  headers.set("Content-Disposition", backendRes.headers.get("content-disposition") ?? "attachment; filename=\"Link_Spreadsheet.xlsx\"");
  return new NextResponse(backendRes.body, { status: 200, headers });
}
