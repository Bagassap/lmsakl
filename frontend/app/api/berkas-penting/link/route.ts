import { proxyBerkas } from "../_proxy";

export async function POST(request: Request) {
  return proxyBerkas("/link", { method: "POST", json: await request.json().catch(() => ({})) });
}
