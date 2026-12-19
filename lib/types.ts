// Tipos compartilhados entre cliente e servidor (antes inferidos dos
// schemas zod das actions do Space; agora explícitos).

export type Platform = "lichess" | "chesscom";

export interface Rating {
  format: string;
  rating: number;
  games: number | null;
}

export interface Profile {
  id: number;
  platform: Platform;
  username: string;
  displayName: string;
  title: string | null;
  avatarUrl: string | null;
  url: string;
  ratings: Rating[];
  record: { win: number; draw: number; loss: number } | null;
  fetchedAt: string;
}

export interface Evaluation {
  cp: number | null; // centipawns, perspectiva das brancas
  mate: number | null; // mate em N, sinal = quem dá mate (+ brancas)
  best: string | null; // UCI, ex.: "e2e4"
  pv: string[];
  depth: number | null;
  source: string; // "lichess-cloud" | "stockfish" | "terminal"
}

export interface GameSummary {
  id: number;
  platform: Platform | "pgn";
  externalId: string;
  url: string | null;
  white: string;
  black: string;
  whiteRating: number | null;
  blackRating: number | null;
  result: string;
  timeClass: string | null;
  timeControl: string | null;
  opening: string | null;
  eco: string | null;
  playedAt: number | null;
  moves: string[];
  clocks: number[] | null;
  termination: string | null;
  userColor: "white" | "black" | null;
  analyzedCount: number;
  totalPositions: number;
}

export interface GameFull extends GameSummary {
  pgn: string | null;
  note: string;
  evals: (Evaluation | null)[];
}

export interface Candidate {
  platform: Platform;
  username: string;
  displayName: string;
  title: string | null;
  topRating: number | null;
  topFormat: string | null;
}

export interface ResolveResult {
  kind: "profile" | "game" | "choose";
  profile: Profile | null;
  games: GameSummary[];
  game: GameFull | null;
  candidates: Candidate[];
}

export interface AnalyzeChunkResult {
  evals: { ply: number; evaluation: Evaluation | null }[];
  analyzedCount: number;
  totalPositions: number;
  failed: number;
}
