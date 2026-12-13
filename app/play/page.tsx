import { PlayHub } from "@/components/play/PlayHub";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Play — Lexy",
  description: "Short games for everyday speech: a round a day, ten areas to master, and a phrase to carry.",
};

export default function PlayPage() {
  return <PlayHub />;
}
