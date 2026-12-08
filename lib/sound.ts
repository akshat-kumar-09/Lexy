/** Soft book-shelf chime when a word joins the lexicon — subtle, not gimmicky. */
export function playLexiconChime(): void {
  if (typeof window === "undefined") return;
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = 528;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(ctx.currentTime);
    o.stop(ctx.currentTime + 0.4);
  } catch {
    /* ignore */
  }
}

function tones(notes: { f: number; at: number; dur: number; gain?: number; type?: OscillatorType }[]): void {
  if (typeof window === "undefined") return;
  try {
    const ctx = new AudioContext();
    for (const n of notes) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = n.type ?? "sine";
      o.frequency.value = n.f;
      const t = ctx.currentTime + n.at;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(n.gain ?? 0.07, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + n.dur + 0.05);
    }
  } catch {
    /* ignore */
  }
}

/** A right answer in a game: two notes, rising. */
export function playRight(): void {
  tones([
    { f: 528, at: 0, dur: 0.22 },
    { f: 792, at: 0.09, dur: 0.3 },
  ]);
}

/** A miss: one low, soft note. Never a buzzer. */
export function playWrong(): void {
  tones([{ f: 196, at: 0, dur: 0.28, gain: 0.05, type: "triangle" }]);
}

/** A level cleared, or a planet woken: a little rising run. */
export function playLevelUp(): void {
  tones([
    { f: 528, at: 0, dur: 0.25 },
    { f: 660, at: 0.1, dur: 0.25 },
    { f: 792, at: 0.2, dur: 0.25 },
    { f: 1056, at: 0.3, dur: 0.45 },
  ]);
}
