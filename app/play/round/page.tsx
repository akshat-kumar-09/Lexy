import { Round } from "@/components/play/Round";
import { isAreaId } from "@/lib/speech/areas";
import type { Metadata } from "next";

type Props = { searchParams: Promise<{ area?: string | string[] }> };

export const metadata: Metadata = { title: "A round — Lexy" };

export default async function RoundPage({ searchParams }: Props) {
  const raw = (await searchParams).area;
  const area = typeof raw === "string" && isAreaId(raw) ? raw : undefined;
  return <Round key={area ?? "daily"} area={area} />;
}
