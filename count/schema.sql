CREATE TABLE IF NOT EXISTS counts (
  day TEXT NOT NULL,
  version TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (day, version)
);
