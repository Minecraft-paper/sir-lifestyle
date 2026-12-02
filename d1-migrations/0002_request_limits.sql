CREATE TABLE IF NOT EXISTS request_limits (
  key TEXT PRIMARY KEY,
  window INTEGER NOT NULL,
  hits INTEGER NOT NULL CHECK(hits > 0)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS request_limits_window ON request_limits(window);
