"use client";

import { FAVOURITE_THRESHOLD } from "@/lib/lexyCopy";
import {
  clampRating,
  fractionFromRating,
  parseTypedRating,
  ratingFromFraction,
  typedRatingMayContinue,
} from "@/lib/rating";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

type Props = {
  /** The saved rating, or null when this word hasn't been rated yet — the bar then starts empty. */
  value: number | null;
  /** Fires when a rating is chosen: on release, on a − / + nudge, on a typed number, on arrow keys. */
  onCommit: (v: number) => void;
  size?: "large" | "compact";
  label?: string;
  /** Let digits typed anywhere on the page (outside text fields) set the rating — for the one open word card. */
  captureTyping?: boolean;
  disabled?: boolean;
  /** Shown before anything is rated, in place of the line about taste. */
  hint?: string;
  /** What the two ends of the bar mean. */
  ends?: [string, string];
  /** Whether a high rating reads as a favourite — true for words. */
  favourites?: boolean;
};

const SIZES = {
  large: { thumb: 26, track: "h-11", number: "text-3xl", nudge: "h-9 w-9 text-base" },
  compact: { thumb: 22, track: "h-9", number: "text-2xl", nudge: "h-8 w-8 text-sm" },
} as const;

/**
 * One gesture to rate: press anywhere on the bar, slide, let go — saved.
 * Big enough for a thumb, precise to a tenth (the − / + buttons nudge by 0.1), never pre-filled.
 */
export function RateBar({
  value,
  onCommit,
  size = "large",
  label = "Your rating",
  captureTyping = false,
  disabled = false,
  hint = "Slide to rate — Lexy learns your taste",
  ends = ["not for me", "love it"],
  favourites = true,
}: Props) {
  const s = SIZES[size];
  const pad = s.thumb / 2;

  const trackRef = useRef<HTMLDivElement>(null);
  const onCommitRef = useRef(onCommit);
  const typedRef = useRef("");
  const typeTimer = useRef<number | undefined>(undefined);
  const lastWhole = useRef<number | null>(null);

  const [draft, setDraft] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [typing, setTyping] = useState(false);
  const [savedPulse, setSavedPulse] = useState(0);
  const [showSaved, setShowSaved] = useState(false);

  useEffect(() => {
    onCommitRef.current = onCommit;
  });

  const shown = draft ?? value;

  const clearTyped = useCallback(() => {
    typedRef.current = "";
    window.clearTimeout(typeTimer.current);
    setTyping(false);
    setDraft(null);
  }, []);

  const commit = useCallback(
    (v: number) => {
      const r = clampRating(v);
      typedRef.current = "";
      window.clearTimeout(typeTimer.current);
      setTyping(false);
      setDraft(null);
      setSavedPulse((n) => n + 1);
      onCommitRef.current(r);
    },
    []
  );

  useEffect(() => {
    if (!savedPulse) return;
    setShowSaved(true);
    const t = window.setTimeout(() => setShowSaved(false), 1600);
    return () => window.clearTimeout(t);
  }, [savedPulse]);

  useEffect(() => () => window.clearTimeout(typeTimer.current), []);

  /** Digits typed onto the bar: "99" or "9.9" → 9.9, "10" → 10, a lone "7" settles after a beat. */
  const handleTypedKey = useCallback(
    (key: string): boolean => {
      if (key === "Enter" && typedRef.current) {
        const v = parseTypedRating(typedRef.current);
        if (v !== null) commit(v);
        else clearTyped();
        return true;
      }
      if (key === "Escape" && typedRef.current) {
        clearTyped();
        return true;
      }
      if (key === "Backspace" && typedRef.current) {
        typedRef.current = typedRef.current.slice(0, -1);
        if (!typedRef.current) clearTyped();
        else setDraft(parseTypedRating(typedRef.current));
        return true;
      }
      if (!/^[0-9.]$/.test(key)) return false;

      const next = (typedRef.current + key).slice(0, 4);
      const v = parseTypedRating(next);
      if (v === null && !typedRatingMayContinue(next)) {
        clearTyped();
        return true;
      }
      typedRef.current = next;
      setTyping(true);
      setDraft(v);
      window.clearTimeout(typeTimer.current);
      if (v !== null && !typedRatingMayContinue(next)) {
        commit(v);
        return true;
      }
      typeTimer.current = window.setTimeout(() => {
        const settled = parseTypedRating(typedRef.current);
        if (settled !== null) commit(settled);
        else clearTyped();
      }, 900);
      return true;
    },
    [clearTyped, commit]
  );

  useEffect(() => {
    if (!captureTyping || disabled) return;
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t === trackRef.current) return;
      if (t?.closest?.("input, textarea, select, [contenteditable='true'], [contenteditable='']")) return;
      if (handleTypedKey(e.key)) e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [captureTyping, disabled, handleTypedKey]);

  function valueAt(clientX: number): number {
    const el = trackRef.current;
    if (!el) return value ?? 5;
    const rect = el.getBoundingClientRect();
    return ratingFromFraction((clientX - rect.left - pad) / Math.max(1, rect.width - pad * 2));
  }

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (typedRef.current) clearTyped();
    const v = valueAt(e.clientX);
    lastWhole.current = Math.floor(v);
    setDragging(true);
    setDraft(v);
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    const v = valueAt(e.clientX);
    const whole = Math.floor(v);
    if (lastWhole.current !== null && whole !== lastWhole.current) navigator.vibrate?.(4);
    lastWhole.current = whole;
    setDraft(v);
  }

  function onPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    setDragging(false);
    commit(valueAt(e.clientX));
  }

  function onPointerCancel() {
    setDragging(false);
    setDraft(null);
  }

  function onKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (disabled) return;
    const base = shown ?? 5;
    const step = e.shiftKey ? 1 : 0.1;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") next = base + step;
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = base - step;
    else if (e.key === "PageUp") next = base + 1;
    else if (e.key === "PageDown") next = base - 1;
    else if (e.key === "Home") next = 1;
    else if (e.key === "End") next = 10;
    if (next !== null) {
      e.preventDefault();
      commit(next);
      return;
    }
    if (handleTypedKey(e.key)) e.preventDefault();
  }

  const f = shown !== null ? fractionFromRating(shown) : 0;
  const at = `calc(${pad}px + ${f} * (100% - ${pad * 2}px))`;
  const favourite = favourites && shown !== null && shown >= FAVOURITE_THRESHOLD;

  let status: React.ReactNode;
  if (dragging || typing) {
    status = favourite ? <span className="text-good">A favourite</span> : <span>{typing ? "Enter to save" : "Let go to save"}</span>;
  } else if (showSaved) {
    status = <span>Saved{favourite ? " — a favourite" : ""}</span>;
  } else if (value === null) {
    status = (
      <span>
        {hint}
        {captureTyping && <span className="hidden [@media(pointer:fine)]:inline"> · or type 9.9</span>}
      </span>
    );
  } else {
    status = favourite ? <span className="text-good">A favourite</span> : <span>Slide to change</span>;
  }

  const nudge = `${s.nudge} flex items-center justify-center rounded-full leading-none text-muted transition-colors hover:bg-wash hover:text-ink`;

  return (
    <div className={disabled ? "pointer-events-none opacity-50" : undefined}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-muted">{label}</p>
          <p className="mt-0.5 truncate text-[13px] text-muted" aria-live="polite">
            {status}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {value !== null && !dragging && !typing && (
            <button type="button" onClick={() => commit((value ?? 5) - 0.1)} aria-label="Lower by a tenth" className={nudge}>
              −
            </button>
          )}
          <span
            className={`${s.number} min-w-[2.6ch] text-right font-serif tabular-nums leading-none ${
              shown === null ? "text-line" : "text-ink"
            }`}
          >
            {shown === null ? "–" : shown.toFixed(1)}
          </span>
          {value !== null && !dragging && !typing && (
            <button type="button" onClick={() => commit((value ?? 5) + 0.1)} aria-label="Raise by a tenth" className={nudge}>
              +
            </button>
          )}
        </div>
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={10}
        aria-valuenow={shown ?? undefined}
        aria-valuetext={shown === null ? "Not rated yet" : `${shown.toFixed(1)} out of 10`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={() => dragging && setDragging(false)}
        onKeyDown={onKeyDown}
        className={`relative mt-3 ${s.track} cursor-pointer select-none rounded-full bg-wash outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
          size === "large" ? "touch-none" : "touch-pan-y"
        }`}
      >
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {Array.from({ length: 10 }, (_, i) => (
            <span
              key={i}
              className="absolute top-1/2 h-1.5 w-px -translate-x-1/2 -translate-y-1/2 bg-ink/10"
              style={{ left: `calc(${pad}px + ${i / 9} * (100% - ${pad * 2}px))` }}
            />
          ))}
        </div>

        {shown !== null && (
          <div
            className="pointer-events-none absolute inset-0 rounded-full bg-accent/25"
            aria-hidden
            style={{
              clipPath: `inset(0 calc(100% - ${at}) 0 0 round 9999px)`,
              transition: dragging ? "none" : "clip-path 0.25s ease",
            }}
          />
        )}

        {shown === null && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center font-serif text-[15px] italic text-muted">
            Slide to rate
          </span>
        )}

        {shown !== null && (
          <span
            className="pointer-events-none absolute top-1/2 rounded-full border border-ink/50 bg-raised"
            aria-hidden
            style={{
              width: s.thumb,
              height: s.thumb,
              left: at,
              transform: `translate(-50%, -50%) scale(${dragging ? 1.08 : 1})`,
              transition: dragging ? "transform 0.15s" : "left 0.25s ease, transform 0.15s",
            }}
          />
        )}
      </div>

      <div className="mt-1.5 flex justify-between text-xs text-muted" aria-hidden>
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </div>
    </div>
  );
}
