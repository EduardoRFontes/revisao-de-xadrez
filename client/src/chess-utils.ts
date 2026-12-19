import { Chess } from "chess.js";
import type { ApiResponse } from "./api";
import type { api } from "./api";

export type GameFull = ApiResponse<typeof api, "openGame">["game"];
export type GameSummary = ApiResponse<typeof api, "getHome">["recentGames"][number];
export type Profile = ApiResponse<typeof api, "getHome">["profiles"][number];
export type Evaluation = NonNullable<GameFull["evals"][number]>;

export interface MoveInfo {
  san: string;
  from: string;
  to: string;
  color: "w" | "b";
  piece: string;
  captured: string | null;
  promotion: string | null;
  fenAfter: string;
}

export function buildGame(moves: string[]): { fens: string[]; infos: MoveInfo[] } {
  const chess = new Chess();
  const fens = [chess.fen()];
  const infos: MoveInfo[] = [];
  for (const san of moves) {
    try {
      const move = chess.move(san);
      infos.push({
        san: move.san,
        from: move.from,
        to: move.to,
        color: move.color,
        piece: move.piece,
        captured: move.captured ?? null,
        promotion: move.promotion ?? null,
        fenAfter: chess.fen(),
      });
      fens.push(chess.fen());
    } catch {
      break;
    }
  }
  return { fens, infos };
}

// SAN em inglês (Nf3, Qxd5) -> notação portuguesa (Cf3, Dxd5).
export function sanPt(san: string): string {
  return san.replace(/[KQRBN]/g, (ch) => {
    switch (ch) {
      case "K":
        return "R";
      case "Q":
        return "D";
      case "R":
        return "T";
      case "B":
        return "B";
      case "N":
        return "C";
      default:
        return ch;
    }
  });
}

export function uciToSan(fen: string, uci: string | null): string | null {
  if (!uci || uci.length < 4) return null;
  try {
    const chess = new Chess(fen);
    const move = chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci[4] : undefined,
    });
    return move.san;
  } catch {
    return null;
  }
}

export function pvToSanPt(fen: string, pv: string[], max = 6): string[] {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const uci of pv.slice(0, max)) {
    try {
      const move = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      out.push(sanPt(move.san));
    } catch {
      break;
    }
  }
  return out;
}

// Avaliação -> centipawns equivalentes (perspectiva das brancas), com teto.
export function evalCp(e: Evaluation | null): number | null {
  if (!e) return null;
  if (e.mate !== null) {
    return e.mate > 0 ? 10000 - e.mate * 10 : -10000 - e.mate * 10;
  }
  return e.cp;
}

// Probabilidade de vitória das brancas (fórmula do Lichess).
export function winPercentWhite(e: Evaluation | null): number | null {
  const cp = evalCp(e);
  if (cp === null) return null;
  const clamped = Math.max(-1500, Math.min(1500, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

export function formatEval(e: Evaluation | null): string {
  if (!e) return "—";
  if (e.mate !== null) return e.mate > 0 ? `#${e.mate}` : `#${e.mate}`;
  if (e.cp === null) return "—";
  if (Math.abs(e.cp) >= 100000) return e.cp > 0 ? "1-0" : "0-1";
  const pawns = e.cp / 100;
  const text = Math.abs(pawns).toFixed(1).replace(".", ",");
  return pawns > 0 ? `+${text}` : pawns < 0 ? `-${text}` : "0,0";
}

export type Category = "best" | "excellent" | "good" | "inaccuracy" | "mistake" | "blunder";

export const CATEGORY_META: Record<
  Category,
  { label: string; symbol: string; color: string; fg: string }
> = {
  best: { label: "Melhor lance", symbol: "★", color: "#111111", fg: "#ffffff" },
  excellent: { label: "Excelente", symbol: "!", color: "#333333", fg: "#ffffff" },
  good: { label: "Bom", symbol: "✓", color: "#595959", fg: "#ffffff" },
  inaccuracy: { label: "Imprecisão", symbol: "?!", color: "#a6a6a6", fg: "#111111" },
  mistake: { label: "Erro", symbol: "?", color: "#d9d9d9", fg: "#111111" },
  blunder: { label: "Capivarada", symbol: "??", color: "#ffffff", fg: "#111111" },
};

export interface MoveReview {
  category: Category | null;
  winLoss: number | null; // perda de % de vitória de quem jogou
  bestSan: string | null; // melhor lance segundo o motor (SAN inglês)
  isBest: boolean;
}

export function reviewMoves(
  infos: MoveInfo[],
  fens: string[],
  evals: (Evaluation | null)[],
): MoveReview[] {
  return infos.map((info, i) => {
    const before = evals[i] ?? null;
    const after = evals[i + 1] ?? null;
    const bestUci = before?.best ?? null;
    const playedUci = info.from + info.to + (info.promotion ?? "");
    const isBest = bestUci !== null && bestUci === playedUci;
    const bestSan = bestUci ? uciToSan(fens[i] ?? "", bestUci) : null;
    const winBefore = winPercentWhite(before);
    const winAfter = winPercentWhite(after);
    if (winBefore === null || winAfter === null) {
      return { category: null, winLoss: null, bestSan, isBest };
    }
    const moverBefore = info.color === "w" ? winBefore : 100 - winBefore;
    const moverAfter = info.color === "w" ? winAfter : 100 - winAfter;
    const winLoss = Math.max(0, moverBefore - moverAfter);
    let category: Category;
    if (isBest) category = "best";
    else if (winLoss <= 2) category = "excellent";
    else if (winLoss <= 5) category = "good";
    else if (winLoss <= 10) category = "inaccuracy";
    else if (winLoss <= 20) category = "mistake";
    else category = "blunder";
    return { category, winLoss, bestSan, isBest };
  });
}

export function accuracyFor(reviews: MoveReview[], infos: MoveInfo[], color: "w" | "b"): number | null {
  const losses = reviews
    .map((r, i) => ({ r, info: infos[i] }))
    .filter(({ r, info }) => info?.color === color && r.winLoss !== null)
    .map(({ r }) => r.winLoss as number);
  if (losses.length === 0) return null;
  const perMove = losses.map((loss) =>
    Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669)),
  );
  return perMove.reduce((a, b) => a + b, 0) / perMove.length;
}

const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const START_COUNTS: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };

// Peças capturadas por cada lado + vantagem material (em peões, + brancas).
export function capturedPieces(fen: string): {
  byWhite: string[];
  byBlack: string[];
  diff: number;
} {
  const board = fen.split(" ")[0] ?? "";
  const counts: Record<string, number> = {};
  for (const ch of board) {
    if (/[a-zA-Z]/.test(ch)) counts[ch] = (counts[ch] ?? 0) + 1;
  }
  const byWhite: string[] = []; // peças pretas capturadas
  const byBlack: string[] = [];
  let diff = 0;
  for (const piece of ["q", "r", "b", "n", "p"]) {
    const start = START_COUNTS[piece] ?? 0;
    const blackMissing = Math.max(0, start - (counts[piece] ?? 0));
    const whiteMissing = Math.max(0, start - (counts[piece.toUpperCase()] ?? 0));
    for (let i = 0; i < blackMissing; i++) byWhite.push(piece);
    for (let i = 0; i < whiteMissing; i++) byBlack.push(piece);
    diff += (blackMissing - whiteMissing) * (PIECE_VALUES[piece] ?? 0);
  }
  return { byWhite, byBlack, diff };
}

export const TIME_CLASS_PT: Record<string, string> = {
  ultraBullet: "Ultra-bullet",
  bullet: "Bullet",
  blitz: "Blitz",
  rapid: "Rápidas",
  classical: "Clássicas",
  correspondence: "Correspondência",
  daily: "Diárias",
  chess960: "Chess960",
};

export function formatDate(ms: number | null): string {
  if (!ms) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(ms));
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const rest = s % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}h${String(m % 60).padStart(2, "0")}`;
  }
  return `${m}:${String(rest).padStart(2, "0")}`;
}

export function resultForUser(game: GameSummary): "V" | "E" | "D" | null {
  if (!game.userColor) return null;
  if (game.result === "1/2-1/2") return "E";
  if (game.result === "1-0") return game.userColor === "white" ? "V" : "D";
  if (game.result === "0-1") return game.userColor === "black" ? "V" : "D";
  return null;
}
