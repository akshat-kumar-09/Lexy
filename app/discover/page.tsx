import { DiscoverWords } from "@/components/DiscoverWords";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Discover — Lexy",
  description: "Words chosen for your taste. Open one to read it, and rate it to keep it.",
};

export default function DiscoverPage() {
  return <DiscoverWords />;
}
