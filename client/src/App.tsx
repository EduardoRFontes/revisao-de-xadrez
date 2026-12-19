import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { Chess } from "chess.js";
import {
ArrowLeft,
Check,
ChevronLeft,
ChevronRight,
ChevronsLeft,
ChevronsRight,
Clock,
Copy,
Cpu,
ExternalLink,
FlaskConical,
Loader2,
Pause,
Play,
RefreshCw,
Repeat,
Search,
Swords,
Trash2,
Trophy,
Undo2,
X,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import { Board } from "./Board";
import { PIECE_IMAGES } from "./pieces";
import {
CATEGORY_META,
TIME_CLASS_PT,
accuracyFor,
buildGame,
capturedPieces,
formatClock,
formatDate,
formatEval,
pvToSanPt,
resultForUser,
reviewMoves,
sanPt,
uciToSan,
winPercentWhite,
type Category,
type Evaluation,
type GameFull,
type GameSummary,
type Profile,
} from "./chess-utils";

const FIELDS = actionFields<typeof Actions>();

type View =
  | { name: "home" }
  | { name: "profile"; profile: Profile; games: GameSummary[] }
  | { name: "review"; game: GameFull };

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : "Algo deu errado. Tente de novo.";
}

export function App() {
  const queryClient = useQueryClient();
  const [view, setView] = useState<View>({ name: "home" });
  const [lastProfile, setLastProfile] = useState<{
    profile: Profile;
    games: GameSummary[];
  } | null>(null);
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState("");
  const [candidates, setCandidates] = useState<
    { platform: "lichess" | "chesscom"; username: string; displayName: string; title: string | null; topRating: number | null; topFormat: string | null }[]
  >([]);

  const home = useQuery({ queryKey: ["home"], queryFn: () => api.getHome({}) });
  const invalidateHome = () => queryClient.invalidateQueries({ queryKey: ["home"] });

  const resolve = useMutation({
    mutationFn: (value: string) => api.resolveInput({ input: value }),
    onSuccess: (data) => {
      setCandidates([]);
      setInputError("");
      if (data.kind === "profile" && data.profile) {
        const profileData = { profile: data.profile, games: data.games };
        setLastProfile(profileData);
        setView({ name: "profile", ...profileData });
        setInput("");
      } else if (data.kind === "game" && data.game) {
        setView({ name: "review", game: data.game });
        setInput("");
      } else if (data.kind === "choose") {
        setCandidates(data.candidates);
      }
      invalidateHome();
    },
    onError: (e) => setInputError(errorMessage(e)),
  });

  const fetchProfile = useMutation({
    mutationFn: (args: { platform: "lichess" | "chesscom"; username: string }) =>
      api.fetchProfile(args),
    onSuccess: (data) => {
      setCandidates([]);
      setInputError("");
      setLastProfile(data);
      setView({ name: "profile", ...data });
      invalidateHome();
    },
    onError: (e) => setInputError(errorMessage(e)),
  });

  const openGame = useMutation({
    mutationFn: (id: number) => api.openGame({ id }),
    onSuccess: (data) => {
      setView({ name: "review", game: data.game });
      invalidateHome();
    },
    onError: (e) => setInputError(errorMessage(e)),
  });

  const removeProfile = useMutation({
    mutationFn: (id: number) => api.removeProfile({ id }),
    onSuccess: invalidateHome,
    onError: (e) => setInputError(errorMessage(e)),
  });
  const removeGame = useMutation({
    mutationFn: (id: number) => api.removeGame({ id }),
    onSuccess: invalidateHome,
    onError: (e) => setInputError(errorMessage(e)),
  });

  const submit = () => {
    if (!input.trim()) {
      setInputError("Cole um link de perfil ou partida, seu usuário, ou um PGN.");
      return;
    }
    setInputError("");
    resolve.mutate(input.trim());
  };

  return (
    <div className="min-h-dvh-safe bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-6xl px-4 pb-safe-or-28 pt-4">
        {view.name === "home" && (
          <HomeView
            input={input}
            setInput={setInput}
            inputError={inputError}
            onSubmit={submit}
            busy={resolve.isPending || fetchProfile.isPending}
            candidates={candidates}
            onChoose={(c) => fetchProfile.mutate({ platform: c.platform, username: c.username })}
            profiles={home.data?.profiles ?? []}
            recentGames={home.data?.recentGames ?? []}
            loading={home.isPending}
            onOpenProfile={(p) => fetchProfile.mutate({ platform: p.platform, username: p.username })}
            onRemoveProfile={(id) => removeProfile.mutate(id)}
            onOpenGame={(id) => openGame.mutate(id)}
            onRemoveGame={(id) => removeGame.mutate(id)}
            openingGame={openGame.isPending}
          />
        )}
        {view.name === "profile" && (
          <ProfileView
            profile={view.profile}
            games={view.games}
            onBack={() => setView({ name: "home" })}
            onRefresh={() =>
              fetchProfile.mutate({ platform: view.profile.platform, username: view.profile.username })
            }
            refreshing={fetchProfile.isPending}
            onOpenGame={(id) => openGame.mutate(id)}
            openingGame={openGame.isPending}
          />
        )}
        {view.name === "review" && (
          <ReviewView
            key={view.game.id}
            game={view.game}
            onBack={() =>
              lastProfile
                ? setView({ name: "profile", ...lastProfile })
                : setView({ name: "home" })
            }
          />
        )}
      </main>
    </div>
  );
}

// ---------------- Tela inicial ----------------

function HomeView(props: {
  input: string;
  setInput: (v: string) => void;
  inputError: string;
  onSubmit: () => void;
  busy: boolean;
  candidates: { platform: "lichess" | "chesscom"; username: string; displayName: string; title: string | null; topRating: number | null; topFormat: string | null }[];
  onChoose: (c: { platform: "lichess" | "chesscom"; username: string }) => void;
  profiles: Profile[];
  recentGames: GameSummary[];
  loading: boolean;
  onOpenProfile: (p: Profile) => void;
  onRemoveProfile: (id: number) => void;
  onOpenGame: (id: number) => void;
  onRemoveGame: (id: number) => void;
  openingGame: boolean;
}) {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="pb-5 pt-3 text-center">
        <p className="flex justify-center" aria-hidden>
          <img src={PIECE_IMAGES.w.n} alt="" className="h-14 w-14" />
        </p>
        <h1 className="font-display text-3xl font-bold">Revisar partida</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-[var(--dim)]">
          Cole o link do seu perfil ou de uma partida do Lichess ou do Chess.com e veja,
          lance a lance, onde a vantagem escapou — com o motor Stockfish apontando o
          melhor lance em cada posição.
        </p>
      </div>

      <form
        className="rounded-2xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]"
        onSubmit={(e) => {
          e.preventDefault();
          props.onSubmit();
        }}
      >
        <label htmlFor="entrada" className="text-sm font-semibold">
          Link, usuário ou PGN
        </label>
        <textarea
          {...FIELDS.resolveInput.input}
          id="entrada"
          value={props.input}
          onChange={(e) => props.setInput(e.target.value)}
          rows={2}
          placeholder="lichess.org/@/seu-usuario · chess.com/member/seu-usuario · link da partida · seu usuário"
          className="mt-2 w-full resize-y rounded-xl bg-[var(--bg)] px-3 py-2.5 text-base ring-1 ring-[var(--border)] outline-none focus:ring-2 focus:ring-[var(--accent)]"
        />
        {props.inputError && (
          <p role="alert" className="mt-2 text-sm font-medium font-bold underline decoration-2 underline-offset-2">
            {props.inputError}
          </p>
        )}
        <button
          type="submit"
          disabled={props.busy}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-base font-bold text-[var(--on-accent)] disabled:opacity-60"
        >
          {props.busy ? <Loader2 className="animate-spin" size={20} /> : <Search size={20} />}
          {props.busy ? "Buscando…" : "Buscar partidas"}
        </button>
        <p className="mt-2 text-center text-xs text-[var(--dim)]">
          Sem senha: as duas plataformas têm API pública. Só partidas já terminadas.
        </p>
      </form>

      {props.candidates.length > 0 && (
        <section className="mt-4 rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label="Escolher plataforma">
          <h2 className="font-display text-lg font-bold">Achei esse usuário nas duas plataformas</h2>
          <p className="text-sm text-[var(--dim)]">Qual é o seu?</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {props.candidates.map((c) => (
              <button
                key={c.platform}
                type="button"
                onClick={() => props.onChoose(c)}
                disabled={props.busy}
                className="rounded-xl bg-[var(--bg)] p-3 text-left ring-1 ring-[var(--border)] disabled:opacity-60"
              >
                <span className="text-xs font-bold uppercase tracking-wide text-[var(--accent)]">
                  {c.platform === "lichess" ? "Lichess" : "Chess.com"}
                </span>
                <span className="block text-base font-semibold">
                  {c.title ? `${c.title} ` : ""}
                  {c.displayName}
                </span>
                <span className="text-sm text-[var(--dim)]">
                  @{c.username}
                  {c.topRating
                    ? ` · ${TIME_CLASS_PT[c.topFormat ?? ""] ?? c.topFormat} ${c.topRating}`
                    : ""}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {props.loading && <p className="py-8 text-center text-sm text-[var(--dim)]">Carregando…</p>}

      {props.profiles.length > 0 && (
        <section className="mt-8" aria-label="Perfis salvos">
          <h2 className="font-display text-xl font-bold">Seus perfis</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {props.profiles.map((p) => (
              <div
                key={p.id}
                className="relative rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]"
              >
                <button
                  type="button"
                  onClick={() => props.onOpenProfile(p)}
                  disabled={props.busy}
                  className="block w-full text-left disabled:opacity-60"
                  aria-label={`Abrir perfil ${p.username} no ${p.platform === "lichess" ? "Lichess" : "Chess.com"}`}
                >
                  <span className="text-xs font-bold uppercase tracking-wide text-[var(--accent)]">
                    {p.platform === "lichess" ? "Lichess" : "Chess.com"}
                  </span>
                  <span className="block truncate text-lg font-bold">
                    {p.title ? `${p.title} ` : ""}
                    {p.displayName}
                  </span>
                  <span className="text-sm text-[var(--dim)]">@{p.username}</span>
                  {p.ratings.length > 0 && (
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      {p.ratings.slice(0, 4).map((r) => (
                        <span
                          key={r.format}
                          className="rounded-full bg-[var(--surface-alt)] px-2 py-0.5 text-xs font-semibold"
                        >
                          {TIME_CLASS_PT[r.format] ?? r.format} {r.rating}
                        </span>
                      ))}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  aria-label={`Remover perfil ${p.username}`}
                  onClick={() => props.onRemoveProfile(p.id)}
                  className="absolute right-2 top-2 rounded-full p-2 text-[var(--dim)]"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {props.recentGames.length > 0 && (
        <section className="mt-8" aria-label="Partidas revisadas">
          <h2 className="font-display text-xl font-bold">Revisadas recentemente</h2>
          <div className="mt-3 divide-y divide-[var(--border)] rounded-2xl bg-[var(--surface)] ring-1 ring-[var(--border)]">
            {props.recentGames.map((g) => (
              <div key={g.id} className="relative">
                <GameRow game={g} onOpen={() => props.onOpenGame(g.id)} disabled={props.openingGame} />
                <button
                  type="button"
                  aria-label={`Remover partida ${g.white} contra ${g.black}`}
                  onClick={() => props.onRemoveGame(g.id)}
                  className="absolute right-2 top-2 rounded-full p-2 text-[var(--dim)]"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {props.profiles.length === 0 && props.recentGames.length === 0 && !props.loading && (
        <section className="mt-8 grid gap-3 text-sm sm:grid-cols-3" aria-label="Como funciona">
          {[
            ["1 · Cole o link", "Do seu perfil ou de uma partida terminada, do Lichess ou do Chess.com."],
            ["2 · Escolha a partida", "Seu histórico recente aparece com resultado, abertura e rating dos dois lados."],
            ["3 · Revise com o motor", "Avaliação posição a posição, erros marcados e o melhor lance em cada momento."],
          ].map(([title, text]) => (
            <div key={title} className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
              <h3 className="font-display text-base font-bold">{title}</h3>
              <p className="mt-1 text-[var(--dim)]">{text}</p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function ResultBadge({ game }: { game: GameSummary }) {
  const r = resultForUser(game);
  if (!r) {
    return (
      <span className="rounded-md bg-[var(--surface-alt)] px-2 py-0.5 text-xs font-bold">
        {game.result}
      </span>
    );
  }
  const styles =
    r === "V"
      ? "bg-neutral-900 text-white ring-1 ring-neutral-900 dark:bg-white dark:text-black"
      : r === "D"
        ? "bg-white text-black ring-1 ring-neutral-900 dark:bg-neutral-900 dark:text-white dark:ring-neutral-500"
        : "bg-neutral-500 text-white";
  const label = r === "V" ? "Vitória" : r === "D" ? "Derrota" : "Empate";
  return (
    <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${styles}`} title={label}>
      {r}
    </span>
  );
}

function GameRow({
  game,
  onOpen,
  disabled,
}: {
  game: GameSummary;
  onOpen: () => void;
  disabled?: boolean;
}) {
  const opponent =
    game.userColor === "white"
      ? { name: game.black, rating: game.blackRating }
      : game.userColor === "black"
        ? { name: game.white, rating: game.whiteRating }
        : null;
  const analyzed = game.analyzedCount >= game.totalPositions && game.totalPositions > 1;
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={disabled}
      className="block w-full px-4 py-3 pr-10 text-left disabled:opacity-60"
      aria-label={`Revisar partida ${game.white} contra ${game.black}`}
    >
      <span className="flex items-center gap-2">
        <ResultBadge game={game} />
        <span className="min-w-0 flex-1 truncate font-semibold">
          {opponent ? (
            <>
              <span
                aria-hidden
                className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-full ring-1 ring-neutral-500 ${
                  game.userColor === "white" ? "bg-white" : "bg-neutral-900"
                }`}
              />
              vs {opponent.name}
              {opponent.rating ? (
                <span className="font-normal text-[var(--dim)]"> ({opponent.rating})</span>
              ) : null}
            </>
          ) : (
            <>
              {game.white}
              {game.whiteRating ? ` (${game.whiteRating})` : ""} × {game.black}
              {game.blackRating ? ` (${game.blackRating})` : ""}
            </>
          )}
        </span>
        {analyzed && (
          <span className="flex items-center gap-1 text-xs font-semibold text-[var(--text)]">
            <Cpu size={14} /> analisada
          </span>
        )}
      </span>
      <span className="mt-1 block truncate text-sm text-[var(--dim)]">
        {[
          game.timeClass ? (TIME_CLASS_PT[game.timeClass] ?? game.timeClass) : null,
          game.timeControl,
          game.opening ? `${game.eco ? `${game.eco} · ` : ""}${game.opening}` : game.eco,
          `${Math.ceil(game.moves.length / 2)} lances`,
          formatDate(game.playedAt),
          game.platform === "lichess" ? "Lichess" : game.platform === "chesscom" ? "Chess.com" : "PGN",
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </button>
  );
}

// ---------------- Perfil ----------------

function ProfileView(props: {
  profile: Profile;
  games: GameSummary[];
  onBack: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  onOpenGame: (id: number) => void;
  openingGame: boolean;
}) {
  const { profile, games } = props;
  const [filter, setFilter] = useState<string>("all");

  const stats = useMemo(() => {
    let v = 0;
    let e = 0;
    let d = 0;
    const openings = new Map<string, { count: number; points: number }>();
    for (const g of games) {
      const r = resultForUser(g);
      if (r === "V") v++;
      else if (r === "E") e++;
      else if (r === "D") d++;
      if (g.opening && r) {
        const cur = openings.get(g.opening) ?? { count: 0, points: 0 };
        cur.count++;
        cur.points += r === "V" ? 1 : r === "E" ? 0.5 : 0;
        openings.set(g.opening, cur);
      }
    }
    const topOpenings = [...openings.entries()]
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 5);
    return { v, e, d, topOpenings };
  }, [games]);

  const timeClasses = useMemo(
    () => [...new Set(games.map((g) => g.timeClass).filter((t): t is string => Boolean(t)))],
    [games],
  );
  const visible = filter === "all" ? games : games.filter((g) => g.timeClass === filter);
  const total = stats.v + stats.e + stats.d;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={props.onBack}
          className="flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-2 text-sm font-semibold ring-1 ring-[var(--border)]"
        >
          <ArrowLeft size={16} /> Voltar
        </button>
        <div className="flex-1" />
        <a
          href={profile.url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-2 text-sm font-semibold ring-1 ring-[var(--border)]"
        >
          Perfil <ExternalLink size={14} />
        </a>
        <button
          type="button"
          onClick={props.onRefresh}
          disabled={props.refreshing}
          className="flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-2 text-sm font-semibold ring-1 ring-[var(--border)] disabled:opacity-60"
        >
          <RefreshCw size={15} className={props.refreshing ? "animate-spin" : ""} /> Atualizar
        </button>
      </div>

      <header className="mt-4 rounded-2xl bg-[var(--surface)] p-5 ring-1 ring-[var(--border)]">
        <p className="text-xs font-bold uppercase tracking-wide text-[var(--accent)]">
          {profile.platform === "lichess" ? "Lichess" : "Chess.com"}
        </p>
        <h1 className="font-display text-3xl font-bold">
          {profile.title ? `${profile.title} ` : ""}
          {profile.displayName}
        </h1>
        <p className="text-sm text-[var(--dim)]">@{profile.username}</p>
        {profile.ratings.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {profile.ratings.map((r) => (
              <div key={r.format} className="rounded-xl bg-[var(--surface-alt)] px-3 py-2 text-center">
                <span className="block font-display text-xl font-bold leading-none">{r.rating}</span>
                <span className="text-xs text-[var(--dim)]">
                  {TIME_CLASS_PT[r.format] ?? r.format}
                  {r.games ? ` · ${r.games} partidas` : ""}
                </span>
              </div>
            ))}
          </div>
        )}
        {profile.record && (
          <p className="mt-3 text-sm text-[var(--dim)]">
            No total: {profile.record.win} vitórias · {profile.record.draw} empates ·{" "}
            {profile.record.loss} derrotas
          </p>
        )}
      </header>

      {total > 0 && (
        <section className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="Resumo das partidas recentes">
          <div className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <Trophy size={18} /> Últimas {total} partidas
            </h2>
            <div className="mt-3 flex h-4 overflow-hidden rounded-full" aria-hidden>
              <span className="bg-neutral-900 dark:bg-neutral-100" style={{ width: `${(stats.v / total) * 100}%` }} />
              <span className="bg-neutral-500" style={{ width: `${(stats.e / total) * 100}%` }} />
              <span className="bg-neutral-300 dark:bg-neutral-600" style={{ width: `${(stats.d / total) * 100}%` }} />
            </div>
            <p className="mt-2 text-sm">
              <strong className="text-[var(--text)]">{stats.v}V</strong> ·{" "}
              {stats.e}E · <strong className="underline decoration-2 underline-offset-2">{stats.d}D</strong>
              {" · "}
              {Math.round(((stats.v + stats.e / 2) / total) * 100)}% dos pontos
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <Swords size={18} /> Aberturas mais jogadas
            </h2>
            {stats.topOpenings.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--dim)]">Sem abertura identificada nessas partidas.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {stats.topOpenings.map(([name, s]) => (
                  <li key={name} className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate">{name}</span>
                    <span className="text-[var(--dim)]">
                      {s.count}× · {Math.round((s.points / s.count) * 100)}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      <section className="mt-6" aria-label="Histórico de partidas">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-bold">Partidas recentes</h2>
          <div className="flex-1" />
          {timeClasses.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por ritmo">
              {["all", ...timeClasses].map((tc) => (
                <button
                  key={tc}
                  type="button"
                  onClick={() => setFilter(tc)}
                  aria-pressed={filter === tc}
                  className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ring-[var(--border)] ${
                    filter === tc
                      ? "bg-[var(--accent)] text-[var(--on-accent)]"
                      : "bg-[var(--surface)]"
                  }`}
                >
                  {tc === "all" ? "Todas" : (TIME_CLASS_PT[tc] ?? tc)}
                </button>
              ))}
            </div>
          )}
        </div>
        {visible.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-[var(--surface)] p-5 text-sm text-[var(--dim)] ring-1 ring-[var(--border)]">
            Nenhuma partida padrão encontrada nesse perfil ainda. Jogue uma partida e toque em
            Atualizar.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-[var(--border)] rounded-2xl bg-[var(--surface)] ring-1 ring-[var(--border)]">
            {visible.map((g) => (
              <GameRow key={g.id} game={g} onOpen={() => props.onOpenGame(g.id)} disabled={props.openingGame} />
            ))}
          </div>
        )}
        <p className="mt-2 text-xs text-[var(--dim)]">
          Toque numa partida para revisar lance a lance com o motor.
        </p>
      </section>
    </div>
  );
}

// ---------------- Revisão da partida ----------------

interface ExploreState {
  fens: string[];
  sans: string[];
  evaluation: Evaluation | null;
  loading: boolean;
}

function ReviewView({ game, onBack }: { game: GameFull; onBack: () => void }) {
  const { fens, infos } = useMemo(() => buildGame(game.moves), [game.moves]);
  const totalPlies = infos.length;
  const [ply, setPly] = useState(0);
  const [orientation, setOrientation] = useState<"white" | "black">(
    game.userColor === "black" ? "black" : "white",
  );
  const [evals, setEvals] = useState<(Evaluation | null)[]>(game.evals);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [showBest, setShowBest] = useState(true);
  const [explore, setExplore] = useState<ExploreState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null);
  const [note, setNote] = useState(game.note);
  const [noteSaved, setNoteSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const runningRef = useRef(false);
  const cancelledRef = useRef(false);
  const moveListRef = useRef<HTMLDivElement>(null);

  const reviews = useMemo(() => reviewMoves(infos, fens, evals), [infos, fens, evals]);
  const analyzedCount = evals.filter((e) => e !== null).length;
  const analysisDone = analyzedCount >= totalPlies + 1;

  const runAnalysis = useCallback(
    async (initial: (Evaluation | null)[]) => {
      if (runningRef.current) return;
      runningRef.current = true;
      setAnalyzing(true);
      setAnalyzeError("");
      let current = [...initial];
      try {
        for (;;) {
          if (cancelledRef.current) break;
          const firstMissing = current.findIndex((e) => e === null);
          if (firstMissing === -1) break;
          const result = await api.analyzeChunk({
            gameId: game.id,
            fromPly: firstMissing,
            count: 12,
          });
          let progressed = false;
          for (const item of result.evals) {
            if (item.evaluation && !current[item.ply]) {
              current[item.ply] = item.evaluation;
              progressed = true;
            }
          }
          current = [...current];
          setEvals(current);
          if (!progressed) {
            setAnalyzeError(
              "O motor não respondeu para algumas posições. Toque em Continuar análise para tentar de novo.",
            );
            break;
          }
        }
      } catch (e) {
        setAnalyzeError(errorMessage(e));
      } finally {
        runningRef.current = false;
        setAnalyzing(false);
      }
    },
    [game.id],
  );

  useEffect(() => {
    cancelledRef.current = false;
    if (game.evals.some((e) => e === null)) {
      void runAnalysis(game.evals);
    }
    return () => {
      cancelledRef.current = true;
    };
    // roda uma vez por partida (key no pai)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id]);

  useEffect(() => {
    if (!playing) return;
    if (ply >= totalPlies) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setPly((p) => Math.min(totalPlies, p + 1)), 900);
    return () => clearTimeout(t);
  }, [playing, ply, totalPlies]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setPly((p) => Math.min(totalPlies, p + 1));
      else if (e.key === "ArrowLeft") setPly((p) => Math.max(0, p - 1));
      else if (e.key === "Home") setPly(0);
      else if (e.key === "End") setPly(totalPlies);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [totalPlies]);

  useEffect(() => {
    const container = moveListRef.current;
    if (!container || ply === 0) return;
    const el = container.querySelector<HTMLElement>(`[data-ply="${ply - 1}"]`);
    if (el) {
      container.scrollTo({
        top: el.offsetTop - container.clientHeight / 2,
        behavior: "smooth",
      });
    }
  }, [ply]);

  const exploreFen = explore ? explore.fens[explore.fens.length - 1] : null;
  const boardFen = exploreFen ?? fens[ply] ?? fens[0] ?? "";
  const currentEval = explore ? explore.evaluation : (evals[ply] ?? null);
  const lastInfo = ply > 0 ? infos[ply - 1] : null;
  const lastReview = ply > 0 ? reviews[ply - 1] : null;

  const checkSquare = useMemo(() => {
    try {
      const chess = new Chess(boardFen);
      if (!chess.inCheck()) return null;
      const turn = chess.turn();
      for (const row of chess.board()) {
        for (const sq of row) {
          if (sq && sq.type === "k" && sq.color === turn) return sq.square;
        }
      }
    } catch {
      return null;
    }
    return null;
  }, [boardFen]);

  const legalTargets = useMemo(() => {
    if (!explore || !selected || !exploreFen) return [];
    try {
      const chess = new Chess(exploreFen);
      return chess
        .moves({ square: selected as never, verbose: true })
        .map((m) => ({ square: m.to, capture: Boolean(m.captured) }));
    } catch {
      return [];
    }
  }, [explore, selected, exploreFen]);

  const applyExploreMove = useCallback(
    async (from: string, to: string, promotion?: string) => {
      if (!explore || !exploreFen) return;
      const chess = new Chess(exploreFen);
      let move;
      try {
        move = chess.move({ from, to, promotion });
      } catch {
        return;
      }
      const nextFen = chess.fen();
      setSelected(null);
      setPendingPromotion(null);
      setExplore({
        fens: [...explore.fens, nextFen],
        sans: [...explore.sans, move.san],
        evaluation: null,
        loading: true,
      });
      try {
        const { evaluation } = await api.evalPosition({ fen: nextFen });
        setExplore((prev) =>
          prev && prev.fens[prev.fens.length - 1] === nextFen
            ? { ...prev, evaluation, loading: false }
            : prev,
        );
      } catch {
        setExplore((prev) => (prev ? { ...prev, loading: false } : prev));
      }
    },
    [explore, exploreFen],
  );

  const onSquareClick = (square: string) => {
    if (!explore || !exploreFen) return;
    const chess = new Chess(exploreFen);
    if (selected) {
      const targets = chess.moves({ square: selected as never, verbose: true });
      const target = targets.find((m) => m.to === square);
      if (target) {
        if (target.promotion) {
          setPendingPromotion({ from: selected, to: square });
          return;
        }
        void applyExploreMove(selected, square);
        return;
      }
    }
    const piece = chess.get(square as never);
    if (piece && piece.color === chess.turn()) setSelected(square);
    else setSelected(null);
  };

  const startExplore = async () => {
    const fen = fens[ply] ?? "";
    setSelected(null);
    setExplore({ fens: [fen], sans: [], evaluation: evals[ply] ?? null, loading: !evals[ply] });
    if (!evals[ply]) {
      try {
        const { evaluation } = await api.evalPosition({ fen });
        setExplore((prev) => (prev ? { ...prev, evaluation, loading: false } : prev));
      } catch {
        setExplore((prev) => (prev ? { ...prev, loading: false } : prev));
      }
    }
  };

  // Seta do melhor lance: na revisão, a alternativa ao lance jogado (se foi
  // impreciso ou pior); senão, o melhor lance da posição atual.
  const bestArrow = useMemo(() => {
    if (!showBest) return null;
    const uciToArrow = (uci: string | null | undefined) =>
      uci && uci.length >= 4 ? { from: uci.slice(0, 2), to: uci.slice(2, 4) } : null;
    if (explore) return uciToArrow(explore.evaluation?.best);
    if (
      lastReview?.category &&
      ["inaccuracy", "mistake", "blunder"].includes(lastReview.category) &&
      !lastReview.isBest
    ) {
      return uciToArrow(evals[ply - 1]?.best);
    }
    return uciToArrow(evals[ply]?.best);
  }, [showBest, explore, lastReview, evals, ply]);

  const badge =
    !explore && lastInfo && lastReview?.category
      ? {
          square: lastInfo.to,
          symbol: CATEGORY_META[lastReview.category].symbol,
          color: CATEGORY_META[lastReview.category].color,
          fg: CATEGORY_META[lastReview.category].fg,
        }
      : null;

  const captured = capturedPieces(boardFen);
  const topColor = orientation === "white" ? "black" : "white";
  const bottomColor = orientation;
  const playerBar = (color: "white" | "black") => {
    const name = color === "white" ? game.white : game.black;
    const rating = color === "white" ? game.whiteRating : game.blackRating;
    const pieces = color === "white" ? captured.byWhite : captured.byBlack;
    const advantage =
      color === "white" && captured.diff > 0
        ? `+${captured.diff}`
        : color === "black" && captured.diff < 0
          ? `+${-captured.diff}`
          : "";
    const isUser = game.userColor === color;
    return (
      <div className="flex min-h-8 items-center gap-2 px-1 py-1">
        <span
          aria-hidden
          className={`h-3 w-3 shrink-0 rounded-full ring-1 ring-neutral-500 ${
            color === "white" ? "bg-white" : "bg-neutral-900"
          }`}
        />
        <span className="min-w-0 truncate font-semibold">
          {name}
          {rating ? <span className="font-normal text-[var(--dim)]"> ({rating})</span> : null}
          {isUser ? <span className="ml-1 text-xs font-bold text-[var(--accent)]">você</span> : null}
        </span>
        <span aria-hidden className="flex min-w-0 items-center overflow-hidden">
          {pieces.map((p, i) => (
            <img
              key={i}
              src={PIECE_IMAGES[color === "white" ? "b" : "w"][p]}
              alt=""
              className="-ml-1.5 h-6 w-6 shrink-0 first:ml-0"
            />
          ))}
        </span>
        {advantage && <span className="text-sm font-bold">{advantage}</span>}
      </div>
    );
  };

  const saveNote = useMutation({
    mutationFn: () => api.saveNote({ gameId: game.id, note }),
    onSuccess: () => setNoteSaved(true),
    onError: (e) => setAnalyzeError(errorMessage(e)),
  });

  const copyPgn = async () => {
    const pgn =
      game.pgn ??
      `[White "${game.white}"]\n[Black "${game.black}"]\n[Result "${game.result}"]\n\n` +
        infos
          .map((info, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${info.san}` : info.san))
          .join(" ") +
        ` ${game.result}`;
    try {
      await navigator.clipboard.writeText(pgn);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setAnalyzeError("Não consegui copiar o PGN neste aparelho.");
    }
  };

  const accuracyWhite = accuracyFor(reviews, infos, "w");
  const accuracyBlack = accuracyFor(reviews, infos, "b");
  const counts = (color: "w" | "b") => {
    const map = new Map<Category, number>();
    reviews.forEach((r, i) => {
      if (infos[i]?.color === color && r.category) {
        map.set(r.category, (map.get(r.category) ?? 0) + 1);
      }
    });
    return map;
  };
  const turningPoints = reviews
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.winLoss !== null && r.winLoss >= 8)
    .sort((a, b) => (b.r.winLoss ?? 0) - (a.r.winLoss ?? 0))
    .slice(0, 5);

  const moveLabel = (i: number) => {
    const info = infos[i];
    if (!info) return "";
    return `${Math.floor(i / 2) + 1}${info.color === "w" ? "." : "…"} ${sanPt(info.san)}`;
  };

  return (
    <div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-2 text-sm font-semibold ring-1 ring-[var(--border)]"
        >
          <ArrowLeft size={16} /> Voltar
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-sm font-semibold">
            {game.white} × {game.black} · {game.result}
          </p>
          <p className="truncate text-xs text-[var(--dim)]">
            {[
              game.timeClass ? (TIME_CLASS_PT[game.timeClass] ?? game.timeClass) : null,
              game.timeControl,
              game.opening ? `${game.eco ? `${game.eco} · ` : ""}${game.opening}` : game.eco,
              formatDate(game.playedAt),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {game.url && (
          <a
            href={game.url}
            target="_blank"
            rel="noreferrer"
            aria-label="Abrir partida na plataforma"
            className="rounded-full bg-[var(--surface)] p-2.5 ring-1 ring-[var(--border)]"
          >
            <ExternalLink size={16} />
          </a>
        )}
      </div>

      <div className="mt-3 grid items-start gap-5 lg:grid-cols-[minmax(0,600px)_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-4">
          {playerBar(topColor)}
          <div className="flex gap-2">
            <EvalBar evaluation={currentEval} orientation={orientation} />
            <div className="min-w-0 flex-1">
              <Board
                fen={boardFen}
                orientation={orientation}
                lastMove={
                  explore
                    ? null
                    : lastInfo
                      ? { from: lastInfo.from, to: lastInfo.to }
                      : null
                }
                selected={selected}
                legalTargets={legalTargets}
                bestArrow={bestArrow}
                badge={badge}
                checkSquare={checkSquare}
                onSquareClick={onSquareClick}
              />
            </div>
          </div>
          {playerBar(bottomColor)}

          {pendingPromotion && (
            <div className="mt-2 flex items-center gap-2 rounded-xl bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
              <span className="text-sm font-semibold">Promover para:</span>
              {(
                [
                  ["q", "Dama"],
                  ["r", "Torre"],
                  ["b", "Bispo"],
                  ["n", "Cavalo"],
                ] as const
              ).map(([piece, label]) => (
                <button
                  key={piece}
                  type="button"
                  aria-label={`Promover para ${label}`}
                  onClick={() =>
                    void applyExploreMove(pendingPromotion.from, pendingPromotion.to, piece)
                  }
                  className="flex items-center gap-1 rounded-lg bg-[var(--surface-alt)] px-2.5 py-1.5 text-sm font-semibold"
                >
                  <img
                    src={
                      PIECE_IMAGES[pendingPromotion.to.endsWith("8") ? "w" : "b"][piece]
                    }
                    alt=""
                    aria-hidden
                    className="h-7 w-7"
                  />
                  {label}
                </button>
              ))}
            </div>
          )}

          <div className="mt-2 flex items-center justify-center gap-1.5" role="group" aria-label="Navegação dos lances">
            <NavButton label="Início" onClick={() => setPly(0)} disabled={ply === 0 || Boolean(explore)}>
              <ChevronsLeft size={20} />
            </NavButton>
            <NavButton label="Lance anterior" onClick={() => setPly((p) => Math.max(0, p - 1))} disabled={ply === 0 || Boolean(explore)}>
              <ChevronLeft size={20} />
            </NavButton>
            <NavButton
              label={playing ? "Pausar" : "Reproduzir partida"}
              onClick={() => {
                if (ply >= totalPlies) setPly(0);
                setPlaying((v) => !v);
              }}
              disabled={Boolean(explore)}
            >
              {playing ? <Pause size={20} /> : <Play size={20} />}
            </NavButton>
            <NavButton label="Próximo lance" onClick={() => setPly((p) => Math.min(totalPlies, p + 1))} disabled={ply >= totalPlies || Boolean(explore)}>
              <ChevronRight size={20} />
            </NavButton>
            <NavButton label="Fim" onClick={() => setPly(totalPlies)} disabled={ply >= totalPlies || Boolean(explore)}>
              <ChevronsRight size={20} />
            </NavButton>
            <NavButton
              label="Virar tabuleiro"
              onClick={() => setOrientation((o) => (o === "white" ? "black" : "white"))}
            >
              <Repeat size={18} />
            </NavButton>
          </div>
          <p className="mt-1 text-center text-xs text-[var(--dim)]">
            {explore
              ? `Explorando variação (${explore.sans.map(sanPt).join(" ") || "posição inicial"})`
              : `Lance ${ply} de ${totalPlies}`}
          </p>
          <p className="mt-0.5 hidden text-center text-xs text-[var(--dim)] sm:block">
            Botão direito + arrastar desenha seta · clique direito marca a casa ·
            clique esquerdo limpa · Shift/Alt mudam o tom
          </p>
        </div>

        <div className="min-w-0 space-y-4">
          {/* Estado da análise */}
          <section className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label="Análise do motor">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                <Cpu size={18} /> Motor Stockfish
              </h2>
              <div className="flex-1" />
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={showBest}
                  onChange={(e) => setShowBest(e.target.checked)}
                  className="h-5 w-5 accent-[var(--accent)]"
                />
                Seta do melhor lance
              </label>
            </div>
            {analyzing || !analysisDone ? (
              <div className="mt-3">
                <div className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-alt)]" role="progressbar" aria-valuenow={analyzedCount} aria-valuemax={totalPlies + 1} aria-label="Progresso da análise">
                  <div
                    className="h-full bg-[var(--accent)] transition-all"
                    style={{ width: `${((analyzedCount / (totalPlies + 1)) * 100).toFixed(1)}%` }}
                  />
                </div>
                <p className="mt-2 flex items-center gap-2 text-sm text-[var(--dim)]">
                  {analyzing && <Loader2 size={15} className="animate-spin" />}
                  Analisando posições… {analyzedCount} de {totalPlies + 1}. Você já pode navegar
                  pelos lances.
                </p>
                {!analyzing && (
                  <button
                    type="button"
                    onClick={() => void runAnalysis(evals)}
                    className="mt-2 rounded-xl bg-[var(--accent)] px-4 py-2 font-bold text-[var(--on-accent)]"
                  >
                    Continuar análise
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3 text-center">
                {(
                  [
                    ["Brancas", game.white, accuracyWhite, counts("w")],
                    ["Pretas", game.black, accuracyBlack, counts("b")],
                  ] as const
                ).map(([label, name, acc, map]) => (
                  <div key={label} className="rounded-xl bg-[var(--surface-alt)] p-3">
                    <p className="truncate text-xs font-bold uppercase tracking-wide text-[var(--dim)]">
                      {label} · {name}
                    </p>
                    <p className="font-display text-3xl font-bold">
                      {acc !== null ? `${acc.toFixed(1).replace(".", ",")}%` : "—"}
                    </p>
                    <p className="text-xs text-[var(--dim)]">precisão estimada</p>
                    <p className="mt-2 flex flex-wrap justify-center gap-1 text-xs font-semibold">
                      {(Object.keys(CATEGORY_META) as Category[])
                        .filter((c) => (map.get(c) ?? 0) > 0)
                        .map((c) => (
                          <span
                            key={c}
                            className="rounded-full px-2 py-0.5 ring-1 ring-neutral-500"
                            style={{ backgroundColor: CATEGORY_META[c].color, color: CATEGORY_META[c].fg }}
                            title={CATEGORY_META[c].label}
                          >
                            {CATEGORY_META[c].symbol} {map.get(c)}
                          </span>
                        ))}
                    </p>
                  </div>
                ))}
              </div>
            )}
            {analyzeError && (
              <p role="alert" className="mt-2 text-sm font-medium font-bold underline decoration-2 underline-offset-2">
                {analyzeError}
              </p>
            )}
            <EvalGraph evals={evals} ply={ply} reviews={reviews} onSelect={setPly} />
          </section>

          {/* Lance atual / exploração */}
          <section className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label="Detalhe do lance">
            {explore ? (
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                  <FlaskConical size={18} /> Explorando variação
                </h2>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  Toque numa peça e depois na casa de destino. O motor avalia cada posição da
                  variação.
                </p>
                <p className="mt-2 text-base">
                  Avaliação:{" "}
                  <strong>
                    {explore.loading ? "calculando…" : formatEval(explore.evaluation)}
                  </strong>
                  {explore.evaluation?.best && exploreFen && (
                    <>
                      {" · melhor: "}
                      <strong>
                        {sanPt(uciToSan(exploreFen, explore.evaluation.best) ?? "")}
                      </strong>
                    </>
                  )}
                </p>
                {explore.evaluation && exploreFen && explore.evaluation.pv.length > 1 && (
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    Linha do motor: {pvToSanPt(exploreFen, explore.evaluation.pv).join(" ")}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {explore.evaluation?.best && (
                    <button
                      type="button"
                      onClick={() => {
                        const best = explore.evaluation?.best;
                        if (best) {
                          void applyExploreMove(
                            best.slice(0, 2),
                            best.slice(2, 4),
                            best.length > 4 ? best[4] : undefined,
                          );
                        }
                      }}
                      className="rounded-xl bg-[var(--accent)] px-3 py-2 text-sm font-bold text-[var(--on-accent)]"
                    >
                      Jogar melhor lance
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={explore.sans.length === 0}
                    onClick={() => {
                      const fensBack = explore.fens.slice(0, -1);
                      const fenBack = fensBack[fensBack.length - 1] ?? "";
                      setExplore({
                        fens: fensBack,
                        sans: explore.sans.slice(0, -1),
                        evaluation: null,
                        loading: true,
                      });
                      void api
                        .evalPosition({ fen: fenBack })
                        .then(({ evaluation }) =>
                          setExplore((prev) =>
                            prev ? { ...prev, evaluation, loading: false } : prev,
                          ),
                        )
                        .catch(() =>
                          setExplore((prev) => (prev ? { ...prev, loading: false } : prev)),
                        );
                    }}
                    className="flex items-center gap-1 rounded-xl bg-[var(--surface-alt)] px-3 py-2 text-sm font-semibold disabled:opacity-50"
                  >
                    <Undo2 size={15} /> Voltar lance
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExplore(null);
                      setSelected(null);
                    }}
                    className="flex items-center gap-1 rounded-xl bg-[var(--surface-alt)] px-3 py-2 text-sm font-semibold"
                  >
                    <X size={15} /> Sair da exploração
                  </button>
                </div>
              </div>
            ) : ply === 0 ? (
              <div>
                <h2 className="font-display text-lg font-bold">Posição inicial</h2>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  Avance pelos lances para ver a avaliação de cada posição. A barra ao lado do
                  tabuleiro mostra quem está melhor: parte clara = brancas.
                </p>
                <ExploreButton onClick={() => void startExplore()} />
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-bold">{moveLabel(ply - 1)}</h2>
                  {lastReview?.category && (
                    <span
                      className="rounded-full px-2.5 py-0.5 text-sm font-bold ring-1 ring-neutral-500"
                      style={{ backgroundColor: CATEGORY_META[lastReview.category].color, color: CATEGORY_META[lastReview.category].fg }}
                    >
                      {CATEGORY_META[lastReview.category].symbol}{" "}
                      {CATEGORY_META[lastReview.category].label}
                    </span>
                  )}
                  <span className="text-sm text-[var(--dim)]">
                    avaliação {formatEval(evals[ply] ?? null)}
                    {game.clocks?.[ply - 1] !== undefined && (
                      <>
                        {" · "}
                        <Clock size={13} className="inline" />{" "}
                        {formatClock(game.clocks[ply - 1] ?? 0)} restantes
                      </>
                    )}
                  </span>
                </div>
                {lastReview &&
                  !lastReview.isBest &&
                  lastReview.bestSan &&
                  lastReview.category &&
                  ["inaccuracy", "mistake", "blunder"].includes(lastReview.category) && (
                    <p className="mt-2 text-sm">
                      O motor preferia <strong>{sanPt(lastReview.bestSan)}</strong>
                      {evals[ply - 1] && fens[ply - 1] && (
                        <span className="text-[var(--dim)]">
                          {" "}
                          — linha: {pvToSanPt(fens[ply - 1] ?? "", evals[ply - 1]?.pv ?? []).join(" ")}
                        </span>
                      )}
                    </p>
                  )}
                {ply >= totalPlies && (
                  <p className="mt-2 rounded-xl bg-[var(--surface-alt)] px-3 py-2 text-sm font-semibold">
                    Fim de partida: {game.result}
                    {game.termination ? ` · ${game.termination}` : ""}
                  </p>
                )}
                <ExploreButton onClick={() => void startExplore()} />
              </div>
            )}
          </section>

          {/* Momentos decisivos */}
          {analysisDone && turningPoints.length > 0 && (
            <section className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label="Momentos decisivos">
              <h2 className="font-display text-lg font-bold">Momentos decisivos</h2>
              <ul className="mt-2 divide-y divide-[var(--border)]">
                {turningPoints.map(({ r, i }) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => setPly(i + 1)}
                      className="flex w-full items-center gap-2 py-2 text-left text-sm"
                    >
                      <span
                        className="rounded-full px-2 py-0.5 text-xs font-bold ring-1 ring-neutral-500"
                        style={{
                          backgroundColor: r.category ? CATEGORY_META[r.category].color : "#666",
                          color: r.category ? CATEGORY_META[r.category].fg : "#fff",
                        }}
                      >
                        {r.category ? CATEGORY_META[r.category].symbol : ""}
                      </span>
                      <span className="font-semibold">{moveLabel(i)}</span>
                      <span className="text-[var(--dim)]">
                        {infos[i]?.color === "w" ? game.white : game.black} perdeu{" "}
                        {Math.round(r.winLoss ?? 0)}% de chance de vitória
                        {r.bestSan ? ` · melhor era ${sanPt(r.bestSan)}` : ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Lista de lances */}
          <section className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label="Lances da partida">
            <h2 className="font-display text-lg font-bold">Lances</h2>
            <div ref={moveListRef} className="relative mt-2 max-h-72 overflow-y-auto pr-1">
              <ol className="grid grid-cols-[2.2rem_1fr_1fr] items-center gap-y-0.5 text-[15px]">
                {Array.from({ length: Math.ceil(totalPlies / 2) }, (_, row) => {
                  const whiteIdx = row * 2;
                  const blackIdx = row * 2 + 1;
                  const cell = (idx: number) => {
                    const info = infos[idx];
                    if (!info) return <span key={idx} />;
                    const review = reviews[idx];
                    const active = ply === idx + 1;
                    return (
                      <button
                        key={idx}
                        type="button"
                        data-ply={idx}
                        onClick={() => setPly(idx + 1)}
                        aria-current={active ? "true" : undefined}
                        aria-label={`Ir para o lance ${moveLabel(idx)}`}
                        className={`flex items-center gap-1 rounded-md px-2 py-1 text-left font-medium ${
                          active ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : ""
                        }`}
                      >
                        {sanPt(info.san)}
                        {review?.category &&
                          ["inaccuracy", "mistake", "blunder", "best"].includes(review.category) && (
                            <span
                              aria-hidden
                              className="text-xs font-bold"
                              style={{
                                color: active
                                  ? "inherit"
                                  : CATEGORY_META[review.category].color,
                              }}
                            >
                              {CATEGORY_META[review.category].symbol}
                            </span>
                          )}
                      </button>
                    );
                  };
                  return [
                    <span key={`n${row}`} className="px-1 text-sm text-[var(--dim)]">
                      {row + 1}.
                    </span>,
                    cell(whiteIdx),
                    cell(blackIdx),
                  ];
                })}
              </ol>
            </div>
          </section>

          {/* Anotação e PGN */}
          <section className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label="Sua anotação">
            <label htmlFor="anotacao" className="font-display text-lg font-bold">
              O que aprendi nesta partida
            </label>
            <textarea
              {...FIELDS.saveNote.note}
              id="anotacao"
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setNoteSaved(false);
              }}
              rows={3}
              placeholder="Ex.: entreguei o bispo no lance 18 por não ver o garfo de cavalo…"
              className="mt-2 w-full resize-y rounded-xl bg-[var(--bg)] px-3 py-2.5 ring-1 ring-[var(--border)] outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => saveNote.mutate()}
                disabled={saveNote.isPending}
                className="flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 font-bold text-[var(--on-accent)] disabled:opacity-60"
              >
                {noteSaved ? <Check size={16} /> : null}
                {noteSaved ? "Salvo" : "Salvar anotação"}
              </button>
              <button
                type="button"
                onClick={() => void copyPgn()}
                className="flex items-center gap-1.5 rounded-xl bg-[var(--surface-alt)] px-4 py-2 font-semibold"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? "PGN copiado" : "Copiar PGN"}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function NavButton(props: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      onClick={props.onClick}
      disabled={props.disabled}
      className="rounded-xl bg-[var(--surface)] p-2.5 ring-1 ring-[var(--border)] disabled:opacity-40"
    >
      {props.children}
    </button>
  );
}

function ExploreButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-3 flex items-center gap-1.5 rounded-xl bg-[var(--surface-alt)] px-3 py-2 text-sm font-semibold"
    >
      <FlaskConical size={15} /> Explorar a partir daqui
    </button>
  );
}

function EvalBar({
  evaluation,
  orientation,
}: {
  evaluation: Evaluation | null;
  orientation: "white" | "black";
}) {
  const win = winPercentWhite(evaluation);
  const whitePct = win === null ? 50 : Math.max(2, Math.min(98, win));
  const label = formatEval(evaluation);
  return (
    <div className="flex w-7 shrink-0 flex-col items-center gap-1" aria-label={`Avaliação ${label}`}>
      <div className="relative w-5 flex-1 overflow-hidden rounded-md bg-neutral-900 ring-1 ring-black/40">
        <div
          className="absolute left-0 right-0 bg-neutral-100 transition-all duration-500"
          style={
            orientation === "white"
              ? { bottom: 0, height: `${whitePct}%` }
              : { top: 0, height: `${whitePct}%` }
          }
        />
        <div className="absolute left-0 right-0 top-1/2 h-px bg-neutral-500/80" />
      </div>
      <span className="text-[11px] font-bold tabular-nums">{label}</span>
    </div>
  );
}

function EvalGraph({
  evals,
  ply,
  reviews,
  onSelect,
}: {
  evals: (Evaluation | null)[];
  ply: number;
  reviews: ReturnType<typeof reviewMoves>;
  onSelect: (ply: number) => void;
}) {
  const points = evals.map((e, i) => ({ i, win: winPercentWhite(e) }));
  const known = points.filter((p) => p.win !== null);
  if (known.length < 2) return null;
  const width = 600;
  const height = 90;
  const x = (i: number) => (i / Math.max(1, evals.length - 1)) * width;
  const y = (win: number) => height - (win / 100) * height;
  const line = known.map((p) => `${x(p.i).toFixed(1)},${y(p.win as number).toFixed(1)}`).join(" ");
  return (
    <div className="mt-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-20 w-full cursor-pointer rounded-lg bg-[var(--surface-alt)]"
        role="img"
        aria-label="Gráfico da avaliação ao longo da partida. Toque para ir a um lance."
        onClick={(e) => {
          const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const ratio = (e.clientX - rect.left) / rect.width;
          onSelect(Math.round(ratio * (evals.length - 1)));
        }}
      >
        <line x1={0} y1={height / 2} x2={width} y2={height / 2} stroke="rgba(127,127,127,.5)" strokeDasharray="4 4" />
        <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth={2.5} />
        {reviews.map((r, i) =>
          r.category === "blunder" && evals[i + 1] ? (
            <circle
              key={i}
              cx={x(i + 1)}
              cy={y(winPercentWhite(evals[i + 1] ?? null) ?? 50)}
              r={5}
              fill="var(--text)" stroke="var(--surface)" strokeWidth={1.5}
            />
          ) : null,
        )}
        <line x1={x(ply)} y1={0} x2={x(ply)} y2={height} stroke="currentColor" strokeWidth={1.5} opacity={0.6} />
      </svg>
      <p className="mt-1 text-xs text-[var(--dim)]">
        Chance de vitória das brancas ao longo da partida · pontos marcados = capivaradas
      </p>
    </div>
  );
}
