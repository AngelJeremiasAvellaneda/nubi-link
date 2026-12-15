import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createLink, expiryFromDays, listLinks } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  const ownerId = session?.user?.id;
  if (!ownerId) {
    return NextResponse.json({ error: "Inicia sesión con Google para ver tus códigos." }, { status: 401 });
  }
  const links = await listLinks(ownerId);
  return NextResponse.json(
    links.map(({ ownerId: _ownerId, ...link }) => link),
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const ownerId = session?.user?.id;
  if (!ownerId) {
    return NextResponse.json({ error: "Inicia sesión con Google para crear y guardar códigos." }, { status: 401 });
  }
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 });
  }
  const { targetUrl, expiresInDays, name } = body as Record<string, unknown>;
  if (typeof targetUrl !== "string" || targetUrl.length > 2048) {
    return NextResponse.json({ error: "Ingresa un enlace de hasta 2048 caracteres." }, { status: 400 });
  }
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(targetUrl);
  } catch {
    return NextResponse.json({ error: "Ingresa un enlace válido que comience con https:// o http://." }, { status: 400 });
  }
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    return NextResponse.json({ error: "Solo se admiten enlaces HTTP o HTTPS." }, { status: 400 });
  }
  const expiresAt = expiryFromDays(expiresInDays);
  if (expiresAt === undefined) {
    return NextResponse.json({ error: "El vencimiento debe ser entre 1 y 3650 días." }, { status: 400 });
  }
  const linkName = typeof name === "string" ? name.slice(0, 100) : "";
  const link = await createLink(ownerId, linkName, parsedUrl.toString(), expiresAt);
  const { ownerId: _ownerId, ...publicLink } = link;
  return NextResponse.json(publicLink, { status: 201 });
}
