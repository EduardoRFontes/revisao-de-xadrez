// Cliente da API.
//
// Buscas nas plataformas e avaliações do motor passam pelo route handler
// stateless em /api/actions. Perfis salvos, partidas revisadas, análises,
// anotações e cache de avaliações ficam no localStorage do navegador —
// sem banco de dados, deploy simples e grátis na Vercel.

import type {
  AnalyzeChunkResult,
  Evaluation,
  GameFull,
  GameSummary,
  Platform,
  Profile,
  ResolveResult,
} from "./types";

export type { GameFull, GameSummary, Profile, Evaluation };

const LS_PROFILES = "revisao-xadrez:profiles";
const LS_GAMES = "revisao-xadrez:games";
const LS_EVALS = "revisao-xadrez:eval-cache";

interface StoredGame extends GameFull {
  openedAt: number | null;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage cheio/indisponível: segue sem persistir.
  }
}

function loadProfiles(): Profile[] {
  return readJson<Profile[]>(LS_PROFILES, []);
}

function loadGames(): StoredGame[] {
  return readJson<StoredGame[]>(LS_GAMES, []);
}

function saveProfile(profile: Profile): void {
  const profiles = loadProfiles().filter((p) => p.id !== profile.id);
  profiles.unshift(profile);
  writeJson(LS_PROFILES, profiles.slice(0, 24));
}

function mergeGame(incoming: GameFull, markOpened: boolean): StoredGame {
  const games = loadGames();
  const existing = games.find((g) => g.id === incoming.id);
  const evals = incoming.evals.map((e, i) => e ?? existing?.evals[i] ?? null);
  const merged: StoredGame = {
    ...incoming,
    note: existing?.note ?? incoming.note,
    userColor: incoming.userColor ?? existing?.userColor ?? null,
    evals,
    analyzedCount: evals.filter((e) => e !== null).length,
    openedAt: markOpened ? Date.now() : (existing?.openedAt ?? null),
  };
  const rest = games.filter((g) => g.id !== incoming.id);
  writeJson(LS_GAMES, [merged, ...rest].slice(0, 200));
  return merged;
}

function mergeSummary(summary: GameSummary): GameSummary {
  const existing = loadGames().find((g) => g.id === summary.id);
  if (!existing) {
    // Guarda a partida (sem marcar como aberta) para abrir depois sem
    // precisar buscar de novo.
    mergeGame({ ...summary, pgn: null, note: "", evals: new Array(summary.totalPositions).fill(null) }, false);
    return summary;
  }
  const merged = mergeGame({ ...summary, pgn: existing.pgn, note: existing.note, evals: existing.evals }, false);
  return { ...summary, analyzedCount: merged.analyzedCount, userColor: merged.userColor };
}

// Se algum jogador da partida é um perfil salvo, marca a cor do usuário.
function applySavedUserColor<T extends GameSummary>(game: T): T {
  if (game.userColor || game.platform === "pgn") return game;
  for (const p of loadProfiles()) {
    if (p.platform !== game.platform) continue;
    if (game.white.toLowerCase() === p.username.toLowerCase()) return { ...game, userColor: "white" };
    if (game.black.toLowerCase() === p.username.toLowerCase()) return { ...game, userColor: "black" };
  }
  return game;
}

async function post<T>(action: string, args: unknown): Promise<T> {
  const res = await fetch("/api/actions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, args }),
  });
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  if (!res.ok) {
    throw new Error(data?.error ?? "Algo deu errado. Tente de novo.");
  }
  return data as T;
}

function fenKey(fen: string): string {
  return fen.split(" ").slice(0, 4).join(" ");
}

export const api = {
  async getHome(_args: Record<string, never>): Promise<{
    profiles: Profile[];
    recentGames: GameSummary[];
  }> {
    const recentGames = loadGames()
      .filter((g) => g.openedAt !== null)
      .sort((a, b) => (b.openedAt ?? 0) - (a.openedAt ?? 0))
      .slice(0, 24)
      .map(({ pgn: _pgn, note: _note, evals: _evals, openedAt: _openedAt, ...summary }) => summary);
    return { profiles: loadProfiles(), recentGames };
  },

  async resolveInput(args: { input: string }): Promise<ResolveResult> {
    const result = await post<ResolveResult>("resolveInput", args);
    if (result.profile) saveProfile(result.profile);
    const games = result.games.map((g) => mergeSummary(applySavedUserColor(g)));
    let game: GameFull | null = null;
    if (result.game) {
      game = mergeGame(applySavedUserColor(result.game), true);
    }
    return { ...result, games, game };
  },

  async fetchProfile(args: {
    platform: Platform;
    username: string;
  }): Promise<{ profile: Profile; games: GameSummary[] }> {
    const result = await post<{ profile: Profile; games: GameSummary[] }>("fetchProfile", args);
    saveProfile(result.profile);
    return { profile: result.profile, games: result.games.map((g) => mergeSummary(applySavedUserColor(g))) };
  },

  async openGame(args: { id: number }): Promise<{ game: GameFull }> {
    const stored = loadGames().find((g) => g.id === args.id);
    if (!stored) throw new Error("Partida não encontrada neste navegador.");
    const game = mergeGame(applySavedUserColor(stored), true);
    return { game };
  },

  async analyzeChunk(args: {
    gameId: number;
    moves: string[];
    fromPly: number;
    count?: number;
  }): Promise<AnalyzeChunkResult> {
    const result = await post<AnalyzeChunkResult>("analyzeChunk", {
      moves: args.moves,
      fromPly: args.fromPly,
      count: args.count,
    });
    const stored = loadGames().find((g) => g.id === args.gameId);
    if (stored) {
      const evals = [...stored.evals];
      for (const item of result.evals) {
        if (item.evaluation) evals[item.ply] = item.evaluation;
      }
      mergeGame({ ...stored, evals }, stored.openedAt !== null);
      result.analyzedCount = evals.filter((e) => e !== null).length;
    }
    return result;
  },

  async evalPosition(args: { fen: string }): Promise<{ evaluation: Evaluation }> {
    const cache = readJson<Record<string, Evaluation>>(LS_EVALS, {});
    const key = fenKey(args.fen);
    const cached = cache[key];
    if (cached) return { evaluation: cached };
    const result = await post<{ evaluation: Evaluation }>("evalPosition", args);
    cache[key] = result.evaluation;
    const keys = Object.keys(cache);
    if (keys.length > 2000) {
      for (const k of keys.slice(0, keys.length - 2000)) delete cache[k];
    }
    writeJson(LS_EVALS, cache);
    return result;
  },

  async saveNote(args: { gameId: number; note: string }): Promise<{ ok: boolean }> {
    const stored = loadGames().find((g) => g.id === args.gameId);
    if (stored) mergeGame({ ...stored, note: args.note }, stored.openedAt !== null);
    return { ok: true };
  },

  async resetAnalysis(args: { gameId: number }): Promise<{ ok: boolean }> {
    const stored = loadGames().find((g) => g.id === args.gameId);
    if (stored) {
      mergeGame(
        { ...stored, evals: new Array(stored.totalPositions).fill(null), analyzedCount: 0 },
        stored.openedAt !== null,
      );
    }
    return { ok: true };
  },

  async removeProfile(args: { id: number }): Promise<{ ok: boolean }> {
    writeJson(LS_PROFILES, loadProfiles().filter((p) => p.id !== args.id));
    return { ok: true };
  },

  async removeGame(args: { id: number }): Promise<{ ok: boolean }> {
    writeJson(LS_GAMES, loadGames().filter((g) => g.id !== args.id));
    return { ok: true };
  },
};
