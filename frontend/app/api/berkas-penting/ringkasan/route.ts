import { proxyBerkas } from "../_proxy";

export async function GET() {
  return proxyBerkas("/ringkasan");
}
