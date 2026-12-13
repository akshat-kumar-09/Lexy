import { TurnAPhrase } from "@/components/TurnAPhrase";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Turn a phrase — Lexy",
  description: "Tap the worn words in your own line, or open the phrases everyone uses, and climb from a subtle swap to a Shakespearean flourish.",
};

export default function PhrasePage() {
  return <TurnAPhrase />;
}
