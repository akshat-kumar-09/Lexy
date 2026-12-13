import { Recall } from "@/components/Recall";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Recall — Lexy",
  description: "A few of your words come back each day, to be used in a sentence of your own.",
};

export default function RecallPage() {
  return <Recall />;
}
