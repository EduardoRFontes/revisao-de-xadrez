// Interface translations (Portuguese / English).
//
// Language detection: the server reads Vercel's geolocation header
// (x-vercel-ip-country) — Brazil gets Portuguese, everywhere else English.
// Without the header (local dev) the client falls back to navigator.language.
// A manual PT/EN choice is stored in localStorage and wins over detection.

export type Lang = "pt" | "en";

export const LANG_STORAGE_KEY = "revisao-xadrez:lang";

const pt = {
  siteTitle: "Revisão de Xadrez",
  language: "Idioma",
  genericError: "Algo deu errado. Tente de novo.",
  pastePrompt: "Cole um link de perfil ou partida, seu usuário, ou um PGN.",
  homeTitle: "Revisar partida",
  homeSubtitle:
    "Cole o link do seu perfil ou de uma partida do Lichess ou do Chess.com e veja, lance a lance, onde a vantagem escapou — com o motor Stockfish apontando o melhor lance em cada posição.",
  inputLabel: "Link, usuário ou PGN",
  inputPlaceholder:
    "lichess.org/@/seu-usuario · chess.com/member/seu-usuario · link da partida · seu usuário",
  searching: "Buscando…",
  searchGames: "Buscar partidas",
  noPasswordNote: "Sem senha: as duas plataformas têm API pública. Só partidas já terminadas.",
  choosePlatformAria: "Escolher plataforma",
  foundBothPlatforms: "Achei esse usuário nas duas plataformas",
  whichIsYours: "Qual é o seu?",
  loading: "Carregando…",
  savedProfilesAria: "Perfis salvos",
  yourProfiles: "Seus perfis",
  openProfileAria: (username: string, platform: string) =>
    `Abrir perfil ${username} no ${platform}`,
  removeProfileAria: (username: string) => `Remover perfil ${username}`,
  reviewedGamesAria: "Partidas revisadas",
  recentlyReviewed: "Revisadas recentemente",
  removeGameAria: (white: string, black: string) =>
    `Remover partida ${white} contra ${black}`,
  howItWorksAria: "Como funciona",
  howItWorks: [
    ["1 · Cole o link", "Do seu perfil ou de uma partida terminada, do Lichess ou do Chess.com."],
    ["2 · Escolha a partida", "Seu histórico recente aparece com resultado, abertura e rating dos dois lados."],
    ["3 · Revise com o motor", "Avaliação posição a posição, erros marcados e o melhor lance em cada momento."],
  ] as [string, string][],
  win: "Vitória",
  loss: "Derrota",
  draw: "Empate",
  resultLetter: { V: "V", E: "E", D: "D" } as Record<string, string>,
  reviewGameAria: (white: string, black: string) =>
    `Revisar partida ${white} contra ${black}`,
  analyzed: "analisada",
  movesCount: (n: number) => `${n} lances`,
  back: "Voltar",
  profile: "Perfil",
  refresh: "Atualizar",
  gamesCount: (n: number) => `${n} partidas`,
  careerRecord: (win: number, draw: number, loss: number) =>
    `No total: ${win} vitórias · ${draw} empates · ${loss} derrotas`,
  recentSummaryAria: "Resumo das partidas recentes",
  lastGames: (n: number) => `Últimas ${n} partidas`,
  pointsPercent: (n: number) => `${n}% dos pontos`,
  mostPlayedOpenings: "Aberturas mais jogadas",
  noOpening: "Sem abertura identificada nessas partidas.",
  gameHistoryAria: "Histórico de partidas",
  recentGames: "Partidas recentes",
  filterByPaceAria: "Filtrar por ritmo",
  all: "Todas",
  noGamesFound:
    "Nenhuma partida padrão encontrada nesse perfil ainda. Jogue uma partida e toque em Atualizar.",
  tapGameToReview: "Toque numa partida para revisar lance a lance com o motor.",
  you: "você",
  white: "Brancas",
  black: "Pretas",
  promoteTo: "Promover para:",
  promoteToAria: (piece: string) => `Promover para ${piece}`,
  promotionPieces: { q: "Dama", r: "Torre", b: "Bispo", n: "Cavalo" } as Record<string, string>,
  moveNavAria: "Navegação dos lances",
  start: "Início",
  previousMove: "Lance anterior",
  pause: "Pausar",
  playGame: "Reproduzir partida",
  nextMove: "Próximo lance",
  end: "Fim",
  flipBoard: "Virar tabuleiro",
  exploringVariation: (moves: string) => `Explorando variação (${moves || "posição inicial"})`,
  moveOf: (ply: number, total: number) => `Lance ${ply} de ${total}`,
  drawHint:
    "Botão direito + arrastar desenha seta · clique direito marca a casa · clique esquerdo limpa · Shift/Alt mudam o tom",
  engineAnalysisAria: "Análise do motor",
  stockfishEngine: "Motor Stockfish",
  bestMoveArrow: "Seta do melhor lance",
  analysisProgressAria: "Progresso da análise",
  analyzingPositions: (done: number, total: number) =>
    `Analisando posições… ${done} de ${total}. Você já pode navegar pelos lances.`,
  continueAnalysis: "Continuar análise",
  estimatedAccuracy: "precisão estimada",
  moveDetailAria: "Detalhe do lance",
  exploringVariationTitle: "Explorando variação",
  exploreHint:
    "Toque numa peça e depois na casa de destino. O motor avalia cada posição da variação.",
  evaluation: "Avaliação:",
  calculating: "calculando…",
  best: "melhor:",
  engineLine: "Linha do motor:",
  playBestMove: "Jogar melhor lance",
  undoMove: "Voltar lance",
  exitExplore: "Sair da exploração",
  initialPosition: "Posição inicial",
  initialPositionHint:
    "Avance pelos lances para ver a avaliação de cada posição. A barra ao lado do tabuleiro mostra quem está melhor: parte clara = brancas.",
  evaluationLabel: "avaliação",
  clockRemaining: (clock: string) => `${clock} restantes`,
  enginePreferred: "O motor preferia",
  line: "linha:",
  gameOver: "Fim de partida:",
  exploreFromHere: "Explorar a partir daqui",
  turningPointsAria: "Momentos decisivos",
  turningPoints: "Momentos decisivos",
  lostWinChance: (name: string, pct: number) =>
    `${name} perdeu ${pct}% de chance de vitória`,
  bestWas: (san: string) => `melhor era ${san}`,
  gameMovesAria: "Lances da partida",
  moves: "Lances",
  goToMoveAria: (label: string) => `Ir para o lance ${label}`,
  yourNoteAria: "Sua anotação",
  whatILearned: "O que aprendi nesta partida",
  notePlaceholder: "Ex.: entreguei o bispo no lance 18 por não ver o garfo de cavalo…",
  saved: "Salvo",
  saveNote: "Salvar anotação",
  pgnCopied: "PGN copiado",
  copyPgn: "Copiar PGN",
  copyPgnFailed: "Não consegui copiar o PGN neste aparelho.",
  evalBarAria: (label: string) => `Avaliação ${label}`,
  evalGraphAria: "Gráfico da avaliação ao longo da partida. Toque para ir a um lance.",
  evalGraphCaption:
    "Chance de vitória das brancas ao longo da partida · pontos marcados = capivaradas",
  boardAria:
    "Tabuleiro de xadrez. Segure o botão direito e arraste para desenhar uma seta; clique direito marca uma casa; clique esquerdo limpa os desenhos.",
  pieceNames: {
    k: "rei",
    q: "dama",
    r: "torre",
    b: "bispo",
    n: "cavalo",
    p: "peão",
  } as Record<string, string>,
  piece: "peça",
  whitePiece: "branco",
  blackPiece: "preto",
  categories: {
    best: "Melhor lance",
    excellent: "Excelente",
    good: "Bom",
    inaccuracy: "Imprecisão",
    mistake: "Erro",
    blunder: "Capivarada",
  } as Record<string, string>,
  timeClasses: {
    ultraBullet: "Ultra-bullet",
    bullet: "Bullet",
    blitz: "Blitz",
    rapid: "Rápidas",
    classical: "Clássicas",
    correspondence: "Correspondência",
    daily: "Diárias",
    chess960: "Chess960",
  } as Record<string, string>,
  terminations: {
    mate: "Xeque-mate",
    resign: "Desistência",
    timeout: "Tempo esgotado",
    stalemate: "Afogamento (empate)",
    draw: "Empate",
  } as Record<string, string>,
  errors: {
    generic: "Algo deu errado. Tente de novo.",
    invalidData: "Dados inválidos.",
    invalidPlatform: "Plataforma inválida.",
    invalidMoves: "Lances inválidos.",
    unknownAction: "Ação desconhecida.",
    lichessDown: "O Lichess não respondeu agora. Tente de novo em instantes.",
    lichessGamesFailed: "Não consegui buscar as partidas no Lichess agora.",
    lichessGameNotFound: "Não achei essa partida no Lichess. Confira o link.",
    gameInProgress:
      "Essa partida ainda está em andamento. A revisão só funciona depois que ela termina.",
    gameNoMoves: "Essa partida não tem lances para revisar (cancelada ou variante não suportada).",
    chesscomDown: "O Chess.com não respondeu agora. Tente de novo em instantes.",
    chesscomGamesFailed: "Não consegui buscar as partidas no Chess.com agora.",
    chesscomGameNotFound: "Não achei essa partida no Chess.com. Confira o link.",
    chesscomMovesFailed:
      "Achei a partida, mas não consegui baixar os lances dela. Cole o link do seu perfil e escolha a partida no histórico.",
    pgnNoMoves: "Não encontrei lances nesse PGN. Confira o texto colado.",
    pgnInvalidMoves: "Os lances desse PGN não são válidos.",
    engineNoAnswer: "O motor não respondeu para essa posição.",
    emptyInput: "Cole um link, um usuário ou um PGN para começar.",
    invalidLink: "Esse link não parece válido. Confira e tente de novo.",
    unknownLichessLink: "Não reconheci esse link do Lichess. Use o link do perfil ou da partida.",
    unknownChesscomLink:
      "Não reconheci esse link do Chess.com. Use o link do perfil ou da partida.",
    unknownInput:
      "Não entendi a entrada. Cole o link do perfil/partida do Lichess ou Chess.com, seu usuário, ou um PGN.",
    userNotFoundPlatform: (username: string, platform: string) =>
      `Não achei o usuário "${username}" no ${platform}.`,
    userNotFoundAnywhere: (username: string) =>
      `Não achei "${username}" nem no Lichess nem no Chess.com. Confira o usuário ou cole o link do perfil.`,
    userNotFound: "Não achei esse usuário.",
    invalidPosition: "Posição inválida.",
    gameNotStored: "Partida não encontrada neste navegador.",
    enginePartial:
      "O motor não respondeu para algumas posições. Toque em Continuar análise para tentar de novo.",
  },
};

export type Dict = typeof pt;

const en: Dict = {
  siteTitle: "Chess Review",
  language: "Language",
  genericError: "Something went wrong. Please try again.",
  pastePrompt: "Paste a profile or game link, your username, or a PGN.",
  homeTitle: "Review a game",
  homeSubtitle:
    "Paste the link to your Lichess or Chess.com profile or game and see, move by move, where the advantage slipped away — with the Stockfish engine pointing out the best move in every position.",
  inputLabel: "Link, username or PGN",
  inputPlaceholder:
    "lichess.org/@/your-username · chess.com/member/your-username · game link · your username",
  searching: "Searching…",
  searchGames: "Find games",
  noPasswordNote: "No password needed: both platforms have a public API. Finished games only.",
  choosePlatformAria: "Choose platform",
  foundBothPlatforms: "I found that username on both platforms",
  whichIsYours: "Which one is yours?",
  loading: "Loading…",
  savedProfilesAria: "Saved profiles",
  yourProfiles: "Your profiles",
  openProfileAria: (username, platform) => `Open ${username}'s profile on ${platform}`,
  removeProfileAria: (username) => `Remove profile ${username}`,
  reviewedGamesAria: "Reviewed games",
  recentlyReviewed: "Recently reviewed",
  removeGameAria: (white, black) => `Remove game ${white} vs ${black}`,
  howItWorksAria: "How it works",
  howItWorks: [
    ["1 · Paste the link", "To your profile or a finished game, from Lichess or Chess.com."],
    ["2 · Pick a game", "Your recent history shows the result, opening and both ratings."],
    ["3 · Review with the engine", "Position-by-position evaluation, mistakes flagged and the best move at every turn."],
  ],
  win: "Win",
  loss: "Loss",
  draw: "Draw",
  resultLetter: { V: "W", E: "D", D: "L" },
  reviewGameAria: (white, black) => `Review game ${white} vs ${black}`,
  analyzed: "analyzed",
  movesCount: (n) => `${n} moves`,
  back: "Back",
  profile: "Profile",
  refresh: "Refresh",
  gamesCount: (n) => `${n} games`,
  careerRecord: (win, draw, loss) => `All time: ${win} wins · ${draw} draws · ${loss} losses`,
  recentSummaryAria: "Recent games summary",
  lastGames: (n) => `Last ${n} games`,
  pointsPercent: (n) => `${n}% of the points`,
  mostPlayedOpenings: "Most played openings",
  noOpening: "No opening identified in these games.",
  gameHistoryAria: "Game history",
  recentGames: "Recent games",
  filterByPaceAria: "Filter by time control",
  all: "All",
  noGamesFound:
    "No standard games found on this profile yet. Play a game and tap Refresh.",
  tapGameToReview: "Tap a game to review it move by move with the engine.",
  you: "you",
  white: "White",
  black: "Black",
  promoteTo: "Promote to:",
  promoteToAria: (piece) => `Promote to ${piece}`,
  promotionPieces: { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" },
  moveNavAria: "Move navigation",
  start: "Start",
  previousMove: "Previous move",
  pause: "Pause",
  playGame: "Play through the game",
  nextMove: "Next move",
  end: "End",
  flipBoard: "Flip board",
  exploringVariation: (moves) => `Exploring variation (${moves || "starting position"})`,
  moveOf: (ply, total) => `Move ${ply} of ${total}`,
  drawHint:
    "Right-click + drag draws an arrow · right-click marks a square · left-click clears · Shift/Alt change the shade",
  engineAnalysisAria: "Engine analysis",
  stockfishEngine: "Stockfish engine",
  bestMoveArrow: "Best-move arrow",
  analysisProgressAria: "Analysis progress",
  analyzingPositions: (done, total) =>
    `Analyzing positions… ${done} of ${total}. You can already navigate the moves.`,
  continueAnalysis: "Continue analysis",
  estimatedAccuracy: "estimated accuracy",
  moveDetailAria: "Move detail",
  exploringVariationTitle: "Exploring variation",
  exploreHint:
    "Tap a piece, then its destination square. The engine evaluates every position in the variation.",
  evaluation: "Evaluation:",
  calculating: "calculating…",
  best: "best:",
  engineLine: "Engine line:",
  playBestMove: "Play best move",
  undoMove: "Take back move",
  exitExplore: "Exit exploration",
  initialPosition: "Starting position",
  initialPositionHint:
    "Step through the moves to see the evaluation of each position. The bar beside the board shows who is better: the light part is White.",
  evaluationLabel: "evaluation",
  clockRemaining: (clock) => `${clock} left`,
  enginePreferred: "The engine preferred",
  line: "line:",
  gameOver: "Game over:",
  exploreFromHere: "Explore from here",
  turningPointsAria: "Turning points",
  turningPoints: "Turning points",
  lostWinChance: (name, pct) => `${name} lost ${pct}% win chance`,
  bestWas: (san) => `best was ${san}`,
  gameMovesAria: "Game moves",
  moves: "Moves",
  goToMoveAria: (label) => `Go to move ${label}`,
  yourNoteAria: "Your note",
  whatILearned: "What I learned from this game",
  notePlaceholder: "E.g.: I gave away the bishop on move 18 because I missed the knight fork…",
  saved: "Saved",
  saveNote: "Save note",
  pgnCopied: "PGN copied",
  copyPgn: "Copy PGN",
  copyPgnFailed: "Couldn't copy the PGN on this device.",
  evalBarAria: (label) => `Evaluation ${label}`,
  evalGraphAria: "Evaluation graph over the game. Tap to jump to a move.",
  evalGraphCaption: "White's win chance over the game · marked points = blunders",
  boardAria:
    "Chess board. Hold the right mouse button and drag to draw an arrow; right-click marks a square; left-click clears the drawings.",
  pieceNames: {
    k: "king",
    q: "queen",
    r: "rook",
    b: "bishop",
    n: "knight",
    p: "pawn",
  },
  piece: "piece",
  whitePiece: "white",
  blackPiece: "black",
  categories: {
    best: "Best move",
    excellent: "Excellent",
    good: "Good",
    inaccuracy: "Inaccuracy",
    mistake: "Mistake",
    blunder: "Blunder",
  },
  timeClasses: {
    ultraBullet: "UltraBullet",
    bullet: "Bullet",
    blitz: "Blitz",
    rapid: "Rapid",
    classical: "Classical",
    correspondence: "Correspondence",
    daily: "Daily",
    chess960: "Chess960",
  },
  terminations: {
    mate: "Checkmate",
    resign: "Resignation",
    timeout: "Time out",
    stalemate: "Stalemate (draw)",
    draw: "Draw",
  },
  errors: {
    generic: "Something went wrong. Please try again.",
    invalidData: "Invalid data.",
    invalidPlatform: "Invalid platform.",
    invalidMoves: "Invalid moves.",
    unknownAction: "Unknown action.",
    lichessDown: "Lichess didn't respond just now. Please try again in a moment.",
    lichessGamesFailed: "Couldn't fetch the games from Lichess right now.",
    lichessGameNotFound: "Couldn't find that game on Lichess. Please check the link.",
    gameInProgress: "That game is still in progress. Review only works once it has finished.",
    gameNoMoves: "That game has no moves to review (cancelled or unsupported variant).",
    chesscomDown: "Chess.com didn't respond just now. Please try again in a moment.",
    chesscomGamesFailed: "Couldn't fetch the games from Chess.com right now.",
    chesscomGameNotFound: "Couldn't find that game on Chess.com. Please check the link.",
    chesscomMovesFailed:
      "I found the game but couldn't download its moves. Paste your profile link and pick the game from your history.",
    pgnNoMoves: "No moves found in that PGN. Please check the pasted text.",
    pgnInvalidMoves: "The moves in that PGN are not valid.",
    engineNoAnswer: "The engine didn't respond for that position.",
    emptyInput: "Paste a link, a username or a PGN to get started.",
    invalidLink: "That link doesn't look valid. Please check it and try again.",
    unknownLichessLink: "I didn't recognize that Lichess link. Use a profile or game link.",
    unknownChesscomLink: "I didn't recognize that Chess.com link. Use a profile or game link.",
    unknownInput:
      "I didn't understand that input. Paste a Lichess or Chess.com profile/game link, your username, or a PGN.",
    userNotFoundPlatform: (username, platform) =>
      `Couldn't find the user "${username}" on ${platform}.`,
    userNotFoundAnywhere: (username) =>
      `Couldn't find "${username}" on Lichess or Chess.com. Check the username or paste your profile link.`,
    userNotFound: "Couldn't find that user.",
    invalidPosition: "Invalid position.",
    gameNotStored: "Game not found in this browser.",
    enginePartial:
      "The engine didn't respond for some positions. Tap Continue analysis to try again.",
  },
};

export const DICTS: Record<Lang, Dict> = { pt, en };

// Server errors travel as "err:<key>" or "err:<key>|<param>|<param>" so the
// client can render them in the selected language.
export function translateError(message: string, lang: Lang): string {
  const dict = DICTS[lang].errors as Record<string, unknown>;
  if (!message.startsWith("err:")) return message;
  const [key = "", ...params] = message.slice(4).split("|");
  const entry = dict[key];
  if (typeof entry === "function") {
    return (entry as (...args: string[]) => string)(...params);
  }
  if (typeof entry === "string") return entry;
  return DICTS[lang].genericError;
}

// Termination values stored by older versions were Portuguese labels; map
// them (and the current language-neutral codes) to the selected language.
// Anything else (e.g. Chess.com's own Termination header) is shown as-is.
const LEGACY_TERMINATIONS: Record<string, string> = {
  "Xeque-mate": "mate",
  "Desistência": "resign",
  "Tempo esgotado": "timeout",
  "Afogamento (empate)": "stalemate",
  Empate: "draw",
};

export function translateTermination(value: string | null, lang: Lang): string | null {
  if (!value) return null;
  const code = LEGACY_TERMINATIONS[value] ?? value;
  return DICTS[lang].terminations[code] ?? value;
}

// Fallback player names stored by the server ("Brancas"/"Pretas").
export function translatePlayerName(name: string, lang: Lang): string {
  if (name === "Brancas") return DICTS[lang].white;
  if (name === "Pretas") return DICTS[lang].black;
  return name;
}
