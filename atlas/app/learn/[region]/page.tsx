import { notFound } from "next/navigation";
import { isRegion } from "@/lib/countries";
import { REGION_LABELS, REGIONS } from "@/lib/types";
import { LearnSession } from "./learn-session";

export function generateStaticParams() {
  return REGIONS.map((region) => ({ region }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ region: string }>;
}) {
  const { region } = await params;
  if (!isRegion(region)) return { title: "Atlas" };
  return { title: `${REGION_LABELS[region]} — Atlas` };
}

export default async function LearnPage({
  params,
}: {
  params: Promise<{ region: string }>;
}) {
  const { region } = await params;
  if (!isRegion(region)) notFound();
  return <LearnSession region={region} />;
}
