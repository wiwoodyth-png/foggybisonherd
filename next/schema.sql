-- New app only. No reads, imports or links to the original database.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
  color TEXT NOT NULL CHECK (length(color) = 7 AND substr(color, 1, 1) = '#'),
  code_hash TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);

-- A private circle is created with the account. It has the same id as the
-- user, is never returned in the group list and cannot accept invites.
CREATE TABLE IF NOT EXISTS circles (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  kind TEXT NOT NULL CHECK (kind IN ('private','family','friends')),
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created INTEGER NOT NULL,
  invite_hash TEXT UNIQUE,
  invite_expiry INTEGER,
  CHECK ((invite_hash IS NULL) = (invite_expiry IS NULL)),
  CHECK (kind <> 'private' OR (id = owner_id AND invite_hash IS NULL))
);
CREATE INDEX IF NOT EXISTS circles_owner ON circles(owner_id);

CREATE TABLE IF NOT EXISTS members (
  circle_id TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined INTEGER NOT NULL,
  PRIMARY KEY(circle_id,user_id)
);
CREATE INDEX IF NOT EXISTS members_user ON members(user_id,circle_id);

-- A pick depends on current membership. Leaving or removing a member
-- deletes only that person's picks in that circle, across all festivals.
CREATE TABLE IF NOT EXISTS picks (
  circle_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  festival TEXT NOT NULL,
  act TEXT NOT NULL,
  PRIMARY KEY(circle_id,user_id,festival,act),
  FOREIGN KEY(circle_id,user_id) REFERENCES members(circle_id,user_id) ON DELETE CASCADE
);

-- Custom lineups. Sharing makes the lineup available, never an owner's picks.
CREATE TABLE IF NOT EXISTS programs (
 id TEXT PRIMARY KEY NOT NULL,
 owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 version INTEGER NOT NULL,
 title TEXT NOT NULL,
 first_date TEXT NOT NULL,
 body TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS programs_owner ON programs(owner);
CREATE TABLE IF NOT EXISTS program_links (
 program TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
 circle TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
 PRIMARY KEY(program,circle)
);
CREATE INDEX IF NOT EXISTS program_groups ON program_links(circle,program);
