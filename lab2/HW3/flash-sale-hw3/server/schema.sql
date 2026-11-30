-- DEMO ONLY:
-- The reset section below deletes demo records.
-- Do not run it against a production database.

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  price_vnd INTEGER NOT NULL CHECK (price_vnd >= 0),
  total_stock INTEGER NOT NULL CHECK (total_stock >= 0),
  available INTEGER NOT NULL CHECK (available >= 0),
  sold INTEGER NOT NULL DEFAULT 0 CHECK (sold >= 0),
  sale_ends_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS reservations (
  id UUID PRIMARY KEY,
  request_id UUID NOT NULL UNIQUE,
  product_id INTEGER NOT NULL REFERENCES products(id),
  status TEXT NOT NULL
    CHECK (status IN (
      'reserved',
      'expired',
      'checked_out'
    )),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
    DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS idx_reservations_expiry
  ON reservations(product_id, status, expires_at);

-- Reset the LOCAL demonstration dataset.
TRUNCATE TABLE reservations, products;

-- Seed: 5 units, flash sale lasts 20 minutes
-- from the time this SQL file is executed.
INSERT INTO products (
  id,
  name,
  price_vnd,
  total_stock,
  available,
  sold,
  sale_ends_at
)
VALUES (
  1,
  'Tai nghe Bluetooth Flash Sale 11.11',
  199000,
  5,
  5,
  0,
  clock_timestamp() + INTERVAL '20 minutes'
);
