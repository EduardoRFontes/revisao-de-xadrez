DROP TABLE entries;
--> statement-breakpoint
DROP TABLE entry_details;
--> statement-breakpoint
CREATE TABLE profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform TEXT NOT NULL,
  username TEXT NOT NULL,
  username_lower TEXT NOT NULL,
  display_name TEXT NOT NULL,
  title TEXT,
  avatar_url TEXT,
  url TEXT NOT NULL,
  ratings_json TEXT NOT NULL DEFAULT '[]',
  record_json TEXT,
  fetched_at INTEGER NOT NULL,
  UNIQUE(platform, username_lower)
);
--> statement-breakpoint
CREATE TABLE games (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform TEXT NOT NULL,
  external_id TEXT NOT NULL,
  url TEXT,
  white TEXT NOT NULL,
  black TEXT NOT NULL,
  white_rating INTEGER,
  black_rating INTEGER,
  result TEXT NOT NULL DEFAULT '*',
  time_class TEXT,
  time_control TEXT,
  opening TEXT,
  eco TEXT,
  played_at INTEGER,
  moves_json TEXT NOT NULL DEFAULT '[]',
  clocks_json TEXT,
  pgn TEXT,
  termination TEXT,
  user_color TEXT,
  analysis_json TEXT,
  note TEXT NOT NULL DEFAULT '',
  opened_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(platform, external_id)
);
--> statement-breakpoint
CREATE TABLE eval_cache (
  fen_key TEXT PRIMARY KEY,
  cp INTEGER,
  mate INTEGER,
  best TEXT,
  pv_json TEXT NOT NULL DEFAULT '[]',
  depth INTEGER,
  source TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
