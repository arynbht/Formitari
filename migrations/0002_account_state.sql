-- Whole-state store keyed by the signed-in user's id. Adds one table; no existing table is touched.
CREATE TABLE IF NOT EXISTS account_state (user_id TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE, data TEXT NOT NULL, updated_at INTEGER NOT NULL);
