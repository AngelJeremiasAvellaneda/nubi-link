CREATE TABLE IF NOT EXISTS qr_links (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  target_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  scans BIGINT NOT NULL DEFAULT 0 CHECK (scans >= 0),
  last_scanned_at TIMESTAMPTZ
);

ALTER TABLE qr_links ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS qr_links_owner_created_idx
  ON qr_links (owner_id, created_at DESC);
