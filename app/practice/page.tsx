import { PracticeIndex } from "@/components/PracticeIndex";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Practice — Lexy",
  description: "Bring back the words you kept, sharpen a line, turn a worn phrase, or write a morning page.",
};

export default function PracticePage() {
  return <PracticeIndex />;
}
