/** Raise this by one whenever SCHEMA changes, so warm databases pick the change up (see setup.ts). */
export const SCHEMA_VERSION = 2;

/** The database tables, created when the database starts up. */
export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)`,
  `CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'buyer',
    headline TEXT DEFAULT '',
    location TEXT DEFAULT 'Kingston',
    color TEXT DEFAULT '#0F766E',
    wallet INT NOT NULL DEFAULT 0,
    suspended BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS listings (
    id SERIAL PRIMARY KEY,
    seller_id INT NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    packages JSONB NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS conversations (
    id SERIAL PRIMARY KEY,
    listing_id INT NOT NULL REFERENCES listings(id),
    buyer_id INT NOT NULL REFERENCES users(id),
    seller_id INT NOT NULL REFERENCES users(id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (listing_id, buyer_id)
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    conversation_id INT NOT NULL REFERENCES conversations(id),
    sender_id INT NOT NULL REFERENCES users(id),
    body TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'text',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    listing_id INT NOT NULL REFERENCES listings(id),
    buyer_id INT NOT NULL REFERENCES users(id),
    seller_id INT NOT NULL REFERENCES users(id),
    conversation_id INT REFERENCES conversations(id),
    package TEXT NOT NULL,
    price INT NOT NULL,
    buyer_fee INT NOT NULL,
    commission INT NOT NULL,
    days INT NOT NULL,
    requirements TEXT DEFAULT '',
    delivery_note TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'awaiting_payment',
    dispute_reason TEXT DEFAULT '',
    resolution TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    paid_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ
  )`,
  `CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    order_id INT UNIQUE NOT NULL REFERENCES orders(id),
    listing_id INT NOT NULL REFERENCES listings(id),
    buyer_id INT NOT NULL REFERENCES users(id),
    rating INT NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS ledger (
    id SERIAL PRIMARY KEY,
    order_id INT REFERENCES orders(id),
    user_id INT REFERENCES users(id),
    kind TEXT NOT NULL,
    amount INT NOT NULL,
    note TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  // Dec 2026: PayPal test checkout. Each PayPal order id can fund one order only.
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS paypal_order_id TEXT`,
  `CREATE UNIQUE INDEX IF NOT EXISTS orders_paypal_order_id_key ON orders (paypal_order_id)`,
  // Dec 30, 2026 (schema version 2): sign-in limits, admin audit log, demo upkeep, indexes.
  `CREATE TABLE IF NOT EXISTS sign_in_attempts (
    id BIGSERIAL PRIMARY KEY,
    ip_hash TEXT NOT NULL,
    kind TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS sign_in_attempts_recent ON sign_in_attempts (ip_hash, kind, created_at)`,
  `CREATE TABLE IF NOT EXISTS admin_log (
    id SERIAL PRIMARY KEY,
    admin_id INT REFERENCES users(id),
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id INT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS app_jobs (
    name TEXT PRIMARY KEY,
    ran_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ`,
  `ALTER TABLE listings ADD COLUMN IF NOT EXISTS status_changed_at TIMESTAMPTZ`,
  `CREATE INDEX IF NOT EXISTS orders_buyer ON orders (buyer_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS orders_seller ON orders (seller_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS messages_conversation ON messages (conversation_id, id)`,
  `CREATE INDEX IF NOT EXISTS ledger_order ON ledger (order_id)`,
];
