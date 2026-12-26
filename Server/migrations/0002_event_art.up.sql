-- The tilet (woven border) chosen for an event, as "pattern-colours". Empty means the client
-- picks one from the event id. The names belong to the client; the database only keeps the shape.
ALTER TABLE events ADD COLUMN art TEXT NOT NULL DEFAULT ''
  CONSTRAINT events_art_format CHECK (art ~ '^([a-z]{1,20}-[a-z]{1,20})?$');
