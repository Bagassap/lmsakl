import { proxyBerkas, proxyUnggah } from "./_proxy";

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const qs = new URLSearchParams();
  for (const k of ["folderId", "q"]) {
    const v = sp.get(k);
    if (v) qs.set(k, v);
  }
  return proxyBerkas(`?${qs}`);
}

export async function POST(request: Request) {
  return proxyUnggah(request);
}
