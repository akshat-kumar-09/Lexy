import { createPublicKey, type JsonWebKey } from "node:crypto";

/**
 * Clerk's public signing key, so session tokens are checked right here on the server.
 *
 * Without it, Clerk fetches the key from its Backend API using CLERK_SECRET_KEY on every cold
 * start, and when that secret is wrong (a key copied while hidden comes out as "•••" dots) every
 * signed-in person looks signed out. The public key needs no secret: it's published at the
 * Frontend API named in the publishable key (`/.well-known/jwks.json`). CLERK_JWT_KEY, Clerk's
 * own setting for this, wins when it's set.
 */

const JWKS_TTL_MS = 60 * 60_000;
const RETRY_AFTER_FAILURE_MS = 60_000;
const FETCH_TIMEOUT_MS = 3000;

/** The Frontend API host inside a publishable key (`pk_test_<base64 of "host$">`), or null. */
export function frontendApiFromPublishableKey(pk: string | undefined): string | null {
  const m = /^pk_(?:test|live)_([A-Za-z0-9+/=_-]+)$/.exec(pk?.trim() ?? "");
  if (!m) return null;
  let decoded: string;
  try {
    decoded = Buffer.from(m[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
  } catch {
    return null;
  }
  const host = decoded.replace(/\$$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(host) ? host : null;
}

/** The first RSA signing key in a JWKS response, as the PEM Clerk's `jwtKey` option expects. */
export function pemFromJwks(jwks: unknown): string | null {
  const keys = (jwks as { keys?: unknown })?.keys;
  if (!Array.isArray(keys)) return null;
  for (const k of keys) {
    const jwk = k as JsonWebKey & { use?: string };
    if (jwk?.kty !== "RSA" || (jwk.use && jwk.use !== "sig") || !jwk.n || !jwk.e) continue;
    try {
      return createPublicKey({ key: { kty: "RSA", n: jwk.n, e: jwk.e }, format: "jwk" })
        .export({ type: "spki", format: "pem" })
        .toString();
    } catch {
      continue;
    }
  }
  return null;
}

let cached: { pem: string | null; until: number } | null = null;
let inFlight: Promise<string | null> | null = null;

async function fetchPem(host: string): Promise<string | null> {
  try {
    const res = await fetch(`https://${host}/.well-known/jwks.json`, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const pem = pemFromJwks(await res.json());
    if (!pem) throw new Error("no RSA signing key in the JWKS");
    cached = { pem, until: Date.now() + JWKS_TTL_MS };
    return pem;
  } catch (e) {
    console.error("Clerk public key: could not load it from the Frontend API", e);
    cached = { pem: null, until: Date.now() + RETRY_AFTER_FAILURE_MS };
    return null;
  }
}

/** The PEM to verify Clerk session tokens with, or undefined to let Clerk fetch it the usual way. */
export async function clerkJwtKey(): Promise<string | undefined> {
  const fromEnv = process.env.CLERK_JWT_KEY?.trim();
  if (fromEnv) return fromEnv;
  const host = frontendApiFromPublishableKey(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  if (!host) return undefined;
  if (cached && Date.now() < cached.until) return cached.pem ?? undefined;
  inFlight ??= fetchPem(host).finally(() => {
    inFlight = null;
  });
  return (await inFlight) ?? undefined;
}
