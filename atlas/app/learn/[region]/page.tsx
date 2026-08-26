import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isRegion } from "@/lib/countries";
import { REGION_LABELS, REGIONS, type LearnScope } from "@/lib/types";
import { LearnSession } from "./learn-session";

/**
 * One route, two modes: a region, or "review" for the queue across all of
 * Africa. Both run the same screen and the same loop.
 */
function toScope(value: string): LearnScope | null {
  if (value === "review") return "review";
  return isRegion(value) ? value : null;
}

export function generateStaticParams() {
  return [...REGIONS, "review"].map((region) => ({ region }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ region: string }>;
}) {
  const { region } = await params;
  const scope = toScope(region);
  if (!scope) return { title: "Atlas" };
  return {
    title: scope === "review" ? "Review — Atlas" : `${REGION_LABELS[scope]} — Atlas`,
  };
}

export default async function LearnPage({
  params,
}: {
  params: Promise<{ region: string }>;
}) {
  const { region } = await params;
  const scope = toScope(region);
  if (!scope) notFound();
  return (
    // useSearchParams needs a boundary for the page to stay statically rendered.
    <Suspense fallback={<div className="min-h-dvh" />}>
      <LearnSession scope={scope} />
    </Suspense>
  );
}
