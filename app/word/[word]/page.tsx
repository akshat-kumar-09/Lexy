import { WordPage } from "@/components/WordPage";
import type { Metadata } from "next";

type Props = { params: Promise<{ word: string }> };

function decode(raw: string): string {
  try {
    return decodeURIComponent(raw).replace(/\s+/g, " ").trim().slice(0, 64);
  } catch {
    return raw;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const word = decode((await params).word);
  return { title: `${word} — Lexy` };
}

export default async function Page({ params }: Props) {
  const word = decode((await params).word);
  return <WordPage key={word.toLowerCase()} word={word} />;
}
