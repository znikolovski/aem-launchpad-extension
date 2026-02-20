-- Presence table - required for Active Pages widget
-- Run this in Supabase SQL Editor (Dashboard > SQL Editor)
-- https://app.supabase.com
--
-- Shared with UE Presence extension. If both extensions use the same Supabase instance,
-- run this migration once.
--
-- After running:
-- 1. Add SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY to .env and App Builder secrets

-- Presence table (compatible with existing schema)
CREATE TABLE IF NOT EXISTS presence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id VARCHAR(512) NOT NULL,
  user_id VARCHAR(256) NOT NULL,
  editable_id VARCHAR(256),
  color VARCHAR(7) NOT NULL,
  last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(page_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_presence_page ON presence(page_id);
CREATE INDEX IF NOT EXISTS idx_presence_last_seen ON presence(last_seen);
