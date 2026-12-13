import { Sharpen } from "@/components/Sharpen";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sharpen a line — Lexy",
  description: "Paste the line you know could be said better. Lexy keeps your voice and finds the exact words.",
};

export default function SharpenPage() {
  return <Sharpen />;
}
