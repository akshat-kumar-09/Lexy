import { MorningPage } from "@/components/MorningPage";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Morning page — Lexy",
  description: "Write freely, or bring a handwritten page. Lexy lifts the draft and finds the words that fit what you meant.",
};

export default function WritePage() {
  return <MorningPage />;
}
