import { YourVoice } from "@/components/YourVoice";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Your voice — words that fit who you are | Lexy",
  description:
    "Five outfits of language, one evening. Put on the one closest to you, then tailor it a few lines at a time until it's your own voice.",
};

export default function VoicePage() {
  return <YourVoice />;
}
