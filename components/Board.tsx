"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { PIECE_IMAGES, PIECE_NAMES_PT } from "@/lib/pieces";

const LIGHT = "#f0f0f0";
const DARK = "#9a9a9a";

export interface BoardBadge {
  square: string;
  symbol: string;
  color: string;
  fg?: string;
}

interface BoardProps {
  fen: string;
  orientation: "white" | "black";
  lastMove: { from: string; to: string } | null;
  selected: string | null;
  legalTargets: { square: string; capture: boolean }[];
  bestArrow: { from: string; to: string } | null;
  badge: BoardBadge | null;
  checkSquare: string | null;
  onSquareClick: (square: string) => void;
}

function parseFenBoard(fen: string): Map<string, { piece: string; color: "w" | "b" }> {
  const map = new Map<string, { piece: string; color: "w" | "b" }>();
  const rows = (fen.split(" ")[0] ?? "").split("/");
  rows.forEach((row, r) => {
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) {
        file += Number(ch);
      } else {
        const square = `${"abcdefgh"[file]}${8 - r}`;
        map.set(square, {
          piece: ch.toLowerCase(),
          color: ch === ch.toUpperCase() ? "w" : "b",
        });
        file += 1;
      }
    }
  });
  return map;
}

function squareCenter(square: string, orientation: "white" | "black"): { x: number; y: number } {
  const file = "abcdefgh".indexOf(square[0] ?? "a");
  const rank = Number(square[1] ?? "1");
  const col = orientation === "white" ? file : 7 - file;
  const row = orientation === "white" ? 8 - rank : rank - 1;
  return { x: col * 100 + 50, y: row * 100 + 50 };
}

// Desenhos do usuário, como no Lichess: segurar o botão direito e arrastar
// desenha uma seta; clique direito numa casa marca um círculo; repetir o
// mesmo desenho apaga; clique esquerdo limpa tudo. Shift/Alt mudam o tom
// (o site é preto e branco, então os tons substituem as cores do Lichess).
type Brush = "preto" | "branco" | "cinza" | "tracejado";

interface UserShape {
  kind: "arrow" | "circle";
  from: string;
  to: string; // igual a `from` nos círculos
  brush: Brush;
}

const BRUSH_STYLE: Record<Brush, { fill: string; outline: string; dashed?: boolean }> = {
  preto: { fill: "rgba(17,17,17,0.88)", outline: "rgba(255,255,255,0.85)" },
  branco: { fill: "rgba(255,255,255,0.92)", outline: "rgba(17,17,17,0.85)" },
  cinza: { fill: "rgba(105,105,105,0.9)", outline: "rgba(255,255,255,0.85)" },
  tracejado: { fill: "rgba(17,17,17,0.88)", outline: "rgba(255,255,255,0.85)", dashed: true },
};

function brushFromEvent(e: ReactPointerEvent): Brush {
  if (e.shiftKey && e.altKey) return "tracejado";
  if (e.shiftKey) return "branco";
  if (e.altKey) return "cinza";
  return "preto";
}

// Geometria da seta do usuário. Lance de cavalo vira seta em "L", como no
// Lichess: primeiro o trecho mais longo, depois a virada até a casa final.
function userArrowGeometry(from: string, to: string, orientation: "white" | "black") {
  const a = squareCenter(from, orientation);
  const b = squareCenter(to, orientation);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const adx = Math.abs(dx) / 100;
  const ady = Math.abs(dy) / 100;
  const isKnight = (adx === 1 && ady === 2) || (adx === 2 && ady === 1);
  const elbow = isKnight ? (adx > ady ? { x: b.x, y: a.y } : { x: a.x, y: b.y }) : null;
  const tail = elbow ?? a;
  const hx = b.x - tail.x;
  const hy = b.y - tail.y;
  const hLen = Math.hypot(hx, hy) || 1;
  const ux = hx / hLen;
  const uy = hy / hLen;
  const headBase = { x: b.x - ux * 34, y: b.y - uy * 34 };
  const start = (() => {
    const first = elbow ?? b;
    const fx = first.x - a.x;
    const fy = first.y - a.y;
    const fLen = Math.hypot(fx, fy) || 1;
    return { x: a.x + (fx / fLen) * 16, y: a.y + (fy / fLen) * 16 };
  })();
  const shaftPoints = elbow
    ? `${start.x},${start.y} ${elbow.x},${elbow.y} ${headBase.x},${headBase.y}`
    : `${start.x},${start.y} ${headBase.x},${headBase.y}`;
  const tip = { x: b.x - ux * 4, y: b.y - uy * 4 };
  const headPoints = `${tip.x},${tip.y} ${headBase.x - uy * 30},${headBase.y + ux * 30} ${headBase.x + uy * 30},${headBase.y - ux * 30}`;
  return { shaftPoints, headPoints };
}

function UserShapeSvg({
  shape,
  orientation,
  preview,
}: {
  shape: UserShape;
  orientation: "white" | "black";
  preview?: boolean;
}) {
  const style = BRUSH_STYLE[shape.brush];
  const opacity = preview ? 0.65 : 1;
  if (shape.kind === "circle") {
    const c = squareCenter(shape.from, orientation);
    return (
      <g opacity={opacity}>
        <circle cx={c.x} cy={c.y} r={41} fill="none" stroke={style.outline} strokeWidth={17} />
        <circle
          cx={c.x}
          cy={c.y}
          r={41}
          fill="none"
          stroke={style.fill}
          strokeWidth={10}
          strokeDasharray={style.dashed ? "14 10" : undefined}
        />
      </g>
    );
  }
  const geo = userArrowGeometry(shape.from, shape.to, orientation);
  return (
    <g opacity={opacity}>
      <polyline
        points={geo.shaftPoints}
        fill="none"
        stroke={style.outline}
        strokeWidth={30}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polygon points={geo.headPoints} fill={style.outline} stroke={style.outline} strokeWidth={10} strokeLinejoin="round" />
      <polyline
        points={geo.shaftPoints}
        fill="none"
        stroke={style.fill}
        strokeWidth={21}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={style.dashed ? "26 18" : undefined}
      />
      <polygon points={geo.headPoints} fill={style.fill} />
    </g>
  );
}

export function Board({
  fen,
  orientation,
  lastMove,
  selected,
  legalTargets,
  bestArrow,
  badge,
  checkSquare,
  onSquareClick,
}: BoardProps) {
  const pieces = parseFenBoard(fen);
  const files = orientation === "white" ? "abcdefgh" : "hgfedcba";
  const ranks = orientation === "white" ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const targetMap = new Map(legalTargets.map((t) => [t.square, t.capture]));

  const [shapes, setShapes] = useState<UserShape[]>([]);
  const [draft, setDraft] = useState<UserShape | null>(null);
  const drawingRef = useRef<{ from: string; brush: Brush } | null>(null);

  // Trocar de posição (navegar nos lances, explorar variação) limpa os desenhos.
  useEffect(() => {
    setShapes([]);
    setDraft(null);
    drawingRef.current = null;
  }, [fen]);

  const squareAt = (e: ReactPointerEvent<HTMLDivElement>): string => {
    const rect = e.currentTarget.getBoundingClientRect();
    const col = Math.min(7, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * 8)));
    const row = Math.min(7, Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * 8)));
    const file = orientation === "white" ? col : 7 - col;
    const rank = orientation === "white" ? 8 - row : row + 1;
    return `${"abcdefgh"[file]}${rank}`;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button === 0) {
      // Clique esquerdo limpa os desenhos (e segue para a exploração normal).
      if (shapes.length > 0) setShapes([]);
      return;
    }
    if (e.button !== 2) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const from = squareAt(e);
    const brush = brushFromEvent(e);
    drawingRef.current = { from, brush };
    setDraft({ kind: "circle", from, to: from, brush });
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drawing = drawingRef.current;
    if (!drawing) return;
    const to = squareAt(e);
    setDraft({
      kind: to === drawing.from ? "circle" : "arrow",
      from: drawing.from,
      to,
      brush: drawing.brush,
    });
  };

  const finishDrawing = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drawing = drawingRef.current;
    if (!drawing) return;
    drawingRef.current = null;
    setDraft(null);
    const to = squareAt(e);
    const shape: UserShape = {
      kind: to === drawing.from ? "circle" : "arrow",
      from: drawing.from,
      to,
      brush: drawing.brush,
    };
    setShapes((prev) => {
      const existing = prev.findIndex(
        (s) => s.kind === shape.kind && s.from === shape.from && s.to === shape.to,
      );
      if (existing === -1) return [...prev, shape];
      // Repetir o mesmo desenho apaga; com outro tom, troca o tom.
      if (prev[existing]?.brush === shape.brush) return prev.filter((_, i) => i !== existing);
      return prev.map((s, i) => (i === existing ? shape : s));
    });
  };

  const arrow = (() => {
    if (!bestArrow || bestArrow.from === bestArrow.to) return null;
    const a = squareCenter(bestArrow.from, orientation);
    const b = squareCenter(bestArrow.to, orientation);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    return {
      x1: a.x + ux * 18,
      y1: a.y + uy * 18,
      x2: b.x - ux * 30,
      y2: b.y - uy * 30,
      hx: b.x - ux * 6,
      hy: b.y - uy * 6,
      px: -uy,
      py: ux,
    };
  })();

  return (
    <div
      className="relative aspect-square w-full touch-manipulation overflow-hidden rounded-lg shadow-lg ring-1 ring-black/30 select-none [container-type:inline-size]"
      role="grid"
      aria-label="Tabuleiro de xadrez. Segure o botão direito e arraste para desenhar uma seta; clique direito marca uma casa; clique esquerdo limpa os desenhos."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishDrawing}
      onPointerCancel={() => {
        drawingRef.current = null;
        setDraft(null);
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="grid h-full w-full grid-cols-8 grid-rows-8">
        {ranks.map((rank) =>
          files.split("").map((file) => {
            const square = `${file}${rank}`;
            const isLight = ("abcdefgh".indexOf(file) + rank) % 2 === 1;
            const piece = pieces.get(square);
            const isLast = lastMove && (lastMove.from === square || lastMove.to === square);
            const isSelected = selected === square;
            const isCheck = checkSquare === square;
            const target = targetMap.get(square);
            const showFile = rank === ranks[7];
            const showRank = file === files[0];
            return (
              <button
                key={square}
                type="button"
                role="gridcell"
                aria-label={
                  piece
                    ? `${square}, ${PIECE_NAMES_PT[piece.piece] ?? "peça"} ${piece.color === "w" ? "branco" : "preto"}`
                    : square
                }
                onClick={() => onSquareClick(square)}
                className="relative flex items-center justify-center p-0"
                style={{ backgroundColor: isLight ? LIGHT : DARK, minHeight: 0 }}
              >
                {isLast && <span className="absolute inset-0 bg-black/20" />}
                {isSelected && <span className="absolute inset-0 bg-black/35 ring-4 ring-inset ring-black/60" />}
                {isCheck && (
                  <span className="absolute inset-0 bg-[radial-gradient(circle,rgba(0,0,0,0.75)_0%,rgba(0,0,0,0)_72%)]" />
                )}
                {showRank && (
                  <span
                    className="absolute left-[3%] top-[2%] text-[2.6cqw] font-semibold"
                    style={{ color: isLight ? DARK : LIGHT }}
                  >
                    {rank}
                  </span>
                )}
                {showFile && (
                  <span
                    className="absolute bottom-[2%] right-[4%] text-[2.6cqw] font-semibold"
                    style={{ color: isLight ? DARK : LIGHT }}
                  >
                    {file}
                  </span>
                )}
                {target !== undefined &&
                  (target ? (
                    <span className="absolute inset-[4%] rounded-full border-[0.9cqw] border-black/45" />
                  ) : (
                    <span className="absolute h-[26%] w-[26%] rounded-full bg-black/40" />
                  ))}
                {piece && (
                  <img
                    src={PIECE_IMAGES[piece.color][piece.piece]}
                    alt=""
                    aria-hidden
                    draggable={false}
                    className="pointer-events-none relative h-[92%] w-[92%] select-none drop-shadow-[0_2px_2px_rgba(0,0,0,0.35)]"
                  />
                )}
                {badge && badge.square === square && (
                  <span
                    aria-hidden
                    className="absolute -right-[2%] -top-[2%] z-10 flex h-[38%] min-w-[38%] items-center justify-center rounded-full px-[6%] text-[3.4cqw] font-bold shadow-md ring-2 ring-neutral-500"
                    style={{ backgroundColor: badge.color, color: badge.fg ?? "#fff" }}
                  >
                    {badge.symbol}
                  </span>
                )}
              </button>
            );
          }),
        )}
      </div>
      {arrow && (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 800 800"
          aria-hidden
        >
          <line
            x1={arrow.x1}
            y1={arrow.y1}
            x2={arrow.x2}
            y2={arrow.y2}
            stroke="rgba(17,17,17,0.65)"
            strokeWidth={26}
            strokeLinecap="round"
          />
          <polygon
            points={`${arrow.hx},${arrow.hy} ${arrow.x2 + arrow.px * 34},${arrow.y2 + arrow.py * 34} ${arrow.x2 - arrow.px * 34},${arrow.y2 - arrow.py * 34}`}
            fill="rgba(17,17,17,0.7)"
          />
        </svg>
      )}
      {(shapes.length > 0 || draft) && (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 800 800"
          aria-hidden
          data-user-shapes={shapes.length}
        >
          {shapes.map((shape) => (
            <UserShapeSvg
              key={`${shape.kind}-${shape.from}-${shape.to}`}
              shape={shape}
              orientation={orientation}
            />
          ))}
          {draft && <UserShapeSvg shape={draft} orientation={orientation} preview />}
        </svg>
      )}
    </div>
  );
}
