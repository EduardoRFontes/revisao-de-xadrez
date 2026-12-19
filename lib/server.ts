// Revisão de Xadrez — lógica de servidor (route handlers stateless).
//
// Fontes reais:
// - Lichess API pública: perfil, histórico NDJSON e exportação de partida.
// - Chess.com PubAPI: perfil, stats e arquivos mensais de partidas (PGN).
//   Link de partida avulsa usa o callback público só para identificar
//   jogador/data e localizar o PGN no arquivo mensal oficial.
// - Motor: cloud-eval do Lichess (posições em cache, depth alto) com
//   fallback para Stockfish.online (depth 14). Cache em memória do
//   processo; o cache permanente fica no localStorage do cliente.
//
// Sem banco de dados: perfis, partidas, análises e anotações são
// guardados no navegador do usuário (ver lib/api.ts).

import { Chess } from "chess.js";
import type {
  AnalyzeChunkResult,
  Evaluation,
  GameFull,
  GameSummary,
  Platform,
  Profile,
  ResolveResult,
} from "./types";

const UA = { "User-Agent": "revisao-de-xadrez/1.0 (Vercel app)" };

interface GameData {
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
  pgn: string | null;
  termination: string | null;
  userColor: "white" | "black" | null;
}

interface ProfileData {
  platform: Platform;
  username: string;
  displayName: string;
  title: string | null;
  avatarUrl: string | null;
  url: string;
  ratings: { format: string; rating: number; games: number | null }[];
  record: { win: number; draw: number; loss: number } | null;
}

// ---------- utilidades ----------

async function fetchJson(
  url: string,
  headers: Record<string, string> = {},
): Promise<{ status: number; data: unknown }> {
  const res = await fetch(url, {
    headers: { ...UA, ...headers },
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

function asRecord(v: unknown): Record<string, unknown> {
  return typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
}
function asString(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}
function asNumber(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length) as R[];
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      const item = items[i] as T;
      results[i] = await fn(item, i);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => worker()),
  );
  return results;
}

function hashString(s: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
}

// Extrai lances em SAN e relógios (segundos restantes) de um PGN.
function parsePgnMoves(pgn: string): { sans: string[]; clocks: number[] } {
  const clocks: number[] = [];
  const clkRe = /\[%clk\s+(\d+):(\d+):([\d.]+)\]/g;
  let m: RegExpExecArray | null;
  while ((m = clkRe.exec(pgn)) !== null) {
    clocks.push(Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]));
  }
  const movetext = pgn
    .replace(/^\[.*\]$/gm, " ")
    .replace(/\{[^}]*\}/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\$\d+/g, " ")
    .replace(/\d+\.(\.\.)?/g, " ");
  const sans = movetext
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(
      (t) =>
        t.length > 0 &&
        !["1-0", "0-1", "1/2-1/2", "*", "1/2"].includes(t) &&
        !t.startsWith("%"),
    );
  return { sans, clocks };
}

function pgnHeader(pgn: string, name: string): string | null {
  const match = pgn.match(new RegExp(`\\[${name}\\s+"([^"]*)"\\]`));
  return match?.[1] ?? null;
}

// ---------- Lichess ----------

async function lichessProfile(username: string): Promise<ProfileData | null> {
  const { status, data } = await fetchJson(
    `https://lichess.org/api/user/${encodeURIComponent(username)}`,
  );
  if (status === 404) return null;
  if (status !== 200) throw new Error("O Lichess não respondeu agora. Tente de novo em instantes.");
  const d = asRecord(data);
  const perfs = asRecord(d.perfs);
  const order = ["bullet", "blitz", "rapid", "classical", "correspondence", "chess960"];
  const ratings = order
    .map((format) => {
      const p = asRecord(perfs[format]);
      const rating = asNumber(p.rating);
      const games = asNumber(p.games);
      return rating !== null && games !== null && games > 0
        ? { format, rating, games }
        : null;
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);
  const count = asRecord(d.count);
  const name = asString(d.username) ?? username;
  return {
    platform: "lichess",
    username: name,
    displayName: name,
    title: asString(d.title),
    avatarUrl: null,
    url: `https://lichess.org/@/${name}`,
    ratings,
    record:
      asNumber(count.win) !== null
        ? {
            win: asNumber(count.win) ?? 0,
            draw: asNumber(count.draw) ?? 0,
            loss: asNumber(count.loss) ?? 0,
          }
        : null,
  };
}

function lichessGameData(g: Record<string, unknown>, username: string | null): GameData | null {
  if (asString(g.variant) !== "standard") return null;
  const players = asRecord(g.players);
  const side = (key: "white" | "black") => {
    const p = asRecord(players[key]);
    const user = asRecord(p.user);
    const aiLevel = asNumber(p.aiLevel);
    const name =
      asString(user.name) ?? (aiLevel !== null ? `Stockfish nível ${aiLevel}` : "Anônimo");
    return { name, rating: asNumber(p.rating) };
  };
  const white = side("white");
  const black = side("black");
  const winner = asString(g.winner);
  const status = asString(g.status) ?? "";
  const result =
    winner === "white"
      ? "1-0"
      : winner === "black"
        ? "0-1"
        : ["draw", "stalemate"].includes(status)
          ? "1/2-1/2"
          : "*";
  const opening = asRecord(g.opening);
  const clock = asRecord(g.clock);
  const initial = asNumber(clock.initial);
  const increment = asNumber(clock.increment);
  const movesStr = asString(g.moves) ?? "";
  const clocksRaw = Array.isArray(g.clocks) ? (g.clocks as unknown[]) : null;
  const lower = username?.toLowerCase();
  return {
    platform: "lichess",
    externalId: asString(g.id) ?? hashString(movesStr),
    url: `https://lichess.org/${asString(g.id) ?? ""}`,
    white: white.name,
    black: black.name,
    whiteRating: white.rating,
    blackRating: black.rating,
    result,
    timeClass: asString(g.speed),
    timeControl:
      initial !== null ? `${Math.round(initial / 60)}+${increment ?? 0}` : null,
    opening: asString(opening.name),
    eco: asString(opening.eco),
    playedAt: asNumber(g.createdAt),
    moves: movesStr ? movesStr.split(/\s+/).filter(Boolean) : [],
    clocks: clocksRaw
      ? clocksRaw.map((c) => (typeof c === "number" ? c / 100 : 0))
      : null,
    pgn: asString(g.pgn),
    termination:
      status === "mate"
        ? "Xeque-mate"
        : status === "resign"
          ? "Desistência"
          : status === "timeout" || status === "outoftime"
            ? "Tempo esgotado"
            : status === "stalemate"
              ? "Afogamento (empate)"
              : status === "draw"
                ? "Empate"
                : null,
    userColor:
      lower && white.name.toLowerCase() === lower
        ? "white"
        : lower && black.name.toLowerCase() === lower
          ? "black"
          : null,
  };
}

async function lichessGames(username: string, max = 50): Promise<GameData[]> {
  const res = await fetch(
    `https://lichess.org/api/games/user/${encodeURIComponent(username)}?max=${max}&opening=true&moves=true`,
    { headers: { ...UA, Accept: "application/x-ndjson" }, signal: AbortSignal.timeout(30000) },
  );
  if (res.status === 404) return [];
  if (!res.ok) throw new Error("Não consegui buscar as partidas no Lichess agora.");
  const text = await res.text();
  const games: GameData[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      const parsed = lichessGameData(asRecord(JSON.parse(line)), username);
      if (parsed && parsed.moves.length > 0) games.push(parsed);
    } catch {
      // linha inválida: ignora
    }
  }
  return games;
}

async function lichessSingleGame(id: string): Promise<GameData> {
  const { status, data } = await fetchJson(
    `https://lichess.org/game/export/${encodeURIComponent(id)}?pgnInJson=true&opening=true`,
    { Accept: "application/json" },
  );
  if (status === 404) throw new Error("Não achei essa partida no Lichess. Confira o link.");
  if (status !== 200) throw new Error("O Lichess não respondeu agora. Tente de novo em instantes.");
  const g = asRecord(data);
  const gameStatus = asString(g.status) ?? "";
  if (gameStatus === "started" || gameStatus === "created") {
    throw new Error(
      "Essa partida ainda está em andamento. A revisão só funciona depois que ela termina.",
    );
  }
  const parsed = lichessGameData(g, null);
  if (!parsed || parsed.moves.length === 0) {
    throw new Error("Essa partida não tem lances para revisar (cancelada ou variante não suportada).");
  }
  return parsed;
}

// ---------- Chess.com ----------

async function chesscomProfile(username: string): Promise<ProfileData | null> {
  const [profileRes, statsRes] = await Promise.all([
    fetchJson(`https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}`),
    fetchJson(`https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/stats`),
  ]);
  if (profileRes.status === 404) return null;
  if (profileRes.status !== 200) {
    throw new Error("O Chess.com não respondeu agora. Tente de novo em instantes.");
  }
  const d = asRecord(profileRes.data);
  const stats = asRecord(statsRes.data);
  const formats: [string, string][] = [
    ["bullet", "chess_bullet"],
    ["blitz", "chess_blitz"],
    ["rapid", "chess_rapid"],
    ["daily", "chess_daily"],
  ];
  const ratings: ProfileData["ratings"] = [];
  let win = 0;
  let draw = 0;
  let loss = 0;
  let hasRecord = false;
  for (const [format, key] of formats) {
    const s = asRecord(stats[key]);
    const last = asRecord(s.last);
    const rating = asNumber(last.rating);
    const record = asRecord(s.record);
    const games =
      (asNumber(record.win) ?? 0) + (asNumber(record.draw) ?? 0) + (asNumber(record.loss) ?? 0);
    if (rating !== null && games > 0) ratings.push({ format, rating, games });
    if (asNumber(record.win) !== null) {
      hasRecord = true;
      win += asNumber(record.win) ?? 0;
      draw += asNumber(record.draw) ?? 0;
      loss += asNumber(record.loss) ?? 0;
    }
  }
  const name = asString(d.username) ?? username;
  return {
    platform: "chesscom",
    username: name,
    displayName: asString(d.name) ?? name,
    title: asString(d.title),
    avatarUrl: asString(d.avatar),
    url: asString(d.url) ?? `https://www.chess.com/member/${name}`,
    ratings,
    record: hasRecord ? { win, draw, loss } : null,
  };
}

function chesscomOpeningName(pgn: string): string | null {
  const ecoUrl = pgnHeader(pgn, "ECOUrl");
  if (!ecoUrl) return null;
  const slug = ecoUrl.split("/").pop() ?? "";
  const parts: string[] = [];
  for (const part of slug.split("-")) {
    if (/^\d/.test(part)) break;
    parts.push(part);
  }
  const name = parts.join(" ").trim();
  return name.length > 0 ? name : null;
}

function chesscomGameData(g: Record<string, unknown>, username: string | null): GameData | null {
  if (asString(g.rules) !== "chess") return null;
  const pgn = asString(g.pgn);
  if (!pgn) return null;
  const white = asRecord(g.white);
  const black = asRecord(g.black);
  const whiteName = asString(white.username) ?? "Brancas";
  const blackName = asString(black.username) ?? "Pretas";
  const result =
    asString(white.result) === "win"
      ? "1-0"
      : asString(black.result) === "win"
        ? "0-1"
        : "1/2-1/2";
  const url = asString(g.url) ?? "";
  const externalId = url.split("/").pop() ?? hashString(pgn);
  const { sans, clocks } = parsePgnMoves(pgn);
  if (sans.length === 0) return null;
  const lower = username?.toLowerCase();
  const tc = pgnHeader(pgn, "TimeControl");
  let timeControl: string | null = null;
  if (tc) {
    const [base, inc] = tc.split("+");
    const baseSec = Number(base);
    if (Number.isFinite(baseSec) && baseSec > 0) {
      timeControl = `${Math.round(baseSec / 60)}+${inc ?? "0"}`;
    }
  }
  return {
    platform: "chesscom",
    externalId,
    url: url || null,
    white: whiteName,
    black: blackName,
    whiteRating: asNumber(white.rating),
    blackRating: asNumber(black.rating),
    result,
    timeClass: asString(g.time_class),
    timeControl,
    opening: chesscomOpeningName(pgn),
    eco: pgnHeader(pgn, "ECO"),
    playedAt: asNumber(g.end_time) !== null ? (asNumber(g.end_time) as number) * 1000 : null,
    moves: sans,
    clocks: clocks.length > 0 ? clocks : null,
    pgn,
    termination: pgnHeader(pgn, "Termination"),
    userColor:
      lower && whiteName.toLowerCase() === lower
        ? "white"
        : lower && blackName.toLowerCase() === lower
          ? "black"
          : null,
  };
}

async function chesscomArchiveGames(
  username: string,
  year: number,
  month: number,
): Promise<Record<string, unknown>[]> {
  const mm = String(month).padStart(2, "0");
  const { status, data } = await fetchJson(
    `https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/games/${year}/${mm}`,
  );
  if (status !== 200) return [];
  const games = asRecord(data).games;
  return Array.isArray(games) ? games.map(asRecord) : [];
}

async function chesscomGames(username: string, max = 50): Promise<GameData[]> {
  const { status, data } = await fetchJson(
    `https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/games/archives`,
  );
  if (status === 404) return [];
  if (status !== 200) throw new Error("Não consegui buscar as partidas no Chess.com agora.");
  const archives = asRecord(data).archives;
  const urls = Array.isArray(archives) ? (archives as string[]) : [];
  const collected: GameData[] = [];
  // Meses mais recentes primeiro, até juntar o suficiente.
  for (const url of [...urls].reverse()) {
    if (collected.length >= max) break;
    const { status: s2, data: d2 } = await fetchJson(url);
    if (s2 !== 200) continue;
    const games = asRecord(d2).games;
    if (!Array.isArray(games)) continue;
    const parsed = games
      .map((g) => chesscomGameData(asRecord(g), username))
      .filter((g): g is GameData => g !== null)
      .sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0));
    collected.push(...parsed);
  }
  return collected
    .sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0))
    .slice(0, max);
}

async function chesscomSingleGame(id: string, kind: "live" | "daily"): Promise<GameData> {
  const kinds: ("live" | "daily")[] = kind === "live" ? ["live", "daily"] : ["daily", "live"];
  let headers: Record<string, unknown> | null = null;
  let finished = false;
  for (const k of kinds) {
    const { status, data } = await fetchJson(`https://www.chess.com/callback/${k}/game/${id}`);
    if (status !== 200) continue;
    const game = asRecord(asRecord(data).game);
    if (Object.keys(game).length === 0) continue;
    headers = asRecord(game.pgnHeaders);
    finished = game.isFinished === true;
    break;
  }
  if (!headers) throw new Error("Não achei essa partida no Chess.com. Confira o link.");
  if (!finished) {
    throw new Error(
      "Essa partida ainda está em andamento. A revisão só funciona depois que ela termina.",
    );
  }
  const white = asString(headers.White);
  const black = asString(headers.Black);
  const date = asString(headers.Date); // "2026.12.01"
  const [y = 0, m = 0] = (date ?? "").split(".").map(Number);
  for (const player of [white, black]) {
    if (!player || !y || !m) continue;
    const monthGames = await chesscomArchiveGames(player, y, m);
    const found = monthGames.find((g) => (asString(g.url) ?? "").endsWith(`/${id}`));
    if (found) {
      const parsed = chesscomGameData(found, null);
      if (parsed) return parsed;
    }
  }
  throw new Error(
    "Achei a partida, mas não consegui baixar os lances dela. Cole o link do seu perfil e escolha a partida no histórico.",
  );
}

// ---------- PGN colado ----------

function pgnGameData(pgn: string): GameData {
  const { sans, clocks } = parsePgnMoves(pgn);
  if (sans.length === 0) {
    throw new Error("Não encontrei lances nesse PGN. Confira o texto colado.");
  }
  // Valida os lances; corta no primeiro inválido.
  const chess = new Chess();
  const valid: string[] = [];
  for (const san of sans) {
    try {
      chess.move(san);
      valid.push(san);
    } catch {
      break;
    }
  }
  if (valid.length === 0) throw new Error("Os lances desse PGN não são válidos.");
  const dateStr = pgnHeader(pgn, "Date") ?? pgnHeader(pgn, "UTCDate");
  let playedAt: number | null = null;
  if (dateStr) {
    const [y = 0, m = 1, d = 1] = dateStr.split(".").map(Number);
    if (y > 1900) playedAt = Date.UTC(y, m - 1, d);
  }
  return {
    platform: "pgn",
    externalId: hashString(pgn),
    url: null,
    white: pgnHeader(pgn, "White") ?? "Brancas",
    black: pgnHeader(pgn, "Black") ?? "Pretas",
    whiteRating: Number(pgnHeader(pgn, "WhiteElo")) || null,
    blackRating: Number(pgnHeader(pgn, "BlackElo")) || null,
    result: pgnHeader(pgn, "Result") ?? "*",
    timeClass: null,
    timeControl: pgnHeader(pgn, "TimeControl"),
    opening: pgnHeader(pgn, "Opening"),
    eco: pgnHeader(pgn, "ECO"),
    playedAt,
    moves: valid,
    clocks: clocks.length > 0 ? clocks : null,
    pgn,
    termination: pgnHeader(pgn, "Termination"),
    userColor: null,
  };
}

// ---------- motor ----------

function fenKey(fen: string): string {
  return fen.split(" ").slice(0, 4).join(" ");
}

async function fetchEval(fen: string): Promise<Evaluation> {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) {
    return {
      cp: chess.turn() === "w" ? -100000 : 100000,
      mate: null,
      best: null,
      pv: [],
      depth: null,
      source: "terminal",
    };
  }
  if (chess.isStalemate() || chess.isDraw() || chess.isInsufficientMaterial()) {
    return { cp: 0, mate: null, best: null, pv: [], depth: null, source: "terminal" };
  }

  // 1) Cloud eval do Lichess (posições já analisadas, depth alto).
  try {
    const { status, data } = await fetchJson(
      `https://lichess.org/api/cloud-eval?fen=${encodeURIComponent(fen)}&multiPv=1`,
    );
    if (status === 200) {
      const d = asRecord(data);
      const pvs = Array.isArray(d.pvs) ? d.pvs : [];
      const pv0 = asRecord(pvs[0]);
      const moves = asString(pv0.moves);
      if (moves) {
        const pv = moves.split(/\s+/).filter(Boolean);
        return {
          cp: asNumber(pv0.cp),
          mate: asNumber(pv0.mate),
          best: pv[0] ?? null,
          pv: pv.slice(0, 8),
          depth: asNumber(d.depth),
          source: "lichess-cloud",
        };
      }
    }
  } catch {
    // segue para o Stockfish
  }

  // 2) Stockfish.online, depth 14.
  const { status, data } = await fetchJson(
    `https://stockfish.online/api/s/v2.php?fen=${encodeURIComponent(fen)}&depth=14`,
  );
  const d = asRecord(data);
  if (status !== 200 || d.success !== true) {
    throw new Error("O motor não respondeu para essa posição.");
  }
  const bestRaw = asString(d.bestmove) ?? "";
  const best = bestRaw.replace(/^bestmove\s+/, "").split(/\s+/)[0] ?? null;
  const continuation = asString(d.continuation) ?? "";
  const evaluation = asNumber(d.evaluation);
  const mateRaw = d.mate;
  return {
    cp: evaluation !== null ? Math.round(evaluation * 100) : null,
    mate:
      mateRaw === null || mateRaw === undefined
        ? null
        : Number.parseInt(String(mateRaw), 10) || null,
    best: best && best !== "(none)" ? best : null,
    pv: continuation ? continuation.split(/\s+/).filter(Boolean).slice(0, 8) : [],
    depth: 14,
    source: "stockfish",
  };
}

const evalCache = new Map<string, Evaluation>();

async function getEvalCached(fen: string): Promise<Evaluation> {
  const key = fenKey(fen);
  const cached = evalCache.get(key);
  if (cached) return cached;
  const evaluation = await fetchEval(fen);
  if (evalCache.size > 5000) evalCache.clear();
  evalCache.set(key, evaluation);
  return evaluation;
}

function positionsFen(moves: string[]): string[] {
  const chess = new Chess();
  const fens = [chess.fen()];
  for (const san of moves) {
    try {
      chess.move(san);
    } catch {
      break;
    }
    fens.push(chess.fen());
  }
  return fens;
}

// ---------- entrada do usuário ----------

type ParsedInput =
  | { kind: "profile"; platform: Platform; username: string }
  | { kind: "lichessGame"; id: string }
  | { kind: "chesscomGame"; id: string; gameKind: "live" | "daily" }
  | { kind: "pgn"; pgn: string }
  | { kind: "username"; username: string };

function parseInput(raw: string): ParsedInput {
  const input = raw.trim();
  if (!input) throw new Error("Cole um link, um usuário ou um PGN para começar.");

  const looksLikePgn =
    input.includes("[Event") ||
    (input.includes("\n") && /(^|\s)1\.\s*[a-zA-Z]/.test(input)) ||
    (/^1\.\s*[a-zA-Z]/.test(input) && input.split(/\s+/).length > 6);
  if (looksLikePgn) return { kind: "pgn", pgn: input };

  const urlText = /^(https?:\/\/)?(www\.)?(lichess\.org|chess\.com)\//i.test(input)
    ? input.startsWith("http")
      ? input
      : `https://${input}`
    : null;

  if (urlText) {
    let url: URL;
    try {
      url = new URL(urlText);
    } catch {
      throw new Error("Esse link não parece válido. Confira e tente de novo.");
    }
    const host = url.hostname.replace(/^www\./, "");
    const parts = url.pathname.split("/").filter(Boolean);
    if (host === "lichess.org") {
      if (parts[0] === "@" && parts[1]) {
        return { kind: "profile", platform: "lichess", username: decodeURIComponent(parts[1]) };
      }
      if (parts[0] === "game" && parts[1]) {
        return { kind: "lichessGame", id: parts[1].slice(0, 8) };
      }
      if (parts[0] && /^[A-Za-z0-9]{8}$/.test(parts[0])) {
        return { kind: "lichessGame", id: parts[0] };
      }
      if (parts[0] && /^[A-Za-z0-9]{12}$/.test(parts[0])) {
        return { kind: "lichessGame", id: parts[0].slice(0, 8) };
      }
      throw new Error("Não reconheci esse link do Lichess. Use o link do perfil ou da partida.");
    }
    if (host === "chess.com") {
      if ((parts[0] === "member" || parts[0] === "players") && parts[1]) {
        return { kind: "profile", platform: "chesscom", username: decodeURIComponent(parts[1]) };
      }
      if (parts[0] === "game" && (parts[1] === "live" || parts[1] === "daily") && parts[2]) {
        return { kind: "chesscomGame", id: parts[2], gameKind: parts[1] };
      }
      if ((parts[0] === "live" || parts[0] === "daily") && parts[1] === "game" && parts[2]) {
        return { kind: "chesscomGame", id: parts[2], gameKind: parts[0] };
      }
      throw new Error("Não reconheci esse link do Chess.com. Use o link do perfil ou da partida.");
    }
  }

  if (/^[A-Za-z0-9_-]{2,30}$/.test(input)) {
    return { kind: "username", username: input };
  }
  throw new Error(
    "Não entendi a entrada. Cole o link do perfil/partida do Lichess ou Chess.com, seu usuário, ou um PGN.",
  );
}


// ---------- conversão para a API ----------

// IDs numéricos estáveis derivados da plataforma + id externo, para o
// cliente guardar perfis/partidas no localStorage sem banco.
function numericId(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 1) + 1;
}

function toProfile(data: ProfileData): Profile {
  return {
    id: numericId(`${data.platform}:${data.username.toLowerCase()}`),
    platform: data.platform,
    username: data.username,
    displayName: data.displayName,
    title: data.title,
    avatarUrl: data.avatarUrl,
    url: data.url,
    ratings: data.ratings,
    record: data.record,
    fetchedAt: new Date().toISOString(),
  };
}

function toSummary(data: GameData): GameSummary {
  return {
    id: numericId(`${data.platform}:${data.externalId}`),
    platform: data.platform,
    externalId: data.externalId,
    url: data.url,
    white: data.white,
    black: data.black,
    whiteRating: data.whiteRating,
    blackRating: data.blackRating,
    result: data.result,
    timeClass: data.timeClass,
    timeControl: data.timeControl,
    opening: data.opening,
    eco: data.eco,
    playedAt: data.playedAt,
    moves: data.moves,
    clocks: data.clocks,
    termination: data.termination,
    userColor: data.userColor,
    analyzedCount: 0,
    totalPositions: data.moves.length + 1,
  };
}

function toFull(data: GameData): GameFull {
  return {
    ...toSummary(data),
    pgn: data.pgn,
    note: "",
    evals: new Array(data.moves.length + 1).fill(null),
  };
}

export async function fetchProfile(
  platform: Platform,
  username: string,
): Promise<{ profile: Profile; games: GameSummary[] }> {
  const profileData =
    platform === "lichess" ? await lichessProfile(username) : await chesscomProfile(username);
  if (!profileData) {
    throw new Error(
      platform === "lichess"
        ? `Não achei o usuário "${username}" no Lichess.`
        : `Não achei o usuário "${username}" no Chess.com.`,
    );
  }
  const gamesData =
    platform === "lichess"
      ? await lichessGames(profileData.username)
      : await chesscomGames(profileData.username);
  return { profile: toProfile(profileData), games: gamesData.map(toSummary) };
}

export async function resolveInput(input: string): Promise<ResolveResult> {
  const parsed = parseInput(input);
  const empty = { profile: null, games: [], game: null, candidates: [] };

  if (parsed.kind === "profile") {
    const { profile, games } = await fetchProfile(parsed.platform, parsed.username);
    return { ...empty, kind: "profile", profile, games };
  }
  if (parsed.kind === "lichessGame" || parsed.kind === "chesscomGame" || parsed.kind === "pgn") {
    const data =
      parsed.kind === "lichessGame"
        ? await lichessSingleGame(parsed.id)
        : parsed.kind === "chesscomGame"
          ? await chesscomSingleGame(parsed.id, parsed.gameKind)
          : pgnGameData(parsed.pgn);
    return { ...empty, kind: "game", game: toFull(data) };
  }

  // Usuário solto: procura nas duas plataformas.
  const [lichess, chesscom] = await Promise.all([
    lichessProfile(parsed.username).catch(() => null),
    chesscomProfile(parsed.username).catch(() => null),
  ]);
  if (!lichess && !chesscom) {
    throw new Error(
      `Não achei "${parsed.username}" nem no Lichess nem no Chess.com. Confira o usuário ou cole o link do perfil.`,
    );
  }
  if (lichess && chesscom) {
    const candidate = (p: ProfileData) => ({
      platform: p.platform,
      username: p.username,
      displayName: p.displayName,
      title: p.title,
      topRating: p.ratings[0]?.rating ?? null,
      topFormat: p.ratings[0]?.format ?? null,
    });
    return { ...empty, kind: "choose", candidates: [candidate(lichess), candidate(chesscom)] };
  }
  const only = lichess ?? chesscom;
  if (!only) throw new Error("Não achei esse usuário.");
  const { profile, games } = await fetchProfile(only.platform, only.username);
  return { ...empty, kind: "profile", profile, games };
}

export async function analyzeChunk(args: {
  moves: string[];
  fromPly: number;
  count?: number;
}): Promise<AnalyzeChunkResult> {
  const count = Math.min(24, Math.max(1, args.count ?? 12));
  const fens = positionsFen(args.moves);
  const total = args.moves.length + 1;
  const slice = fens
    .map((fen, ply) => ({ fen, ply }))
    .slice(args.fromPly, args.fromPly + count);
  const results = await mapLimit(slice, 5, async ({ fen, ply }) => {
    try {
      return { ply, evaluation: await getEvalCached(fen) };
    } catch {
      return { ply, evaluation: null };
    }
  });
  return {
    evals: results,
    analyzedCount: results.filter((r) => r.evaluation !== null).length,
    totalPositions: total,
    failed: results.filter((r) => r.evaluation === null).length,
  };
}

export async function evalPosition(fen: string): Promise<{ evaluation: Evaluation }> {
  try {
    new Chess(fen);
  } catch {
    throw new Error("Posição inválida.");
  }
  return { evaluation: await getEvalCached(fen) };
}
