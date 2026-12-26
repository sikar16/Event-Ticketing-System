CREATE EXTENSION IF NOT EXISTS citext;

CREATE TYPE user_role     AS ENUM ('attendee', 'organizer', 'staff');
CREATE TYPE event_status  AS ENUM ('draft', 'published', 'cancelled');
CREATE TYPE order_status  AS ENUM ('pending', 'paid', 'failed', 'cancelled', 'expired', 'refund_required');
CREATE TYPE ticket_status AS ENUM ('valid', 'used', 'void');

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         CITEXT NOT NULL UNIQUE,
  phone         TEXT,
  password_hash TEXT NOT NULL,
  role          user_role NOT NULL,
  created_by    UUID REFERENCES users(id),      -- organizer who created a staff login
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  BYTEA NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE events (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id   UUID NOT NULL REFERENCES users(id),
  title          TEXT NOT NULL,
  description    TEXT NOT NULL DEFAULT '',
  venue          TEXT NOT NULL,
  starts_at      TIMESTAMPTZ NOT NULL,
  ends_at        TIMESTAMPTZ NOT NULL,
  price_cents    BIGINT NOT NULL CHECK (price_cents >= 0),
  currency       CHAR(3) NOT NULL DEFAULT 'ETB',
  capacity       INT NOT NULL CHECK (capacity > 0),
  sold_count     INT NOT NULL DEFAULT 0 CHECK (sold_count >= 0),
  reserved_count INT NOT NULL DEFAULT 0 CHECK (reserved_count >= 0),
  status         event_status NOT NULL DEFAULT 'draft',
  published_at   TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT events_no_oversell CHECK (sold_count + reserved_count <= capacity),
  CONSTRAINT events_time_order  CHECK (ends_at > starts_at)
);
CREATE INDEX events_organizer_idx ON events (organizer_id);
CREATE INDEX events_public_idx    ON events (starts_at) WHERE status = 'published';

CREATE TABLE event_staff (
  event_id   UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, user_id)
);

CREATE TABLE orders (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_order_id  VARCHAR(36) NOT NULL UNIQUE,
  user_id            UUID NOT NULL REFERENCES users(id),
  event_id           UUID NOT NULL REFERENCES events(id),
  quantity           INT NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  unit_price_cents   BIGINT NOT NULL,
  total_cents        BIGINT NOT NULL,
  currency           CHAR(3) NOT NULL,
  status             order_status NOT NULL DEFAULT 'pending',
  payment_provider   TEXT NOT NULL,
  provider_reference TEXT,
  payment_url        TEXT,
  idempotency_key    TEXT NOT NULL,
  expires_at         TIMESTAMPTZ NOT NULL,
  paid_at            TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);
CREATE INDEX orders_user_idx    ON orders (user_id, created_at DESC);
CREATE INDEX orders_event_idx   ON orders (event_id, status);
CREATE INDEX orders_expiry_idx  ON orders (expires_at) WHERE status = 'pending';

CREATE TABLE payment_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    UUID REFERENCES orders(id),
  provider    TEXT NOT NULL,
  status      TEXT NOT NULL,
  reference   TEXT,
  payload     JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE tickets (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code          TEXT NOT NULL UNIQUE,
  order_id      UUID NOT NULL REFERENCES orders(id),
  event_id      UUID NOT NULL REFERENCES events(id),
  owner_id      UUID NOT NULL REFERENCES users(id),
  status        ticket_status NOT NULL DEFAULT 'valid',
  checked_in_at TIMESTAMPTZ,
  checked_in_by UUID REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX tickets_owner_idx ON tickets (owner_id);
CREATE INDEX tickets_event_idx ON tickets (event_id, status);

CREATE TABLE checkin_attempts (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id   UUID REFERENCES events(id),
  ticket_id  UUID REFERENCES tickets(id),
  staff_id   UUID NOT NULL REFERENCES users(id),
  code       TEXT NOT NULL,
  result     TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX checkin_attempts_event_idx ON checkin_attempts (event_id, created_at DESC);
