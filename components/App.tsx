"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { api } from "@/lib/api";
import { Board } from "./Board";
import { PIECE_IMAGES } from "@/lib/pieces";
import {
CATEGORY_META,
accuracyFor,
buildGame,
capturedPieces,
formatClock,
formatDate,
formatEval,
pvToSan,
resultForUser,
reviewMoves,
sanFor,
uciToSan,
winPercentWhite,
type Category,
type Evaluation,
type GameFull,
type GameSummary,
type Profile,
} from "@/lib/chess-utils";
import {
DICTS,
LANG_STORAGE_KEY,
translateError,
translatePlayerName,
translateTermination,
type Dict,
type Lang,
} from "@/lib/i18n";

// Current language + dictionary, provided by App to every view.
const LangContext = createContext<{ lang: Lang; t: Dict }>({ lang: "pt", t: DICTS.pt });
function useLang() {
  return useContext(LangContext);
}
function timeClassLabel(t: Dict, format: string): string {
  return t.timeClasses[format] ?? format;
}

type View =
  | { name: "home" }
  | { name: "profile"; profile: Profile; games: GameSummary[] }
  | { name: "review"; game: GameFull };

function errorMessage(e: unknown, lang: Lang): string {
  return translateError(e instanceof Error ? e.message : "err:generic", lang);
}

export function App({ initialLang }: { initialLang: Lang | null }) {
  // Initial language comes from the server (Vercel geolocation: BR -> pt,
  // elsewhere -> en). A saved manual choice wins; without geolocation we
  // fall back to the browser language.
  const [lang, setLang] = useState<Lang>(initialLang ?? "pt");
  const t = DICTS[lang];
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(LANG_STORAGE_KEY);
    } catch {
      saved = null;
    }
    if (saved === "pt" || saved === "en") setLang(saved);
    else if (!initialLang) {
      setLang(navigator.language.toLowerCase().startsWith("pt") ? "pt" : "en");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang === "pt" ? "pt-BR" : "en";
    document.title = t.siteTitle;
  }, [lang, t.siteTitle]);
  const chooseLang = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // localStorage unavailable: language just won't persist.
    }
  };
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
    onError: (e) => setInputError(errorMessage(e, lang)),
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
    onError: (e) => setInputError(errorMessage(e, lang)),
  });

  const openGame = useMutation({
    mutationFn: (id: number) => api.openGame({ id }),
    onSuccess: (data) => {
      setView({ name: "review", game: data.game });
      invalidateHome();
    },
    onError: (e) => setInputError(errorMessage(e, lang)),
  });

  const removeProfile = useMutation({
    mutationFn: (id: number) => api.removeProfile({ id }),
    onSuccess: invalidateHome,
    onError: (e) => setInputError(errorMessage(e, lang)),
  });
  const removeGame = useMutation({
    mutationFn: (id: number) => api.removeGame({ id }),
    onSuccess: invalidateHome,
    onError: (e) => setInputError(errorMessage(e, lang)),
  });

  const submit = () => {
    if (!input.trim()) {
      setInputError(t.pastePrompt);
      return;
    }
    setInputError("");
    resolve.mutate(input.trim());
  };

  return (
    <LangContext.Provider value={{ lang, t }}>
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
      <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-4">
        <div className="flex justify-end pb-1">
          <div
            className="flex overflow-hidden rounded-full ring-1 ring-[var(--border)]"
            role="group"
            aria-label={t.language}
          >
            {(["pt", "en"] as Lang[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => chooseLang(option)}
                aria-pressed={lang === option}
                className={`px-3 py-1.5 text-sm font-bold ${
                  lang === option
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "bg-[var(--surface)] text-[var(--dim)]"
                }`}
              >
                {option.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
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
    </LangContext.Provider>
  );
}

// ---------------- Home ----------------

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
  const { lang, t } = useLang();
  return (
    <div className="mx-auto max-w-3xl">
      <div className="pb-5 pt-3 text-center">
        <p className="flex justify-center" aria-hidden>
          <img src={PIECE_IMAGES.w.n} alt="" className="h-14 w-14" />
        </p>
        <h1 className="font-display text-3xl font-bold">{t.homeTitle}</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-[var(--dim)]">
{t.homeSubtitle}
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
          {t.inputLabel}
        </label>
        <textarea
          id="entrada"
          value={props.input}
          onChange={(e) => props.setInput(e.target.value)}
          rows={2}
          placeholder={t.inputPlaceholder}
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
          {props.busy ? t.searching : t.searchGames}
        </button>
        <p className="mt-2 text-center text-xs text-[var(--dim)]">
          {t.noPasswordNote}
        </p>
      </form>

      {props.candidates.length > 0 && (
        <section className="mt-4 rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label={t.choosePlatformAria}>
          <h2 className="font-display text-lg font-bold">{t.foundBothPlatforms}</h2>
          <p className="text-sm text-[var(--dim)]">{t.whichIsYours}</p>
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
                    ? ` · ${timeClassLabel(t, c.topFormat ?? "")} ${c.topRating}`
                    : ""}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {props.loading && <p className="py-8 text-center text-sm text-[var(--dim)]">{t.loading}</p>}

      {props.profiles.length > 0 && (
        <section className="mt-8" aria-label={t.savedProfilesAria}>
          <h2 className="font-display text-xl font-bold">{t.yourProfiles}</h2>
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
                  aria-label={t.openProfileAria(p.username, p.platform === "lichess" ? "Lichess" : "Chess.com")}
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
                          {timeClassLabel(t, r.format)} {r.rating}
                        </span>
                      ))}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  aria-label={t.removeProfileAria(p.username)}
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
        <section className="mt-8" aria-label={t.reviewedGamesAria}>
          <h2 className="font-display text-xl font-bold">{t.recentlyReviewed}</h2>
          <div className="mt-3 divide-y divide-[var(--border)] rounded-2xl bg-[var(--surface)] ring-1 ring-[var(--border)]">
            {props.recentGames.map((g) => (
              <div key={g.id} className="relative">
                <GameRow game={g} onOpen={() => props.onOpenGame(g.id)} disabled={props.openingGame} />
                <button
                  type="button"
                  aria-label={t.removeGameAria(translatePlayerName(g.white, lang), translatePlayerName(g.black, lang))}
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
        <section className="mt-8 grid gap-3 text-sm sm:grid-cols-3" aria-label={t.howItWorksAria}>
          {t.howItWorks.map(([title, text]) => (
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
  const { t } = useLang();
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
  const label = r === "V" ? t.win : r === "D" ? t.loss : t.draw;
  return (
    <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${styles}`} title={label}>
      {t.resultLetter[r]}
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
  const { lang, t } = useLang();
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
      aria-label={t.reviewGameAria(translatePlayerName(game.white, lang), translatePlayerName(game.black, lang))}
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
              vs {translatePlayerName(opponent.name, lang)}
              {opponent.rating ? (
                <span className="font-normal text-[var(--dim)]"> ({opponent.rating})</span>
              ) : null}
            </>
          ) : (
            <>
              {translatePlayerName(game.white, lang)}
              {game.whiteRating ? ` (${game.whiteRating})` : ""} × {translatePlayerName(game.black, lang)}
              {game.blackRating ? ` (${game.blackRating})` : ""}
            </>
          )}
        </span>
        {analyzed && (
          <span className="flex items-center gap-1 text-xs font-semibold text-[var(--text)]">
            <Cpu size={14} /> {t.analyzed}
          </span>
        )}
      </span>
      <span className="mt-1 block truncate text-sm text-[var(--dim)]">
        {[
          game.timeClass ? timeClassLabel(t, game.timeClass) : null,
          game.timeControl,
          game.opening ? `${game.eco ? `${game.eco} · ` : ""}${game.opening}` : game.eco,
          t.movesCount(Math.ceil(game.moves.length / 2)),
          formatDate(game.playedAt, lang),
          game.platform === "lichess" ? "Lichess" : game.platform === "chesscom" ? "Chess.com" : "PGN",
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </button>
  );
}

// ---------------- Profile ----------------

function ProfileView(props: {
  profile: Profile;
  games: GameSummary[];
  onBack: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  onOpenGame: (id: number) => void;
  openingGame: boolean;
}) {
  const { lang, t } = useLang();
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
          <ArrowLeft size={16} /> {t.back}
        </button>
        <div className="flex-1" />
        <a
          href={profile.url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-2 text-sm font-semibold ring-1 ring-[var(--border)]"
        >
          {t.profile} <ExternalLink size={14} />
        </a>
        <button
          type="button"
          onClick={props.onRefresh}
          disabled={props.refreshing}
          className="flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-2 text-sm font-semibold ring-1 ring-[var(--border)] disabled:opacity-60"
        >
          <RefreshCw size={15} className={props.refreshing ? "animate-spin" : ""} /> {t.refresh}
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
                  {timeClassLabel(t, r.format)}
                  {r.games ? ` · ${t.gamesCount(r.games)}` : ""}
                </span>
              </div>
            ))}
          </div>
        )}
        {profile.record && (
          <p className="mt-3 text-sm text-[var(--dim)]">
{t.careerRecord(profile.record.win, profile.record.draw, profile.record.loss)}
          </p>
        )}
      </header>

      {total > 0 && (
        <section className="mt-4 grid gap-3 sm:grid-cols-2" aria-label={t.recentSummaryAria}>
          <div className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <Trophy size={18} /> {t.lastGames(total)}
            </h2>
            <div className="mt-3 flex h-4 overflow-hidden rounded-full" aria-hidden>
              <span className="bg-neutral-900 dark:bg-neutral-100" style={{ width: `${(stats.v / total) * 100}%` }} />
              <span className="bg-neutral-500" style={{ width: `${(stats.e / total) * 100}%` }} />
              <span className="bg-neutral-300 dark:bg-neutral-600" style={{ width: `${(stats.d / total) * 100}%` }} />
            </div>
            <p className="mt-2 text-sm">
              <strong className="text-[var(--text)]">{stats.v}{t.resultLetter.V}</strong> ·{" "}
              {stats.e}{t.resultLetter.E} · <strong className="underline decoration-2 underline-offset-2">{stats.d}{t.resultLetter.D}</strong>
              {" · "}
              {t.pointsPercent(Math.round(((stats.v + stats.e / 2) / total) * 100))}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <Swords size={18} /> {t.mostPlayedOpenings}
            </h2>
            {stats.topOpenings.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--dim)]">{t.noOpening}</p>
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

      <section className="mt-6" aria-label={t.gameHistoryAria}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-bold">{t.recentGames}</h2>
          <div className="flex-1" />
          {timeClasses.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.filterByPaceAria}>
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
                  {tc === "all" ? t.all : timeClassLabel(t, tc)}
                </button>
              ))}
            </div>
          )}
        </div>
        {visible.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-[var(--surface)] p-5 text-sm text-[var(--dim)] ring-1 ring-[var(--border)]">
{t.noGamesFound}
          </p>
        ) : (
          <div className="mt-3 divide-y divide-[var(--border)] rounded-2xl bg-[var(--surface)] ring-1 ring-[var(--border)]">
            {visible.map((g) => (
              <GameRow key={g.id} game={g} onOpen={() => props.onOpenGame(g.id)} disabled={props.openingGame} />
            ))}
          </div>
        )}
        <p className="mt-2 text-xs text-[var(--dim)]">
          {t.tapGameToReview}
        </p>
      </section>
    </div>
  );
}

// ---------------- Game review ----------------

interface ExploreState {
  fens: string[];
  sans: string[];
  evaluation: Evaluation | null;
  loading: boolean;
}

function ReviewView({ game, onBack }: { game: GameFull; onBack: () => void }) {
  const { lang, t } = useLang();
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
            moves: game.moves,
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
            setAnalyzeError(t.errors.enginePartial);
            break;
          }
        }
      } catch (e) {
        setAnalyzeError(errorMessage(e, lang));
      } finally {
        runningRef.current = false;
        setAnalyzing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game.id, lang],
  );

  useEffect(() => {
    cancelledRef.current = false;
    if (game.evals.some((e) => e === null)) {
      void runAnalysis(game.evals);
    }
    return () => {
      cancelledRef.current = true;
    };
    // runs once per game (key on the parent)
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

  // Best-move arrow: in review, the alternative to the played move (if it
  // was an inaccuracy or worse); otherwise the best move in the position.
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
    const name = translatePlayerName(color === "white" ? game.white : game.black, lang);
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
          {isUser ? <span className="ml-1 text-xs font-bold text-[var(--accent)]">{t.you}</span> : null}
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
    onError: (e) => setAnalyzeError(errorMessage(e, lang)),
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
      setAnalyzeError(t.copyPgnFailed);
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
    return `${Math.floor(i / 2) + 1}${info.color === "w" ? "." : "…"} ${sanFor(info.san, lang)}`;
  };

  return (
    <div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-2 text-sm font-semibold ring-1 ring-[var(--border)]"
        >
          <ArrowLeft size={16} /> {t.back}
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-sm font-semibold">
            {translatePlayerName(game.white, lang)} × {translatePlayerName(game.black, lang)} · {game.result}
          </p>
          <p className="truncate text-xs text-[var(--dim)]">
            {[
              game.timeClass ? timeClassLabel(t, game.timeClass) : null,
              game.timeControl,
              game.opening ? `${game.eco ? `${game.eco} · ` : ""}${game.opening}` : game.eco,
              formatDate(game.playedAt, lang),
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
            aria-label={t.profile}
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
                lang={lang}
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
              <span className="text-sm font-semibold">{t.promoteTo}</span>
              {(["q", "r", "b", "n"] as const).map((piece) => {
                const label = t.promotionPieces[piece] ?? piece;
                return (
                <button
                  key={piece}
                  type="button"
                  aria-label={t.promoteToAria(label)}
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
                );
              })}
            </div>
          )}

          <div className="mt-2 flex items-center justify-center gap-1.5" role="group" aria-label={t.moveNavAria}>
            <NavButton label={t.start} onClick={() => setPly(0)} disabled={ply === 0 || Boolean(explore)}>
              <ChevronsLeft size={20} />
            </NavButton>
            <NavButton label={t.previousMove} onClick={() => setPly((p) => Math.max(0, p - 1))} disabled={ply === 0 || Boolean(explore)}>
              <ChevronLeft size={20} />
            </NavButton>
            <NavButton
              label={playing ? t.pause : t.playGame}
              onClick={() => {
                if (ply >= totalPlies) setPly(0);
                setPlaying((v) => !v);
              }}
              disabled={Boolean(explore)}
            >
              {playing ? <Pause size={20} /> : <Play size={20} />}
            </NavButton>
            <NavButton label={t.nextMove} onClick={() => setPly((p) => Math.min(totalPlies, p + 1))} disabled={ply >= totalPlies || Boolean(explore)}>
              <ChevronRight size={20} />
            </NavButton>
            <NavButton label={t.end} onClick={() => setPly(totalPlies)} disabled={ply >= totalPlies || Boolean(explore)}>
              <ChevronsRight size={20} />
            </NavButton>
            <NavButton
              label={t.flipBoard}
              onClick={() => setOrientation((o) => (o === "white" ? "black" : "white"))}
            >
              <Repeat size={18} />
            </NavButton>
          </div>
          <p className="mt-1 text-center text-xs text-[var(--dim)]">
            {explore
              ? t.exploringVariation(explore.sans.map((san) => sanFor(san, lang)).join(" "))
              : t.moveOf(ply, totalPlies)}
          </p>
          <p className="mt-0.5 hidden text-center text-xs text-[var(--dim)] sm:block">
{t.drawHint}
          </p>
        </div>

        <div className="min-w-0 space-y-4">
          {/* Analysis state */}
          <section className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label={t.engineAnalysisAria}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                <Cpu size={18} /> {t.stockfishEngine}
              </h2>
              <div className="flex-1" />
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={showBest}
                  onChange={(e) => setShowBest(e.target.checked)}
                  className="h-5 w-5 accent-[var(--accent)]"
                />
                {t.bestMoveArrow}
              </label>
            </div>
            {analyzing || !analysisDone ? (
              <div className="mt-3">
                <div className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-alt)]" role="progressbar" aria-valuenow={analyzedCount} aria-valuemax={totalPlies + 1} aria-label={t.analysisProgressAria}>
                  <div
                    className="h-full bg-[var(--accent)] transition-all"
                    style={{ width: `${((analyzedCount / (totalPlies + 1)) * 100).toFixed(1)}%` }}
                  />
                </div>
                <p className="mt-2 flex items-center gap-2 text-sm text-[var(--dim)]">
                  {analyzing && <Loader2 size={15} className="animate-spin" />}
{t.analyzingPositions(analyzedCount, totalPlies + 1)}
                </p>
                {!analyzing && (
                  <button
                    type="button"
                    onClick={() => void runAnalysis(evals)}
                    className="mt-2 rounded-xl bg-[var(--accent)] px-4 py-2 font-bold text-[var(--on-accent)]"
                  >
                    {t.continueAnalysis}
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3 text-center">
                {(
                  [
                    [t.white, translatePlayerName(game.white, lang), accuracyWhite, counts("w")],
                    [t.black, translatePlayerName(game.black, lang), accuracyBlack, counts("b")],
                  ] as const
                ).map(([label, name, acc, map]) => (
                  <div key={label} className="rounded-xl bg-[var(--surface-alt)] p-3">
                    <p className="truncate text-xs font-bold uppercase tracking-wide text-[var(--dim)]">
                      {label} · {name}
                    </p>
                    <p className="font-display text-3xl font-bold">
                      {acc !== null ? `${acc.toFixed(1).replace(".", lang === "pt" ? "," : ".")}%` : "—"}
                    </p>
                    <p className="text-xs text-[var(--dim)]">{t.estimatedAccuracy}</p>
                    <p className="mt-2 flex flex-wrap justify-center gap-1 text-xs font-semibold">
                      {(Object.keys(CATEGORY_META) as Category[])
                        .filter((c) => (map.get(c) ?? 0) > 0)
                        .map((c) => (
                          <span
                            key={c}
                            className="rounded-full px-2 py-0.5 ring-1 ring-neutral-500"
                            style={{ backgroundColor: CATEGORY_META[c].color, color: CATEGORY_META[c].fg }}
                            title={t.categories[c]}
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

          {/* Current move / exploration */}
          <section className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label={t.moveDetailAria}>
            {explore ? (
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                  <FlaskConical size={18} /> {t.exploringVariationTitle}
                </h2>
                <p className="mt-1 text-sm text-[var(--dim)]">
{t.exploreHint}
                </p>
                <p className="mt-2 text-base">
                  {t.evaluation}{" "}
                  <strong>
                    {explore.loading ? t.calculating : formatEval(explore.evaluation, lang)}
                  </strong>
                  {explore.evaluation?.best && exploreFen && (
                    <>
                      {` · ${t.best} `}
                      <strong>
                        {sanFor(uciToSan(exploreFen, explore.evaluation.best) ?? "", lang)}
                      </strong>
                    </>
                  )}
                </p>
                {explore.evaluation && exploreFen && explore.evaluation.pv.length > 1 && (
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    {t.engineLine} {pvToSan(exploreFen, explore.evaluation.pv, lang).join(" ")}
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
                      {t.playBestMove}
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
                    <Undo2 size={15} /> {t.undoMove}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExplore(null);
                      setSelected(null);
                    }}
                    className="flex items-center gap-1 rounded-xl bg-[var(--surface-alt)] px-3 py-2 text-sm font-semibold"
                  >
                    <X size={15} /> {t.exitExplore}
                  </button>
                </div>
              </div>
            ) : ply === 0 ? (
              <div>
                <h2 className="font-display text-lg font-bold">{t.initialPosition}</h2>
                <p className="mt-1 text-sm text-[var(--dim)]">
{t.initialPositionHint}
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
                      {t.categories[lastReview.category]}
                    </span>
                  )}
                  <span className="text-sm text-[var(--dim)]">
                    {t.evaluationLabel} {formatEval(evals[ply] ?? null, lang)}
                    {game.clocks?.[ply - 1] !== undefined && (
                      <>
                        {" · "}
                        <Clock size={13} className="inline" />{" "}
                        {t.clockRemaining(formatClock(game.clocks[ply - 1] ?? 0))}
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
                      {t.enginePreferred} <strong>{sanFor(lastReview.bestSan, lang)}</strong>
                      {evals[ply - 1] && fens[ply - 1] && (
                        <span className="text-[var(--dim)]">
                          {" "}
                          — {t.line} {pvToSan(fens[ply - 1] ?? "", evals[ply - 1]?.pv ?? [], lang).join(" ")}
                        </span>
                      )}
                    </p>
                  )}
                {ply >= totalPlies && (
                  <p className="mt-2 rounded-xl bg-[var(--surface-alt)] px-3 py-2 text-sm font-semibold">
                    {t.gameOver} {game.result}
                    {game.termination ? ` · ${translateTermination(game.termination, lang)}` : ""}
                  </p>
                )}
                <ExploreButton onClick={() => void startExplore()} />
              </div>
            )}
          </section>

          {/* Turning points */}
          {analysisDone && turningPoints.length > 0 && (
            <section className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label={t.turningPointsAria}>
              <h2 className="font-display text-lg font-bold">{t.turningPoints}</h2>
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
                        {t.lostWinChance(
                          translatePlayerName(infos[i]?.color === "w" ? game.white : game.black, lang),
                          Math.round(r.winLoss ?? 0),
                        )}
                        {r.bestSan ? ` · ${t.bestWas(sanFor(r.bestSan, lang))}` : ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Move list */}
          <section className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label={t.gameMovesAria}>
            <h2 className="font-display text-lg font-bold">{t.moves}</h2>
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
                        aria-label={t.goToMoveAria(moveLabel(idx))}
                        className={`flex items-center gap-1 rounded-md px-2 py-1 text-left font-medium ${
                          active ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : ""
                        }`}
                      >
                        {sanFor(info.san, lang)}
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

          {/* Note and PGN */}
          <section className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label={t.yourNoteAria}>
            <label htmlFor="anotacao" className="font-display text-lg font-bold">
              {t.whatILearned}
            </label>
            <textarea
              id="anotacao"
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setNoteSaved(false);
              }}
              rows={3}
              placeholder={t.notePlaceholder}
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
                {noteSaved ? t.saved : t.saveNote}
              </button>
              <button
                type="button"
                onClick={() => void copyPgn()}
                className="flex items-center gap-1.5 rounded-xl bg-[var(--surface-alt)] px-4 py-2 font-semibold"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? t.pgnCopied : t.copyPgn}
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
  const { t } = useLang();
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-3 flex items-center gap-1.5 rounded-xl bg-[var(--surface-alt)] px-3 py-2 text-sm font-semibold"
    >
      <FlaskConical size={15} /> {t.exploreFromHere}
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
  const { lang, t } = useLang();
  const win = winPercentWhite(evaluation);
  const whitePct = win === null ? 50 : Math.max(2, Math.min(98, win));
  const label = formatEval(evaluation, lang);
  return (
    <div className="flex w-7 shrink-0 flex-col items-center gap-1" aria-label={t.evalBarAria(label)}>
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
  const { t } = useLang();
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
        aria-label={t.evalGraphAria}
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
              fill={CATEGORY_META.blunder.color} stroke="var(--surface)" strokeWidth={1.5}
            />
          ) : null,
        )}
        <line x1={x(ply)} y1={0} x2={x(ply)} y2={height} stroke="currentColor" strokeWidth={1.5} opacity={0.6} />
      </svg>
      <p className="mt-1 text-xs text-[var(--dim)]">
        {t.evalGraphCaption}
      </p>
    </div>
  );
}
