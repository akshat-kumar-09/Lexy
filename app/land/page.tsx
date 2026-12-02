import { MakeItLand } from "@/components/MakeItLand";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Make it land — say it so it reaches them | Lexy",
  description:
    "Pour out what's in your head and who it's for. Lexy shows you what they'll hear and the moves that reach them, then scores your own words until they land.",
};

export default function LandPage() {
  return <MakeItLand />;
}
