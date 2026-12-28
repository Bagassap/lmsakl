import { buatProxy } from "@/lib/proxyBackend";

const proxy = buatProxy("rekap-kehadiran-pkl");

export const GET = proxy.GET;
export const POST = proxy.POST;
export const PUT = proxy.PUT;
export const PATCH = proxy.PATCH;
export const DELETE = proxy.DELETE;
