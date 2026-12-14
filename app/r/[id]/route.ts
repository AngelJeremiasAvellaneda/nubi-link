import { NextResponse } from "next/server";
import { findLink, recordScan } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^(?:[a-f0-9]{16}|[a-f0-9]{32})$/.test(id)) {
    return NextResponse.json({ error: "Este enlace QR no existe." }, { status: 404 });
  }
  const link = await findLink(id);
  if (!link) return NextResponse.json({ error: "Este enlace QR no existe." }, { status: 404 });
  if (link.expiresAt && Date.now() >= Date.parse(link.expiresAt)) {
    return new NextResponse(
      "<!doctype html><html lang=\"es\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\"><title>QR vencido — Nubi.link</title><body style=\"margin:0;min-height:100vh;display:grid;place-items:center;background:#fbf4e9;color:#444057;font:16px system-ui;text-align:center\"><main><div style=\"font-size:48px\">⌛</div><h1>Este QR ya venció</h1><p style=\"color:#625d73\">Pídele a quien lo compartió un enlace actualizado.</p></main></body></html>",
      { status: 410, headers: { "content-type": "text/html; charset=utf-8" } },
    );
  }
  await recordScan(id);
  return NextResponse.redirect(link.targetUrl, 307);
}
