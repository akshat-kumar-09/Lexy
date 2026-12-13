/**
 * The few pieces every page is made of. Kept small on purpose: a title, a section label,
 * three kinds of button, a field, and the quiet lines that stand in while Lexy thinks.
 */

/** Solid ink — the one thing to do on a page. */
export const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm text-paper transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35";

/** Outlined — a second choice beside the first. */
export const btnQuiet =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line px-5 text-sm text-ink transition-colors hover:border-muted disabled:cursor-not-allowed disabled:opacity-40";

/** Words only — small actions that shouldn't compete with the content. */
export const textBtn =
  "inline-flex min-h-9 items-center text-sm text-muted underline-offset-4 transition-colors hover:text-ink hover:underline disabled:opacity-40";

/** Text inputs and textareas. */
export const field =
  "w-full rounded-xl border border-line bg-raised px-4 py-3 text-[15px] text-ink outline-none transition-colors placeholder:text-muted/80 focus:border-muted";

/** A writing surface: serif, roomy. */
export const writingField = `${field} font-serif text-[17px] leading-relaxed`;

export function PageTitle({ children, lede }: { children: React.ReactNode; lede?: React.ReactNode }) {
  return (
    <header className="mb-10">
      <h1 className="font-serif text-[2rem] leading-tight tracking-tight text-ink">{children}</h1>
      {lede && <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-muted">{lede}</p>}
    </header>
  );
}

/** A small heading over a section: sentence case, muted, never shouting. */
export function Label({ children, as: Tag = "h2", className = "" }: { children: React.ReactNode; as?: "h2" | "h3" | "p"; className?: string }) {
  return <Tag className={`text-[13px] font-medium text-muted ${className}`}>{children}</Tag>;
}

/** Lines that breathe while something is on its way. */
export function Waiting({ lines = 3, className = "" }: { lines?: number; className?: string }) {
  const widths = ["w-11/12", "w-4/5", "w-2/3", "w-3/4", "w-1/2"];
  return (
    <div className={`space-y-3 ${className}`} aria-hidden>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className={`lexy-wait h-3 ${widths[i % widths.length]}`} />
      ))}
    </div>
  );
}

export function IPA({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <span className={`font-serif italic text-muted ${className}`}>{children}</span>;
}
