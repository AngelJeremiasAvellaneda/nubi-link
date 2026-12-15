import { randomBytes } from "node:crypto";
import { neon } from "@neondatabase/serverless";

export type QrLink = {
  id: string;
  ownerId: string;
  name: string;
  targetUrl: string;
  createdAt: string;
  expiresAt: string | null;
  scans: number;
  lastScannedAt: string | null;
};

function getDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Missing DATABASE_URL. Configure a Neon Postgres connection string.");
  }
  return neon(connectionString);
}

function toIsoString(value: unknown): string {
  if (!(value instanceof Date) && typeof value !== "string") {
    throw new Error("Database returned an invalid timestamp value.");
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("Database returned an invalid timestamp.");
  return date.toISOString();
}

function readString(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (typeof value !== "string") throw new Error(`Database returned an invalid ${key} value.`);
  return value;
}

function mapLink(row: Record<string, unknown>): QrLink {
  const scans = Number(row.scans);
  if (!Number.isSafeInteger(scans) || scans < 0) {
    throw new Error("Database returned an invalid scan count.");
  }
  const expiresAt = row.expiresAt;
  const lastScannedAt = row.lastScannedAt;
  return {
    id: readString(row, "id"),
    ownerId: readString(row, "ownerId"),
    name: typeof row.name === "string" ? row.name : "",
    targetUrl: readString(row, "targetUrl"),
    createdAt: toIsoString(row.createdAt),
    expiresAt: expiresAt === null ? null : toIsoString(expiresAt),
    scans,
    lastScannedAt: lastScannedAt === null ? null : toIsoString(lastScannedAt),
  };
}

export async function listLinks(ownerId: string): Promise<QrLink[]> {
  const sql = getDatabase();
  // Idempotent migration: add name column if it doesn't exist
  await sql`ALTER TABLE qr_links ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT ''`;
  const rows = await sql`
    SELECT id, owner_id AS "ownerId", name, target_url AS "targetUrl",
           created_at AS "createdAt", expires_at AS "expiresAt",
           scans, last_scanned_at AS "lastScannedAt"
    FROM qr_links
    WHERE owner_id = ${ownerId}
    ORDER BY created_at DESC
  `;
  return rows.map(mapLink);
}

export async function findLink(id: string): Promise<QrLink | undefined> {
  const sql = getDatabase();
  const rows = await sql`
    SELECT id, owner_id AS "ownerId", name, target_url AS "targetUrl",
           created_at AS "createdAt", expires_at AS "expiresAt",
           scans, last_scanned_at AS "lastScannedAt"
    FROM qr_links
    WHERE id = ${id}
    LIMIT 1
  `;
  return rows[0] ? mapLink(rows[0]) : undefined;
}

export async function createLink(
  ownerId: string,
  name: string,
  targetUrl: string,
  expiresAt: string | null,
): Promise<QrLink> {
  const sql = getDatabase();
  // Idempotent migration: add name column if it doesn't exist
  await sql`ALTER TABLE qr_links ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT ''`;
  const id = randomBytes(16).toString("hex");
  const rows = await sql`
    INSERT INTO qr_links (id, owner_id, name, target_url, expires_at)
    VALUES (${id}, ${ownerId}, ${name}, ${targetUrl}, ${expiresAt})
    RETURNING id, owner_id AS "ownerId", name, target_url AS "targetUrl",
              created_at AS "createdAt", expires_at AS "expiresAt",
              scans, last_scanned_at AS "lastScannedAt"
  `;
  if (!rows[0]) throw new Error("Database did not return the created QR link.");
  return mapLink(rows[0]);
}

export async function updateLink(
  id: string,
  ownerId: string,
  fields: { name?: string; expiresAt?: string | null },
): Promise<QrLink | undefined> {
  const sql = getDatabase();
  if (fields.name !== undefined && fields.expiresAt !== undefined) {
    const rows = await sql`
      UPDATE qr_links
      SET name = ${fields.name}, expires_at = ${fields.expiresAt}
      WHERE id = ${id} AND owner_id = ${ownerId}
      RETURNING id, owner_id AS "ownerId", name, target_url AS "targetUrl",
                created_at AS "createdAt", expires_at AS "expiresAt",
                scans, last_scanned_at AS "lastScannedAt"
    `;
    return rows[0] ? mapLink(rows[0]) : undefined;
  }
  if (fields.name !== undefined) {
    const rows = await sql`
      UPDATE qr_links
      SET name = ${fields.name}
      WHERE id = ${id} AND owner_id = ${ownerId}
      RETURNING id, owner_id AS "ownerId", name, target_url AS "targetUrl",
                created_at AS "createdAt", expires_at AS "expiresAt",
                scans, last_scanned_at AS "lastScannedAt"
    `;
    return rows[0] ? mapLink(rows[0]) : undefined;
  }
  // expiresAt only
  const rows = await sql`
    UPDATE qr_links
    SET expires_at = ${fields.expiresAt ?? null}
    WHERE id = ${id} AND owner_id = ${ownerId}
    RETURNING id, owner_id AS "ownerId", name, target_url AS "targetUrl",
              created_at AS "createdAt", expires_at AS "expiresAt",
              scans, last_scanned_at AS "lastScannedAt"
  `;
  return rows[0] ? mapLink(rows[0]) : undefined;
}

export async function updateExpiry(
  id: string,
  ownerId: string,
  expiresAt: string | null,
): Promise<QrLink | undefined> {
  return updateLink(id, ownerId, { expiresAt });
}

export async function deleteLink(id: string, ownerId: string): Promise<boolean> {
  const sql = getDatabase();
  const rows = await sql`
    DELETE FROM qr_links
    WHERE id = ${id} AND owner_id = ${ownerId}
    RETURNING id
  `;
  return rows.length > 0;
}

export async function recordScan(id: string): Promise<QrLink | undefined> {
  const sql = getDatabase();
  const rows = await sql`
    UPDATE qr_links
    SET scans = scans + 1, last_scanned_at = NOW()
    WHERE id = ${id}
    RETURNING id, owner_id AS "ownerId", name, target_url AS "targetUrl",
              created_at AS "createdAt", expires_at AS "expiresAt",
              scans, last_scanned_at AS "lastScannedAt"
  `;
  return rows[0] ? mapLink(rows[0]) : undefined;
}

export function expiryFromDays(days: unknown): string | null | undefined {
  if (days === null) return null;
  if (typeof days !== "number" || !Number.isInteger(days) || days < 1 || days > 3650) {
    return undefined;
  }
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}
