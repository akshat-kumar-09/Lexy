import { PreHub } from "@/components/play/presuasion/PreHub";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pre-suasion — Lexy",
  description: "Tricky situations at work, with friends, in love and in public. Before the hard conversation, how would you begin?",
};

export default function PreSuasionPage() {
  return <PreHub />;
}
