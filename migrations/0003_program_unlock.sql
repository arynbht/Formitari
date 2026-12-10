-- Programs unlocked with a code, one row per account and program, kept for good. Adds one table; no existing table is touched.
CREATE TABLE IF NOT EXISTS program_unlock (user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE, program TEXT NOT NULL, unlocked_at INTEGER NOT NULL, PRIMARY KEY (user_id, program));
