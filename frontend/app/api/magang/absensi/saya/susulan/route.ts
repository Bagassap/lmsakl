import { buatProxy, type CtxPath } from "@/lib/proxyBackend";

const proxy = buatProxy("magang/absensi/saya/susulan");
const tanpaPath: CtxPath = { params: Promise.resolve({}) };

export const GET = (r: Request) => proxy.GET(r, tanpaPath);
export const POST = (r: Request) => proxy.POST(r, tanpaPath);
