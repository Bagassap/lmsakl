import { proxyBerkas } from "../_proxy";

export async function POST(request: Request) {
  return proxyBerkas("/folder", { method: "POST", json: await request.json().catch(() => ({})) });
}
