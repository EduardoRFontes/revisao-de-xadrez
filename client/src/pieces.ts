// Conjunto clássico cburnett (o mesmo do Lichess), de Colin M.L. Burnett,
// licenciado sob GFDL/BSD. SVGs copiados para assets/pieces — brancas com
// preenchimento branco e contorno preto; pretas com preenchimento preto.
import wP from "./assets/pieces/wP.svg";
import wN from "./assets/pieces/wN.svg";
import wB from "./assets/pieces/wB.svg";
import wR from "./assets/pieces/wR.svg";
import wQ from "./assets/pieces/wQ.svg";
import wK from "./assets/pieces/wK.svg";
import bP from "./assets/pieces/bP.svg";
import bN from "./assets/pieces/bN.svg";
import bB from "./assets/pieces/bB.svg";
import bR from "./assets/pieces/bR.svg";
import bQ from "./assets/pieces/bQ.svg";
import bK from "./assets/pieces/bK.svg";

export const PIECE_IMAGES: Record<"w" | "b", Record<string, string>> = {
  w: { p: wP, n: wN, b: wB, r: wR, q: wQ, k: wK },
  b: { p: bP, n: bN, b: bB, r: bR, q: bQ, k: bK },
};

export const PIECE_NAMES_PT: Record<string, string> = {
  k: "rei",
  q: "dama",
  r: "torre",
  b: "bispo",
  n: "cavalo",
  p: "peão",
};
