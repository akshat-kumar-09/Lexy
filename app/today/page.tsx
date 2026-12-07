import { Today } from "@/components/Today";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Today — your ten minutes with the planets | Lexy",
  description:
    "One session a day: get dressed in your voice, bring back words you kept, visit the planet that rules the day, take its dare into the world, and close with a star.",
};

export default function TodayPage() {
  return <Today />;
}
