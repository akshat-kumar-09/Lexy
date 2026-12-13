import { Settings } from "@/components/Settings";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Settings — Lexy",
};

export default function SettingsPage() {
  return <Settings />;
}
