// Classic cburnett piece set (the same as Lichess), by Colin M.L. Burnett,
// licensed under GFDL/BSD. SVGs in public/pieces — white pieces with white
// fill and black outline; black pieces with black fill.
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

