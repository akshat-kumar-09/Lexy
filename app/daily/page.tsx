import { redirect } from "next/navigation";

/** Old path; bookmarks still work. The daily session lives at Today now. */
export default function DailyRedirectPage() {
  redirect("/today");
}
