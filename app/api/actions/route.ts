// Stateless route handler: receives { action, args } and dispatches to the
// logic in lib/server.ts (Lichess/Chess.com public APIs and the engine).
// Persistence lives in the client's localStorage — no database.

import { NextResponse } from "next/server";
import { analyzeChunk, evalPosition, fetchProfile, resolveInput } from "@/lib/server";
import type { Platform } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

function asString(v: unknown, max: number): string {
  if (typeof v !== "string" || v.trim().length === 0 || v.length > max) {
    throw new Error("err:invalidData");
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
          throw new Error("err:invalidPlatform");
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
          throw new Error("err:invalidMoves");
        }
        const fromPly = Number(args.fromPly);
        const count = args.count === undefined ? undefined : Number(args.count);
        if (!Number.isInteger(fromPly) || fromPly < 0) throw new Error("err:invalidData");
        return NextResponse.json(await analyzeChunk({ moves, fromPly, count }));
      }
      case "evalPosition":
        return NextResponse.json(await evalPosition(asString(args.fen, 120)));
      default:
        return NextResponse.json({ error: "err:unknownAction" }, { status: 400 });
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : "err:generic";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
