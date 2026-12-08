"use client";

import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { checkRecall, wordGameSentences } from "@/lib/claude";
import { seedOf } from "@/lib/shuffle";
import { playLevelUp, playRight, playWrong } from "@/lib/sound";
import { useLexicon } from "@/lib/store";
import type { RecallVerdict } from "@/lib/today";
import type { LexiconWord } from "@/lib/types";
import {
  BLANK,
  GAME_EVERY,
  LEVELS,
  WRITE_MAX,
  clueOf,
  gameWords,
  lettersFor,
  optionsFor,
  pointsFor,
  sentenceFor,
  spellable,
  starsFor,
  usesWord,
  writePoints,
  writeStars,
  type GameLevel,
  type GameSentences,
} from "@/lib/wordGame";
import { useWordGame } from "@/lib/wordGameStore";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";

const GOLD = "#D9C29A";
const SHAKE = { x: [0, -9, 9, -6, 6, -2, 0], transition: { duration: 0.4 } };

/* ── The meter on Deep Dive: ten ratings open a game ───────── */

export function GameMeter({ count, onPlay, compact = false }: { count: number; onPlay: () => void; compact?: boolean }) {
  // Ratings live on the device: until they've loaded, show no count rather than a wrong one.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => setLoaded(true), []);
  const n = loaded ? Math.min(GAME_EVERY, count) : 0;
  const ready = n >= GAME_EVERY;
  const bar = (
    <span aria-hidden className="flex flex-1 gap-[3px]">
      {Array.from({ length: GAME_EVERY }, (_, i) => (
        <motion.span
          key={i}
          initial={false}
          animate={{ backgroundColor: i < n ? "#B88A5E" : "#EDE4D4", scaleY: i === n - 1 ? [1, 1.6, 1] : 1 }}
          transition={{ duration: 0.35 }}
          className="h-1.5 flex-1 rounded-full"
        />
      ))}
    </span>
  );
  if (compact) {
    return ready ? null : (
      <div className="mt-2.5 flex items-center gap-2.5" aria-label={`${n} of ${GAME_EVERY} rated. The game opens at ${GAME_EVERY}.`}>
        {bar}
        <span className="shrink-0 text-[11px] text-[#8B7355]">
          {n} of {GAME_EVERY} · then the game
        </span>
      </div>
    );
  }
  return (
    <div className={`rounded-2xl border px-4 py-3.5 ${ready ? "lexy-glow border-[#B88A5E]/60 bg-[#FBF5EA]" : "border-[#EDE8E0] bg-white"}`}>
      <div className="flex items-center gap-3">
        <span aria-hidden className="font-serif text-[20px] leading-none text-[#8B6A44]">
          ♃
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8B7355]">Jupiter&apos;s game</p>
          <p className="mt-0.5 text-[13px] leading-snug text-[#4A4340]">
            {ready ? (
              <>Ten rated. Play with the ones you loved.</>
            ) : (
              <>
                Rate ten words and play with the ones you loved
                {loaded ? (
                  <>
                    : <span className="tabular-nums font-semibold">{n} of {GAME_EVERY}</span>
                  </>
                ) : null}
                .
              </>
            )}
          </p>
        </div>
        {ready && (
          <button
            type="button"
            onClick={onPlay}
            className="min-h-11 shrink-0 rounded-full bg-[#1C1917] px-5 text-sm font-semibold text-[#F5EFE0] active:scale-[0.98]"
          >
            Play
          </button>
        )}
      </div>
      {!ready && <div className="mt-3 flex">{bar}</div>}
    </div>
  );
}

/* ── The game ──────────────────────────────────────────────── */

type Stage = "lobby" | "play" | "between" | "end";

interface RoundResult {
  points: number;
  /** A slip: it counts against the level's stars. */
  miss: boolean;
  /** Send the word to the back of the level, to come round again. */
  requeue: boolean;
  /** Right first time, so the run goes on. */
  clean: boolean;
  /** Level 3: Lexy read it as a fit. */
  fit?: boolean;
}

/** Ten words rated: play with the ones they loved, while the rest try to trick them. */
export function WordGame({ ten, onClose }: { ten: LexiconWord[]; onClose: () => void }) {
  useBodyScrollLock(true);
  const finish = useWordGame((s) => s.finish);
  const [bestBefore] = useState(() => useWordGame.getState().best);
  const play = useMemo(() => gameWords(ten), [ten]);
  const byKey = useMemo(() => Object.fromEntries(play.map((w) => [w.word.toLowerCase(), w])), [play]);
  const seed = useMemo(() => seedOf(ten.map((w) => w.word).join("|")), [ten]);

  const [sentences, setSentences] = useState<Record<string, GameSentences>>({});
  const [writing, setWriting] = useState<"loading" | "ready" | "failed">(() => (play.length ? "loading" : "ready"));
  const [stage, setStage] = useState<Stage>("lobby");
  const [level, setLevel] = useState<GameLevel>(1);
  const [queue, setQueue] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [roundNo, setRoundNo] = useState(0);
  const [misses, setMisses] = useState(0);
  const [fits, setFits] = useState(0);
  const [run, setRun] = useState(0);
  const [score, setScore] = useState(0);
  const [levelScore, setLevelScore] = useState(0);
  const [stars, setStars] = useState<{ level: GameLevel; n: number }[]>([]);
  const [kept, setKept] = useState<string[]>([]);
  /** Words slipped on this level: coming round again, they score as a retry. */
  const [slipped, setSlipped] = useState<string[]>([]);
  const recorded = useRef(false);

  // Lexy writes fresh sentences while they read the lobby. If it's slow or can't, the game
  // plays from the examples they've already seen, or by meaning.
  useEffect(() => {
    if (!play.length) return;
    let live = true;
    const others = ten.filter((w) => !play.includes(w)).map((w) => w.word);
    const slow = window.setTimeout(() => live && setWriting((w) => (w === "loading" ? "failed" : w)), 12_000);
    wordGameSentences(play, others)
      .then((s) => {
        if (!live) return;
        setSentences(s);
        setWriting("ready");
      })
      .catch(() => live && setWriting("failed"))
      .finally(() => window.clearTimeout(slow));
    return () => {
      live = false;
      window.clearTimeout(slow);
    };
  }, [play, ten]);

  useEffect(() => {
    if (stage !== "end" || recorded.current) return;
    recorded.current = true;
    finish(
      ten.map((w) => w.word),
      { at: new Date().toISOString(), words: play.map((w) => w.word), score, stars: stars.map((s) => s.n) }
    );
  }, [stage, finish, ten, play, score, stars]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function roundsFor(lv: GameLevel): string[] {
    const keys = play.map((w) => w.word.toLowerCase());
    if (lv === 2) return keys.filter((k) => spellable(byKey[k].word));
    if (lv === 3) return keys.slice(0, WRITE_MAX);
    return keys;
  }

  /** The next level with something to play, after this one; null when the game is over. */
  function nextLevel(after: number): GameLevel | null {
    for (let l = after + 1; l <= 3; l++) if (roundsFor(l as GameLevel).length) return l as GameLevel;
    return null;
  }

  function startLevel(l: GameLevel) {
    const r = roundsFor(l);
    setLevel(l);
    setQueue(r);
    setTotal(r.length);
    setMisses(0);
    setFits(0);
    setRun(0);
    setLevelScore(0);
    setSlipped([]);
    setStage("play");
  }

  function done(r: RoundResult) {
    const nMisses = misses + (r.miss ? 1 : 0);
    const nFits = fits + (r.fit ? 1 : 0);
    setScore((s) => s + r.points);
    setLevelScore((s) => s + r.points);
    setRun(r.clean ? run + 1 : 0);
    setMisses(nMisses);
    setFits(nFits);
    setRoundNo((n) => n + 1);
    const [head, ...rest] = queue;
    if (r.miss && head && !slipped.includes(head)) setSlipped((s) => [...s, head]);
    const next = r.requeue && head ? [...rest, head] : rest;
    setQueue(next);
    if (next.length) return;
    setStars((s) => [...s, { level, n: level === 3 ? writeStars(nFits, total) : starsFor(nMisses) }]);
    playLevelUp();
    setStage(nextLevel(level) ? "between" : "end");
  }

  const current = queue[0] ? byKey[queue[0]] : null;
  const meta = LEVELS[level - 1];
  const doneCount = total - queue.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Jupiter's game"
      className="fixed inset-0 z-[130] flex flex-col overflow-hidden bg-[#1C1917] text-[#F5EFE0]"
      style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="pointer-events-none absolute -top-32 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-[#B88A5E]/25 blur-3xl" />
      <div className="relative flex min-h-14 items-center gap-3 px-4">
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-full px-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#8F8577] active:text-[#F5EFE0]"
        >
          {stage === "end" ? "Done" : "Leave"}
        </button>
        <p className="min-w-0 flex-1 truncate text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C9A86A]">
          {stage === "play" ? `Level ${level} · ${meta.name}` : "♃ Jupiter's game"}
        </p>
        <Score score={score} />
      </div>

      {stage === "play" && (
        <div className="relative flex gap-1 px-5" aria-label={`${doneCount} of ${total} done`}>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i < doneCount ? "bg-[#C9A86A]" : "bg-[#3D3830]"}`} />
          ))}
        </div>
      )}

      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-4">
        <div className="mx-auto w-full max-w-md">
          {stage === "lobby" && (
            <Lobby
              ten={ten}
              play={play}
              writing={writing}
              onStart={() => startLevel(nextLevel(0) ?? 1)}
              onSkip={() => {
                finish(
                  ten.map((w) => w.word),
                  { at: new Date().toISOString(), words: [], score: 0, stars: [] }
                );
                onClose();
              }}
            />
          )}

          {stage === "play" && current && (
            <>
              {run >= 2 && level < 3 && (
                <p className="mb-2 text-center text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C9A86A]">
                  {run} in a row
                </p>
              )}
              {level === 1 && (
                <SpotRound
                  key={`1-${roundNo}`}
                  w={current}
                  pool={ten}
                  sentence={sentenceFor(current, 1, sentences)}
                  seed={seed + roundNo}
                  run={run}
                  retry={slipped.includes(queue[0])}
                  onDone={done}
                />
              )}
              {level === 2 && (
                <SpellRound
                  key={`2-${roundNo}`}
                  w={current}
                  sentence={sentenceFor(current, 2, sentences)}
                  seed={seed + roundNo * 7}
                  run={run}
                  onDone={done}
                />
              )}
              {level === 3 && (
                <WriteRound key={`3-${roundNo}`} w={current} onDone={done} onKept={(w) => setKept((k) => [...k, w])} />
              )}
            </>
          )}

          {stage === "between" && (
            <Between
              level={level}
              next={nextLevel(level) ?? 3}
              stars={stars[stars.length - 1]?.n ?? 1}
              points={levelScore}
              misses={misses}
              onNext={() => startLevel(nextLevel(level) ?? 3)}
              onStop={() => setStage("end")}
            />
          )}

          {stage === "end" && (
            <End score={score} bestBefore={bestBefore} stars={stars} play={play} kept={kept} onClose={onClose} />
          )}
        </div>
      </div>
    </div>
  );
}

function Score({ score }: { score: number }) {
  return (
    <motion.span
      key={score}
      initial={{ scale: 1.25, color: "#F5EFE0" }}
      animate={{ scale: 1, color: GOLD }}
      transition={{ duration: 0.35 }}
      className="min-w-[3.5rem] text-right font-serif text-[18px] font-bold tabular-nums"
      aria-label={`Score ${score}`}
    >
      {score}
    </motion.span>
  );
}

function Stars({ n, size = 34, delay = 0 }: { n: number; size?: number; delay?: number }) {
  return (
    <div className="flex items-center justify-center gap-2" aria-label={`${n} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <motion.svg
          key={i}
          width={size}
          height={size}
          viewBox="0 0 24 24"
          initial={{ scale: 0, rotate: -40 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: delay + i * 0.18, type: "spring", stiffness: 380, damping: 16 }}
          aria-hidden
        >
          <path
            d="M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.9 6.2 20.1l1.4-6.4L2.7 9.3l6.5-.7z"
            fill={i < n ? GOLD : "transparent"}
            stroke={i < n ? GOLD : "#4A433B"}
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
        </motion.svg>
      ))}
    </div>
  );
}

/* ── Lobby ─────────────────────────────────────────────────── */

function Lobby({
  ten,
  play,
  writing,
  onStart,
  onSkip,
}: {
  ten: LexiconWord[];
  play: LexiconWord[];
  writing: "loading" | "ready" | "failed";
  onStart: () => void;
  onSkip: () => void;
}) {
  const inPlay = new Set(play.map((w) => w.word.toLowerCase()));
  if (!play.length) {
    return (
      <div className="pt-10 text-center">
        <h2 className="font-serif text-[1.7rem] font-bold italic leading-tight">None of these ten were you.</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[#B7AC9C]">
          That&apos;s useful too: Lexy has learnt what isn&apos;t you, and the next ten will be closer.
        </p>
        <button
          type="button"
          onClick={onSkip}
          className="mt-8 min-h-12 w-full rounded-full bg-[#C9A86A] text-sm font-semibold text-[#1C1917] active:scale-[0.98]"
        >
          On to the next ten
        </button>
      </div>
    );
  }
  return (
    <div>
      <h2 className="text-center font-serif text-[1.8rem] font-bold italic leading-tight">Ten rated. Game on.</h2>
      <p className="mt-3 text-center text-[15px] leading-relaxed text-[#B7AC9C]">
        You loved {play.length === 1 ? "one" : `these ${play.length}`} most, so {play.length === 1 ? "it's" : "they're"} in play. The other{" "}
        {ten.length - play.length} will try to trick you.
      </p>
      <ul className="mt-5 flex flex-wrap justify-center gap-2">
        {[...ten]
          .sort((a, b) => b.rating - a.rating)
          .map((w) => {
            const on = inPlay.has(w.word.toLowerCase());
            return (
              <li
                key={w.word}
                className={`flex items-baseline gap-1.5 rounded-full px-3 py-1.5 font-serif text-[14px] ${
                  on ? "bg-[#C9A86A] text-[#1C1917]" : "border border-[#3D3830] text-[#7C7264]"
                }`}
              >
                {w.word}
                <span className={`text-[11px] font-sans tabular-nums ${on ? "text-[#5E4626]" : "text-[#5A5246]"}`}>{w.rating.toFixed(1)}</span>
              </li>
            );
          })}
      </ul>
      <ol className="mt-7 space-y-2.5">
        {LEVELS.map((l) => (
          <li key={l.level} className="flex gap-3 rounded-xl border border-[#3D3830] bg-[#211D1A] px-4 py-3">
            <span className="mt-0.5 font-serif text-[18px] font-bold text-[#C9A86A]">{l.level}</span>
            <span>
              <span className="block text-[14px] font-semibold text-[#F5EFE0]">{l.name}</span>
              <span className="block text-[13px] leading-snug text-[#A89B86]">{l.how}</span>
            </span>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={onStart}
        disabled={writing === "loading"}
        className={`mt-7 min-h-12 w-full rounded-full bg-[#C9A86A] text-sm font-semibold text-[#1C1917] shadow-[0_6px_22px_rgba(201,168,106,0.35)] active:scale-[0.98] disabled:opacity-80 ${
          writing === "loading" ? "lexy-chase" : ""
        }`}
      >
        {writing === "loading" ? "Lexy is writing your sentences…" : "Start level 1"}
      </button>
      {writing === "failed" && (
        <p className="mt-3 text-center text-[12px] text-[#8F8577]">
          Lexy couldn&apos;t write new sentences just now, so you&apos;ll play with the ones you&apos;ve seen.
        </p>
      )}
    </div>
  );
}

/* ── A sentence with a gap ─────────────────────────────────── */

function SentenceCard({ sentence, clue, filled, ask }: { sentence: string | null; clue: string; filled: string | null; ask: string }) {
  if (!sentence) {
    return (
      <div className="rounded-2xl border border-[#3D3830] bg-[#26211D] px-5 py-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A89B86]">{ask}</p>
        <p className="mt-3 font-serif text-[20px] leading-snug text-[#F5EFE0]">{clue}</p>
        {filled && <p className="mt-3 font-serif text-[22px] font-bold italic text-[#D9C29A]">{filled}</p>}
      </div>
    );
  }
  const [before, after] = sentence.split(BLANK);
  return (
    <div className="rounded-2xl border border-[#3D3830] bg-[#26211D] px-5 py-6">
      <p className="font-serif text-[21px] leading-[1.45] text-[#F5EFE0]">
        {before}
        {filled ? (
          <motion.span
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="font-bold italic text-[#D9C29A]"
          >
            {filled}
          </motion.span>
        ) : (
          <span aria-label="blank" className="mx-0.5 inline-block w-[4.5em] translate-y-[-0.15em] border-b-2 border-[#C9A86A]" />
        )}
        {after}
      </p>
    </div>
  );
}

function Pop({ points }: { points: number | null }) {
  return (
    <AnimatePresence>
      {points != null && points > 0 && (
        <motion.p
          initial={{ opacity: 0, y: 8, scale: 0.8 }}
          animate={{ opacity: 1, y: -4, scale: 1 }}
          exit={{ opacity: 0 }}
          className="pointer-events-none mt-4 text-center font-serif text-[22px] font-bold text-[#D9C29A]"
        >
          +{points}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

/* ── Level 1: spot it ──────────────────────────────────────── */

/** A meaning set inside a sentence: no capital to start (unless it's a name or an acronym), no full stop to end. */
function inSentence(clue: string): string {
  const t = clue.trim().replace(/[.。]+$/, "");
  return /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
}

function SpotRound({
  w,
  pool,
  sentence,
  seed,
  run,
  retry,
  onDone,
}: {
  w: LexiconWord;
  pool: LexiconWord[];
  sentence: string | null;
  seed: number;
  run: number;
  /** They slipped on this word earlier in the level. */
  retry: boolean;
  onDone: (r: RoundResult) => void;
}) {
  const options = useMemo(() => optionsFor(w, pool, seed), [w, pool, seed]);
  const [picked, setPicked] = useState<string | null>(null);
  const isRight = (o: string) => o.toLowerCase() === w.word.toLowerCase();
  const right = picked != null && isRight(picked);
  const points = pointsFor(!retry, run);
  const wrongWord = picked && !right ? pool.find((p) => p.word === picked) : undefined;

  function pick(o: string) {
    if (picked) return;
    setPicked(o);
    if (isRight(o)) {
      playRight();
      window.setTimeout(() => onDone({ points, miss: false, requeue: false, clean: !retry }), 1100);
    } else {
      playWrong();
    }
  }

  return (
    <div>
      <SentenceCard sentence={sentence} clue={clueOf(w)} filled={right ? w.word : null} ask="Which of your words means" />
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        {options.map((o) => {
          const chosen = picked === o;
          return (
            <motion.button
              key={o}
              type="button"
              onClick={() => pick(o)}
              animate={chosen && !right ? SHAKE : undefined}
              disabled={picked != null && !chosen}
              className={`min-h-14 rounded-2xl border px-3 font-serif text-[17px] transition-colors ${
                chosen && right
                  ? "border-[#D9C29A] bg-[#D9C29A] font-bold text-[#1C1917]"
                  : chosen
                    ? "border-[#9A4A3A] bg-[#3A2422] text-[#E8B7A8]"
                    : "border-[#3D3830] bg-[#2A2520] text-[#F5EFE0] active:bg-[#3A332C] disabled:opacity-40"
              }`}
            >
              {o}
            </motion.button>
          );
        })}
      </div>
      <Pop points={right ? points : null} />
      {picked && !right && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-5 rounded-xl bg-[#26211D] px-4 py-3.5">
          <p className="text-[14px] leading-relaxed text-[#D8CDBD]">
            <span className="font-serif font-bold italic text-[#F5EFE0]">{picked}</span>
            {wrongWord ? ` means ${inSentence(clueOf(wrongWord))}.` : " isn't the one."} This one will come round again.
          </p>
          <button
            type="button"
            onClick={() => onDone({ points: 0, miss: true, requeue: true, clean: false })}
            className="mt-3 min-h-11 w-full rounded-full border border-[#C9A86A]/60 text-sm font-semibold text-[#D9C29A] active:scale-[0.98]"
          >
            Got it
          </button>
        </motion.div>
      )}
    </div>
  );
}

/* ── Level 2: spell it ─────────────────────────────────────── */

function SpellRound({
  w,
  sentence,
  seed,
  run,
  onDone,
}: {
  w: LexiconWord;
  sentence: string | null;
  seed: number;
  run: number;
  onDone: (r: RoundResult) => void;
}) {
  const target = w.word.trim().toLowerCase();
  const letters = useMemo(() => lettersFor(target, seed), [target, seed]);
  const [slots, setSlots] = useState<(number | null)[]>(() => Array(target.length).fill(null));
  const [locked, setLocked] = useState<boolean[]>(() => Array(target.length).fill(false));
  const [tries, setTries] = useState(0);
  const [hinted, setHinted] = useState(false);
  const [state, setState] = useState<"playing" | "wrong" | "right" | "shown">("playing");
  const [shake, setShake] = useState(0);
  const used = new Set(slots.filter((x): x is number => x !== null));
  const over = state === "right" || state === "shown";
  const clean = tries === 0 && !hinted;
  const points = pointsFor(clean, run);

  function check(next: (number | null)[]) {
    const word = next.map((ti) => (ti == null ? "" : letters[ti])).join("");
    if (word === target) {
      setState("right");
      playRight();
      window.setTimeout(() => onDone({ points, miss: tries > 0, requeue: false, clean }), 1200);
      return;
    }
    playWrong();
    setTries((t) => t + 1);
    setState("wrong");
    setShake((n) => n + 1);
    const keep = next.map((ti, i) => ti != null && letters[ti] === target[i]);
    setLocked(keep);
    setSlots(next.map((ti, i) => (keep[i] ? ti : null)));
  }

  function place(ti: number) {
    if (over || used.has(ti)) return;
    const i = slots.indexOf(null);
    if (i < 0) return;
    const next = [...slots];
    next[i] = ti;
    setSlots(next);
    setState("playing");
    if (!next.includes(null)) check(next);
  }

  function lift(i: number) {
    if (over || locked[i] || slots[i] == null) return;
    const next = [...slots];
    next[i] = null;
    setSlots(next);
  }

  function back() {
    for (let i = slots.length - 1; i >= 0; i--) {
      if (slots[i] != null && !locked[i]) return lift(i);
    }
  }

  function hint() {
    if (over) return;
    const i = [...target].findIndex((_, j) => !locked[j]);
    if (i < 0) return;
    const keep = slots.map((ti, j) => (locked[j] ? ti : null));
    const taken = new Set(keep.filter((x): x is number => x !== null));
    const ti = letters.findIndex((ch, k) => ch === target[i] && !taken.has(k));
    if (ti < 0) return;
    keep[i] = ti;
    const lock = locked.map((l, j) => l || j === i);
    setHinted(true);
    setLocked(lock);
    setSlots(keep);
    if (!keep.includes(null)) check(keep);
  }

  function show() {
    const taken = new Set<number>();
    const all = [...target].map((ch) => {
      const k = letters.findIndex((c, j) => c === ch && !taken.has(j));
      taken.add(k);
      return k;
    });
    setSlots(all);
    setLocked(all.map(() => true));
    setState("shown");
  }

  return (
    <div>
      <SentenceCard sentence={sentence} clue={clueOf(w)} filled={over ? w.word : null} ask="Spell the word that means" />
      {sentence && <p className="mt-3 text-[13px] leading-snug text-[#A89B86]">It means: {clueOf(w)}</p>}

      <motion.div key={shake} animate={shake ? SHAKE : undefined} className="mt-6 flex flex-wrap justify-center gap-1.5" aria-label="Your spelling">
        {slots.map((ti, i) => (
          <button
            key={i}
            type="button"
            onClick={() => lift(i)}
            aria-label={ti == null ? `Letter ${i + 1}, empty` : `Letter ${i + 1}, ${letters[ti]}`}
            className={`grid h-12 w-9 place-items-center rounded-lg border-b-2 font-serif text-[22px] font-bold lowercase ${
              state === "right" || state === "shown"
                ? "border-[#D9C29A] text-[#D9C29A]"
                : locked[i]
                  ? "border-[#C9A86A] bg-[#2E2822] text-[#D9C29A]"
                  : ti != null
                    ? "border-[#8F8577] bg-[#2A2520] text-[#F5EFE0]"
                    : "border-[#7C7264] bg-[#2A2520]"
            }`}
          >
            {ti != null ? letters[ti] : ""}
          </button>
        ))}
      </motion.div>

      {!over && (
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {letters.map((ch, k) => (
            <button
              key={k}
              type="button"
              onClick={() => place(k)}
              disabled={used.has(k)}
              className="grid h-12 w-11 place-items-center rounded-xl border border-[#4A433B] bg-[#2A2520] font-serif text-[21px] lowercase text-[#F5EFE0] shadow-[0_2px_0_#3D3830] active:translate-y-[1px] disabled:opacity-15"
            >
              {ch}
            </button>
          ))}
        </div>
      )}

      {state === "wrong" && (
        <p className="mt-4 text-center text-[13px] text-[#E8B7A8]">
          Not quite. The gold letters are right where they are.
        </p>
      )}
      <Pop points={state === "right" ? points : null} />

      {!over && (
        <div className="mt-6 flex items-center justify-center gap-2">
          <button type="button" onClick={back} className="min-h-11 rounded-full border border-[#3D3830] px-4 text-[13px] font-semibold text-[#B7AC9C]">
            ⌫ Back
          </button>
          <button type="button" onClick={hint} className="min-h-11 rounded-full border border-[#3D3830] px-4 text-[13px] font-semibold text-[#B7AC9C]">
            A letter, please
          </button>
          {tries >= 2 && (
            <button type="button" onClick={show} className="min-h-11 rounded-full border border-[#3D3830] px-4 text-[13px] font-semibold text-[#B7AC9C]">
              Show me
            </button>
          )}
        </div>
      )}
      {state === "shown" && (
        <button
          type="button"
          onClick={() => onDone({ points: 0, miss: true, requeue: false, clean: false })}
          className="mt-6 min-h-11 w-full rounded-full border border-[#C9A86A]/60 text-sm font-semibold text-[#D9C29A] active:scale-[0.98]"
        >
          Next
        </button>
      )}
    </div>
  );
}

/* ── Level 3: wear it ──────────────────────────────────────── */

function WriteRound({ w, onDone, onKept }: { w: LexiconWord; onDone: (r: RoundResult) => void; onKept: (word: string) => void }) {
  const upsertWord = useLexicon((s) => s.upsertWord);
  const [text, setText] = useState("");
  const [state, setState] = useState<"writing" | "checking" | "read">("writing");
  const [verdict, setVerdict] = useState<RecallVerdict | undefined>();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [keptIt, setKeptIt] = useState(false);
  const loved = w.rating >= 8;

  function keep(s: string) {
    const cur = useLexicon.getState().words[w.word.toLowerCase()];
    if (!cur || cur.user_sentence) return;
    upsertWord({ ...cur, user_sentence: s });
    setKeptIt(true);
    onKept(w.word);
  }

  async function check() {
    const s = text.trim();
    if (!s) return;
    setState("checking");
    setError(null);
    try {
      const [r] = await checkRecall([{ word: w.word, sentence: s, definition: clueOf(w), rating: w.rating }]);
      if (!r?.verdict) throw new Error("unread");
      setVerdict(r.verdict);
      setNote(r.note ?? "");
      setState("read");
      if (r.verdict === "fits") {
        playRight();
        keep(s);
      } else if (r.verdict === "off") {
        playWrong();
      }
    } catch {
      if (usesWord(s, w.word)) {
        setVerdict(undefined);
        setNote("");
        setState("read");
      } else {
        setState("writing");
        setError(`Lexy couldn't read it just now. Make sure “${w.word}” is in your sentence, and try again.`);
      }
    }
  }

  const points = writePoints(verdict);

  return (
    <div>
      <div className="rounded-2xl border border-[#3D3830] bg-[#26211D] px-5 py-5">
        <p className="font-serif text-[28px] font-bold italic leading-tight text-[#D9C29A]">{w.word}</p>
        <p className="mt-2 text-[14px] leading-snug text-[#D8CDBD]">{clueOf(w)}</p>
        <p className="mt-3 text-[12px] leading-snug text-[#8F8577]">
          You rated it {w.rating.toFixed(1)}
          {loved ? ", so Lexy will hold it to its fullest sense." : "."}
        </p>
      </div>

      <label htmlFor="wear-it" className="mt-5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A89B86]">
        A sentence of your own
      </label>
      <textarea
        id="wear-it"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (state === "read") setState("writing");
        }}
        readOnly={state === "checking"}
        rows={3}
        placeholder={`Something you'd really say, with “${w.word}” in it…`}
        className="mt-2 w-full resize-none rounded-xl border border-[#3D3830] bg-[#211D1A] px-4 py-3 text-[16px] leading-relaxed text-[#F5EFE0] outline-none placeholder:text-[#6A6157] focus:border-[#C9A86A]"
      />
      {error && <p className="mt-2 text-[13px] leading-snug text-[#E8B7A8]">{error}</p>}

      {state !== "read" && (
        <button
          type="button"
          onClick={() => void check()}
          disabled={!text.trim() || state === "checking"}
          className={`mt-4 min-h-12 w-full rounded-full bg-[#C9A86A] text-sm font-semibold text-[#1C1917] active:scale-[0.98] disabled:opacity-50 ${
            state === "checking" ? "lexy-chase" : ""
          }`}
        >
          {state === "checking" ? "Lexy is reading it…" : "Check with Lexy"}
        </button>
      )}

      {state === "read" && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-xl bg-[#26211D] px-4 py-4">
          <p
            className={`text-[12px] font-semibold uppercase tracking-[0.16em] ${
              verdict === "fits" ? "text-[#D9C29A]" : verdict === "off" ? "text-[#E8B7A8]" : "text-[#C9B48E]"
            }`}
          >
            {verdict === "fits" ? "It fits" : verdict === "close" ? "Close" : verdict === "off" ? "Not yet" : "Counted"}
          </p>
          <p className="mt-1.5 text-[14px] leading-relaxed text-[#D8CDBD]">
            {verdict
              ? note
              : "Lexy couldn't read it just now, but it has your word in it, so it counts."}
          </p>
          {keptIt && <p className="mt-2 text-[12px] text-[#A89B86]">Kept with the word, as your sentence.</p>}
          <Pop points={verdict === "fits" ? points : null} />
          <div className="mt-4 flex gap-2">
            {(verdict === "close" || verdict === "off") && (
              <button
                type="button"
                onClick={() => setState("writing")}
                className="min-h-11 flex-1 rounded-full border border-[#C9A86A]/60 text-sm font-semibold text-[#D9C29A]"
              >
                Try again
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                // A sentence Lexy couldn't read isn't held against their stars.
                onDone({ points, miss: verdict === "off", requeue: false, clean: verdict === "fits", fit: verdict === "fits" || !verdict })
              }
              className="min-h-11 flex-1 rounded-full bg-[#C9A86A] text-sm font-semibold text-[#1C1917] active:scale-[0.98]"
            >
              {verdict === "off" ? "Skip it" : points > 0 ? `Next · +${points}` : "Next"}
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}

/* ── Between levels, and the end ───────────────────────────── */

function Between({
  level,
  next: nextNo,
  stars,
  points,
  misses,
  onNext,
  onStop,
}: {
  level: GameLevel;
  next: GameLevel;
  stars: number;
  points: number;
  misses: number;
  onNext: () => void;
  onStop: () => void;
}) {
  const next = LEVELS[nextNo - 1];
  return (
    <div className="pt-8 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C9A86A]">Level {level} cleared</p>
      <div className="mt-6">
        <Stars n={stars} size={46} />
      </div>
      <p className="mt-5 font-serif text-[2rem] font-bold text-[#F5EFE0]">+{points}</p>
      <p className="mt-1 text-[14px] text-[#A89B86]">
        {misses === 0 ? "Not one slip." : misses === 1 ? "One slip." : `${misses} slips, and every word came good.`}
      </p>
      <div className="mt-8 rounded-2xl border border-[#3D3830] bg-[#211D1A] px-5 py-4 text-left">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A89B86]">Next · level {next.level}</p>
        <p className="mt-1 font-serif text-[20px] font-bold text-[#F5EFE0]">{next.name}</p>
        <p className="mt-1 text-[14px] leading-snug text-[#B7AC9C]">{next.how}</p>
      </div>
      <button
        type="button"
        onClick={onNext}
        className="mt-6 min-h-12 w-full rounded-full bg-[#C9A86A] text-sm font-semibold text-[#1C1917] shadow-[0_6px_22px_rgba(201,168,106,0.35)] active:scale-[0.98]"
      >
        Level {next.level} · {next.name}
      </button>
      <button type="button" onClick={onStop} className="mt-3 min-h-11 text-[13px] font-medium text-[#8F8577]">
        Stop here and keep my score
      </button>
    </div>
  );
}

function End({
  score,
  bestBefore,
  stars,
  play,
  kept,
  onClose,
}: {
  score: number;
  bestBefore: number;
  stars: { level: GameLevel; n: number }[];
  play: LexiconWord[];
  kept: string[];
  onClose: () => void;
}) {
  const best = score > bestBefore;
  const total = stars.reduce((a, b) => a + b.n, 0);
  return (
    <div className="pt-6 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C9A86A]">
        {best && bestBefore > 0 ? "A new best" : "Your ten, played"}
      </p>
      <motion.p
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 18 }}
        className="mt-4 font-serif text-[4rem] font-bold leading-none text-[#D9C29A]"
      >
        {score}
      </motion.p>
      <p className="mt-2 text-[14px] text-[#A89B86]">
        {bestBefore > 0 ? (best ? `Your best was ${bestBefore}.` : `Your best is ${bestBefore}.`) : "Your first score."}{" "}
        {total} of {stars.length * 3} stars.
      </p>
      <div className="mt-6 space-y-2">
        {stars.map((s, i) => (
          <div key={s.level} className="flex items-center justify-between rounded-xl bg-[#211D1A] px-4 py-2.5">
            <span className="text-[13px] text-[#B7AC9C]">
              {s.level} · {LEVELS[s.level - 1].name}
            </span>
            <Stars n={s.n} size={20} delay={0.2 + i * 0.3} />
          </div>
        ))}
      </div>
      <ul className="mt-6 flex flex-wrap justify-center gap-2">
        {play.map((w) => (
          <li key={w.word} className="rounded-full border border-[#C9A86A]/50 px-3 py-1.5 font-serif text-[14px] text-[#F5EFE0]">
            {w.word}
            {kept.includes(w.word) && <span className="ml-1.5 font-sans text-[11px] text-[#C9A86A]">✓ your sentence</span>}
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onClose}
        className="mt-8 min-h-12 w-full rounded-full bg-[#C9A86A] text-sm font-semibold text-[#1C1917] active:scale-[0.98]"
      >
        Rate the next ten
      </button>
    </div>
  );
}
