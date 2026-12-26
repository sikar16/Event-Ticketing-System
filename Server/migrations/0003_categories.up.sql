-- One shared list, so visitors can filter events from every organizer.
CREATE TABLE categories (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       CITEXT NOT NULL UNIQUE,
  icon       TEXT NOT NULL CHECK (icon ~ '^[a-z-]{1,30}$'),  -- a name the client knows how to draw
  created_by UUID REFERENCES users(id),                      -- NULL: built in, nobody can change it
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO categories (name, icon) VALUES
  ('Music', 'music'), ('Business', 'briefcase'), ('Technology', 'laptop'), ('Arts & culture', 'palette'),
  ('Food & drink', 'coffee'), ('Sports', 'trophy'), ('Community', 'users');

-- The foreign key is what stops a category from being deleted while an event uses it.
ALTER TABLE events ADD COLUMN category_id UUID REFERENCES categories(id);
CREATE INDEX events_category_idx ON events (category_id);
