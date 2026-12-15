import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { deleteLink, expiryFromDays, updateLink } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const ownerId = session?.user?.id;
  if (!ownerId) {
    return NextResponse.json({ error: "Inicia sesión con Google para cambiar el vencimiento." }, { status: 401 });
  }
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 });
  }
  const { expiresInDays, name } = body as Record<string, unknown>;
  const fields: { name?: string; expiresAt?: string | null } = {};
  if (name !== undefined) {
    if (typeof name !== "string") {
      return NextResponse.json({ error: "El nombre debe ser texto." }, { status: 400 });
    }
    fields.name = name.slice(0, 100);
  }
  if (expiresInDays !== undefined) {
    const expiresAt = expiryFromDays(expiresInDays);
    if (expiresAt === undefined) {
      return NextResponse.json({ error: "El vencimiento debe ser entre 1 y 3650 días." }, { status: 400 });
    }
    fields.expiresAt = expiresAt;
  }
  if (Object.keys(fields).length === 0) {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 });
  }
  const link = await updateLink(id, ownerId, fields);
  if (!link) return NextResponse.json({ error: "No encontramos ese QR en tu biblioteca." }, { status: 404 });
  const { ownerId: _ownerId, ...publicLink } = link;
  return NextResponse.json(publicLink);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const ownerId = session?.user?.id;
  if (!ownerId) {
    return NextResponse.json({ error: "Inicia sesión con Google para borrar un QR." }, { status: 401 });
  }
  const deleted = await deleteLink(id, ownerId);
  if (!deleted) return NextResponse.json({ error: "No encontramos ese QR en tu biblioteca." }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}
