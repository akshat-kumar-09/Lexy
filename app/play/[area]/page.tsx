import { AreaPage } from "@/components/play/AreaPage";
import { AREA_IDS, areaOf, isAreaId } from "@/lib/speech/areas";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ area: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return AREA_IDS.map((area) => ({ area }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const area = areaOf((await params).area);
  return area ? { title: `${area.name} — Lexy`, description: area.line } : {};
}

export default async function Page({ params }: Props) {
  const { area } = await params;
  if (!isAreaId(area)) notFound();
  return <AreaPage id={area} />;
}
