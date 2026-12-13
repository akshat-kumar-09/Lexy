"use client";

import { isSignInNeeded } from "@/lib/lexyApi";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";

function SignInInvite({ message, className }: { message: string; className: string }) {
  const pathname = usePathname() || "/";
  const params = useSearchParams()?.toString();
  const back = encodeURIComponent(params ? `${pathname}?${params}` : pathname);
  return (
    <div className={`rounded-2xl border border-line px-5 py-5 ${className}`}>
      <p className="font-serif text-lg text-ink">{message}</p>
      <p className="mt-1 text-sm leading-relaxed text-muted">Signing in keeps your words with you on every device.</p>
      <Link
        href={`/sign-in?redirect_url=${back}`}
        className="mt-4 inline-flex min-h-10 items-center rounded-full bg-ink px-5 text-sm text-paper"
      >
        Sign in
      </Link>
    </div>
  );
}

/**
 * How a Claude feature shows a failure. Being signed out isn't an error to the person — it's the
 * next step — so that one becomes an invitation to sign in and come straight back.
 */
export function LexyErrorNote({ message, className = "" }: { message: string; className?: string }) {
  if (isSignInNeeded(message)) {
    return (
      <Suspense fallback={null}>
        <SignInInvite message={message} className={className} />
      </Suspense>
    );
  }
  return (
    <p role="alert" className={`text-sm leading-relaxed text-bad ${className}`}>
      {message}
    </p>
  );
}
