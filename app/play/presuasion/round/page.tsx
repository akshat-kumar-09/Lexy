import { PreRound } from "@/components/play/presuasion/PreRound";
import { isWorldId } from "@/lib/presuasion/ideas";
import type { Metadata } from "next";

type Props = { searchParams: Promise<{ world?: string | string[] }> };

export const metadata: Metadata = { title: "Pre-suasion round — Lexy" };

export default async function PreRoundPage({ searchParams }: Props) {
  const raw = (await searchParams).world;
  const world = typeof raw === "string" && isWorldId(raw) ? raw : undefined;
  return <PreRound key={world ?? "all"} world={world} />;
}
