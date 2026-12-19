// Conjunto clássico cburnett (o mesmo do Lichess), de Colin M.L. Burnett,
// licenciado sob GFDL/BSD. SVGs em public/pieces — brancas com
// preenchimento branco e contorno preto; pretas com preenchimento preto.
export const PIECE_IMAGES: Record<"w" | "b", Record<string, string>> = {
  w: {
    p: "/pieces/wP.svg",
    n: "/pieces/wN.svg",
    b: "/pieces/wB.svg",
    r: "/pieces/wR.svg",
    q: "/pieces/wQ.svg",
    k: "/pieces/wK.svg",
  },
  b: {
    p: "/pieces/bP.svg",
    n: "/pieces/bN.svg",
    b: "/pieces/bB.svg",
    r: "/pieces/bR.svg",
    q: "/pieces/bQ.svg",
    k: "/pieces/bK.svg",
  },
};

export const PIECE_NAMES_PT: Record<string, string> = {
  k: "rei",
  q: "dama",
  r: "torre",
  b: "bispo",
  n: "cavalo",
  p: "peão",
};
