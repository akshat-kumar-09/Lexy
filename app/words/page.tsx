import { Words } from "@/components/Words";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Your words — Lexy",
  description: "Every word you've kept, with your rating and your own sentence.",
};

export default function WordsPage() {
  return <Words />;
}
