"use client";

import Link from "next/link";
import { useProgress } from "@/components/progress-provider";
import { COUNTRIES, countriesInRegion } from "@/lib/countries";
import { learnedCount, reviewQueue } from "@/lib/memory";
import { REGIONS, REGION_LABELS } from "@/lib/types";

export function HomeScreen() {
  const { progress, ready } = useProgress();

  const queueCount = reviewQueue(progress, COUNTRIES).length;
  const learnedTotal = learnedCount(progress, COUNTRIES);

  return (
    <main className="mx-auto max-w-md px-6 py-14">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Atlas</h1>
        <p className="mt-1 text-muted">
          {ready && learnedTotal > 0
            ? `${learnedTotal} of ${COUNTRIES.length} countries learned`
            : "Africa. Flags and capitals."}
        </p>
      </header>

      <ul className="mt-10 flex flex-col gap-2">
        {REGIONS.map((region) => {
          const countries = countriesInRegion(region);
          const learned = learnedCount(progress, countries);
          return (
            <li key={region}>
              <Link
                href={`/learn/${region}`}
                className="flex min-h-[60px] items-center justify-between gap-4 rounded-lg border border-line bg-surface px-4"
              >
                <span className="text-lg">{REGION_LABELS[region]}</span>
                <span className="shrink-0 text-sm tabular-nums text-muted">
                  {learned} of {countries.length} learned
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-8 flex flex-col gap-3">
        <Link
          href="/learn/review"
          aria-disabled={queueCount === 0}
          className={`flex min-h-[56px] items-center justify-between rounded-lg px-4 text-lg font-medium ${
            queueCount === 0
              ? "pointer-events-none border border-line bg-surface text-muted"
              : "bg-accent text-background"
          }`}
        >
          <span>Review</span>
          <span className="tabular-nums">{queueCount}</span>
        </Link>

        <div className="flex gap-3">
          <Link
            href="/speed"
            className="flex min-h-[56px] flex-1 items-center justify-center rounded-lg border border-line bg-surface px-4 text-lg"
          >
            Africa 60
          </Link>
          <Link
            href="/stats"
            className="flex min-h-[56px] flex-1 items-center justify-center rounded-lg border border-line bg-surface px-4 text-lg"
          >
            Stats
          </Link>
        </div>
      </div>
    </main>
  );
}
