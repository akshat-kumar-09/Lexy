import { Search } from "@/components/Search";
import { Suspense } from "react";

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <Search />
    </Suspense>
  );
}
