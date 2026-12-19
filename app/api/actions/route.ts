// Route handler stateless: recebe { action, args } e despacha para a
// lógica em lib/server.ts (APIs públicas do Lichess/Chess.com e motor).
// Persistência fica no localStorage do cliente — sem banco de dados.

import { NextResponse } from "next/server";
import { analyzeChunk, evalPosition, fetchProfile, resolveInput } from "@/lib/server";
import type { Platform } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

function asString(v: unknown, max: number): string {
  if (typeof v !== "string" || v.trim().length === 0 || v.length > max) {
    throw new Error("Dados inválidos.");
  }
  return v.trim();
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      action?: string;
      args?: Record<string, unknown>;
    } | null;
    const action = body?.action;
    const args = body?.args ?? {};

    switch (action) {
      case "resolveInput":
        return NextResponse.json(await resolveInput(asString(args.input, 30000)));
      case "fetchProfile": {
        const platform = args.platform;
        if (platform !== "lichess" && platform !== "chesscom") {
          throw new Error("Plataforma inválida.");
        }
        return NextResponse.json(
          await fetchProfile(platform as Platform, asString(args.username, 60)),
        );
      }
      case "analyzeChunk": {
        const moves = args.moves;
        if (
          !Array.isArray(moves) ||
          moves.length > 600 ||
          !moves.every((m) => typeof m === "string" && m.length <= 12)
        ) {
          throw new Error("Lances inválidos.");
        }
        const fromPly = Number(args.fromPly);
        const count = args.count === undefined ? undefined : Number(args.count);
        if (!Number.isInteger(fromPly) || fromPly < 0) throw new Error("Dados inválidos.");
        return NextResponse.json(await analyzeChunk({ moves, fromPly, count }));
      }
      case "evalPosition":
        return NextResponse.json(await evalPosition(asString(args.fen, 120)));
      default:
        return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : "Algo deu errado. Tente de novo.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
