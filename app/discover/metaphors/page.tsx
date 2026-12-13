import { DiscoverMetaphors } from "@/components/DiscoverMetaphors";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Metaphors — Lexy",
  description: "Twelve images a day, chosen for your taste.",
};

export default function MetaphorsPage() {
  return <DiscoverMetaphors />;
}
