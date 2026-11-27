CREATE TABLE IF NOT EXISTS catalogue_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  managed INTEGER NOT NULL DEFAULT 0 CHECK (managed IN (0, 1))
);
INSERT OR IGNORE INTO catalogue_state (id, managed) VALUES (1, 0);
