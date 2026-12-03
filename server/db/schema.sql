PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  is_tester INTEGER NOT NULL DEFAULT 1,
  password_reset_required INTEGER NOT NULL DEFAULT 0,
  withdrawal_pin_hash TEXT,
  withdrawal_pin_salt TEXT,
  pin_failed_attempts INTEGER NOT NULL DEFAULT 0,
  pin_locked_until INTEGER,
  pin_reset_required INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_login_at INTEGER
);

CREATE TABLE IF NOT EXISTS accounts (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  available_cents INTEGER NOT NULL DEFAULT 0 CHECK (available_cents >= 0),
  reserved_cents INTEGER NOT NULL DEFAULT 0 CHECK (reserved_cents >= 0),
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  available_after_cents INTEGER NOT NULL,
  reserved_after_cents INTEGER NOT NULL,
  ref_type TEXT,
  ref_id TEXT,
  reason TEXT,
  actor_id TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ledger_user ON ledger_entries(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  ip TEXT,
  user_agent TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS invite_codes (
  code TEXT PRIMARY KEY,
  note TEXT,
  created_by TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER,
  used_by TEXT,
  used_at INTEGER
);

CREATE TABLE IF NOT EXISTS security_checks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  verified_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_by TEXT,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS providers (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('crypto_coingecko', 'replay', 'http_feed')),
  enabled INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'unconfigured',
  last_checked_at INTEGER,
  last_error TEXT,
  requires_key INTEGER NOT NULL DEFAULT 0,
  api_key_env TEXT,
  config_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS assets (
  symbol TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  asset_class TEXT NOT NULL,
  provider TEXT NOT NULL REFERENCES providers(key),
  provider_symbol TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  availability TEXT NOT NULL DEFAULT 'available' CHECK (availability IN ('available', 'unavailable', 'restricted')),
  note TEXT,
  sort_order INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS quotes (
  id TEXT PRIMARY KEY,
  symbol TEXT NOT NULL,
  price_usd TEXT NOT NULL,
  source TEXT NOT NULL,
  is_simulated INTEGER NOT NULL DEFAULT 0,
  change_24h_pct REAL,
  fetched_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quotes_symbol ON quotes(symbol, fetched_at DESC);

CREATE TABLE IF NOT EXISTS deposit_addresses (
  id TEXT PRIMARY KEY,
  asset TEXT NOT NULL,
  network TEXT NOT NULL,
  address TEXT NOT NULL UNIQUE,
  label TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  assigned_deposit_id TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS deposits (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset TEXT NOT NULL,
  network TEXT NOT NULL,
  address TEXT NOT NULL,
  amount_crypto TEXT,
  amount_atomic TEXT,
  decimals INTEGER,
  amount_usd_cents INTEGER,
  quote_id TEXT,
  quote_price TEXT,
  quote_source TEXT,
  quote_fetched_at INTEGER,
  quote_simulated INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'awaiting_payment'
    CHECK (status IN ('awaiting_payment', 'pending', 'review', 'approved', 'rejected', 'expired')),
  tx_hash TEXT,
  tx_network TEXT,
  detected_at INTEGER,
  verified_at INTEGER,
  reviewed_by TEXT,
  reviewed_at INTEGER,
  review_reason TEXT,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE
);
CREATE INDEX IF NOT EXISTS idx_deposits_user ON deposits(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_deposits_status ON deposits(status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_deposits_tx ON deposits(tx_network, tx_hash) WHERE tx_hash IS NOT NULL;

CREATE TABLE IF NOT EXISTS chain_events (
  id TEXT PRIMARY KEY,
  network TEXT NOT NULL,
  asset TEXT NOT NULL,
  tx_hash TEXT NOT NULL,
  to_address TEXT NOT NULL,
  from_address TEXT,
  amount_atomic TEXT NOT NULL,
  decimals INTEGER NOT NULL,
  block_number INTEGER,
  observed_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'observed' CHECK (status IN ('observed', 'matched', 'exception')),
  deposit_id TEXT,
  note TEXT,
  UNIQUE (network, tx_hash)
);
CREATE INDEX IF NOT EXISTS idx_chain_events_status ON chain_events(status);

CREATE TABLE IF NOT EXISTS deposit_exceptions (
  id TEXT PRIMARY KEY,
  chain_event_id TEXT REFERENCES chain_events(id),
  reason TEXT NOT NULL,
  detail TEXT,
  created_at INTEGER NOT NULL,
  resolved_at INTEGER,
  resolved_by TEXT,
  resolution TEXT
);

CREATE TABLE IF NOT EXISTS withdrawals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset TEXT NOT NULL,
  network TEXT NOT NULL,
  destination TEXT NOT NULL,
  amount_usd_cents INTEGER NOT NULL,
  fee_cents INTEGER NOT NULL,
  net_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'payout_confirmed', 'declined', 'failed')),
  pin_verified_at INTEGER,
  requested_at INTEGER NOT NULL,
  reviewed_by TEXT,
  reviewed_at INTEGER,
  decline_reason TEXT,
  payout_tx_hash TEXT,
  payout_confirmed_at INTEGER,
  payout_confirmed_by TEXT,
  idempotency_key TEXT NOT NULL UNIQUE
);
CREATE INDEX IF NOT EXISTS idx_withdrawals_user ON withdrawals(user_id, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_withdrawals_status ON withdrawals(status);

CREATE TABLE IF NOT EXISTS pin_attempts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  success INTEGER NOT NULL,
  ip TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pin_attempts_user ON pin_attempts(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS plans (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  theme TEXT NOT NULL,
  summary TEXT NOT NULL,
  min_cents INTEGER NOT NULL,
  term_days INTEGER NOT NULL,
  risk_level TEXT NOT NULL,
  exit_rule TEXT NOT NULL,
  image_path TEXT,
  image_credit TEXT,
  image_license TEXT,
  illustrative INTEGER NOT NULL DEFAULT 1,
  daily_volatility_bps INTEGER NOT NULL DEFAULT 120,
  enabled INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS plan_positions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id INTEGER NOT NULL REFERENCES plans(id),
  principal_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'matured')),
  opened_at INTEGER NOT NULL,
  matures_at INTEGER NOT NULL,
  released_at INTEGER,
  credited_gains_cents INTEGER NOT NULL DEFAULT 0,
  scenario_seed TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE
);
CREATE INDEX IF NOT EXISTS idx_positions_user ON plan_positions(user_id, opened_at DESC);

CREATE TABLE IF NOT EXISTS plan_performance (
  id TEXT PRIMARY KEY,
  position_id TEXT NOT NULL REFERENCES plan_positions(id) ON DELETE CASCADE,
  day_index INTEGER NOT NULL,
  pnl_cents INTEGER NOT NULL,
  credited_cents INTEGER NOT NULL,
  posted_at INTEGER NOT NULL,
  note TEXT,
  UNIQUE (position_id, day_index)
);

CREATE TABLE IF NOT EXISTS trades (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symbol TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('up', 'down')),
  stake_cents INTEGER NOT NULL,
  payout_bps INTEGER NOT NULL,
  entry_price TEXT NOT NULL,
  entry_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  exit_price TEXT,
  exit_at INTEGER,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'paused', 'won', 'lost', 'void')),
  settlement_note TEXT,
  settled_at INTEGER,
  feed TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE
);
CREATE INDEX IF NOT EXISTS idx_trades_user ON trades(user_id, entry_at DESC);
CREATE INDEX IF NOT EXISTS idx_trades_open ON trades(status, expires_at);

CREATE TABLE IF NOT EXISTS vouchers (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  amount_cents INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'credit' CHECK (kind IN ('credit')),
  max_redemptions INTEGER NOT NULL DEFAULT 1,
  redeemed_count INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'void')),
  created_by TEXT,
  created_at INTEGER NOT NULL,
  note TEXT
);

CREATE TABLE IF NOT EXISTS voucher_redemptions (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_cents INTEGER NOT NULL,
  redeemed_at INTEGER NOT NULL,
  ledger_id TEXT,
  UNIQUE (voucher_id, user_id)
);

CREATE TABLE IF NOT EXISTS support_threads (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'waiting', 'closed')),
  unread_admin INTEGER NOT NULL DEFAULT 0,
  unread_user INTEGER NOT NULL DEFAULT 0,
  last_message_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_threads_user ON support_threads(user_id, last_message_at DESC);

CREATE TABLE IF NOT EXISTS support_messages (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES support_threads(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('user', 'admin')),
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_messages_thread ON support_messages(thread_id, created_at);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link TEXT,
  read_at INTEGER,
  created_at INTEGER NOT NULL,
  dedupe_key TEXT NOT NULL,
  UNIQUE (user_id, dedupe_key)
);

CREATE TABLE IF NOT EXISTS email_outbox (
  id TEXT PRIMARY KEY,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  kind TEXT NOT NULL,
  ref_type TEXT,
  ref_id TEXT,
  status TEXT NOT NULL DEFAULT 'captured' CHECK (status IN ('captured', 'failed')),
  created_at INTEGER NOT NULL,
  dedupe_key TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS activity_log (
  id TEXT PRIMARY KEY,
  actor_id TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  reason TEXT,
  before_json TEXT,
  after_json TEXT,
  ip TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_log(created_at DESC);
