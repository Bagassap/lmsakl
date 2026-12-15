import { proxyBerkas } from "../../_proxy";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyBerkas(`/folder/${encodeURIComponent(id)}`, { method: "PATCH", json: await request.json().catch(() => ({})) });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyBerkas(`/folder/${encodeURIComponent(id)}`, { method: "DELETE" });
}
