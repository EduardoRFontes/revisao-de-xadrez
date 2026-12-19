import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const profiles = sqliteTable(
  "profiles",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    platform: text("platform", { enum: ["lichess", "chesscom"] }).notNull(),
    username: text("username").notNull(),
    usernameLower: text("username_lower").notNull(),
    displayName: text("display_name").notNull(),
    title: text("title"),
    avatarUrl: text("avatar_url"),
    url: text("url").notNull(),
    ratingsJson: text("ratings_json").notNull().default("[]"),
    recordJson: text("record_json"),
    fetchedAt: integer("fetched_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [uniqueIndex("profiles_platform_user").on(t.platform, t.usernameLower)],
);

export const games = sqliteTable(
  "games",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    platform: text("platform", { enum: ["lichess", "chesscom", "pgn"] }).notNull(),
    externalId: text("external_id").notNull(),
    url: text("url"),
    white: text("white").notNull(),
    black: text("black").notNull(),
    whiteRating: integer("white_rating"),
    blackRating: integer("black_rating"),
    result: text("result").notNull().default("*"),
    timeClass: text("time_class"),
    timeControl: text("time_control"),
    opening: text("opening"),
    eco: text("eco"),
    playedAt: integer("played_at"),
    movesJson: text("moves_json").notNull().default("[]"),
    clocksJson: text("clocks_json"),
    pgn: text("pgn"),
    termination: text("termination"),
    userColor: text("user_color", { enum: ["white", "black"] }),
    analysisJson: text("analysis_json"),
    note: text("note").notNull().default(""),
    openedAt: integer("opened_at"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [uniqueIndex("games_platform_external").on(t.platform, t.externalId)],
);

export const evalCache = sqliteTable("eval_cache", {
  fenKey: text("fen_key").primaryKey(),
  cp: integer("cp"),
  mate: integer("mate"),
  best: text("best"),
  pvJson: text("pv_json").notNull().default("[]"),
  depth: integer("depth"),
  source: text("source").notNull(),
  createdAt: integer("created_at").notNull(),
});
