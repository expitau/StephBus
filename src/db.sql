CREATE TABLE IF NOT EXISTS vehicles (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  ts          TEXT    NOT NULL,
  vehicle_key TEXT    NOT NULL,
  completion  REAL    NOT NULL 
);

CREATE INDEX IF NOT EXISTS idx_vehicles_ts      ON vehicles (ts);
CREATE INDEX IF NOT EXISTS idx_vehicles_key_ts  ON vehicles (vehicle_key, ts);
