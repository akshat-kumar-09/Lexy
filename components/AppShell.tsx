"use client";

import { SelectionLookup } from "@/components/SelectionLookup";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

type Section = "search" | "words" | "discover" | "play" | "settings" | null;

const NAV: { id: Exclude<Section, "settings" | null>; href: string; label: string }[] = [
  { id: "search", href: "/", label: "Search" },
  { id: "words", href: "/words", label: "Words" },
  { id: "discover", href: "/discover", label: "Discover" },
  { id: "play", href: "/play", label: "Play" },
];

function sectionOf(pathname: string): Section {
  if (pathname === "/" || pathname.startsWith("/word/")) return "search";
  if (pathname === "/words") return "words";
  if (pathname.startsWith("/discover")) return "discover";
  if (pathname.startsWith("/play") || pathname.startsWith("/practice")) return "play";
  if (pathname.startsWith("/settings")) return "settings";
  return null;
}

/** Ignore keys typed into fields, and keys held with a modifier. */
function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return Boolean(el?.closest?.("input, textarea, select, [contenteditable='true'], [contenteditable='']"));
}

/**
 * One quiet line at the top: the name, four places, and settings. No sidebars, no floating
 * buttons, nothing that moves. Press "/" anywhere to start a search.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const current = sectionOf(pathname);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      if (isTypingTarget(e.target)) return;
      e.preventDefault();
      const field = document.getElementById("lexy-search") as HTMLTextAreaElement | null;
      if (field) {
        field.focus();
        field.select();
      } else {
        router.push("/");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header
        className="mx-auto flex w-full max-w-3xl items-center gap-3 px-5 pb-2 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:px-8 sm:pt-6"
        data-no-lookup
      >
        <Link href="/" className="font-serif text-[1.35rem] leading-none tracking-tight text-ink" aria-label="Lexy — search">
          Lexy
        </Link>
        <nav aria-label="Main" className="ml-auto flex items-center">
          {NAV.map((n) => {
            const active = n.id === current;
            return (
              <Link
                key={n.id}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center px-2 text-[13px] transition-colors sm:px-3 sm:text-sm ${
                  active ? "text-ink" : "text-muted hover:text-ink"
                }`}
              >
                <span className={active ? "border-b border-ink/40 pb-px" : "pb-px"}>{n.label}</span>
              </Link>
            );
          })}
          <Link
            href="/settings"
            aria-label="Settings"
            title="Settings"
            aria-current={current === "settings" ? "page" : undefined}
            className={`-mr-2 flex h-11 w-10 items-center justify-center transition-colors ${
              current === "settings" ? "text-ink" : "text-muted hover:text-ink"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
              <path d="M4 7h10M18 7h2M4 17h4M12 17h8" strokeLinecap="round" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="10" cy="17" r="2" />
            </svg>
          </Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-6 sm:px-8 sm:pt-10">
        {children}
      </main>

      <SelectionLookup />
    </div>
  );
}
