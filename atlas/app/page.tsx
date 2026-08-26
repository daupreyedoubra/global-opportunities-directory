import Link from "next/link";
import { REGIONS, REGION_LABELS } from "@/lib/types";
import { countriesInRegion } from "@/lib/countries";

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Atlas</h1>
      <p className="mt-2 text-muted">Africa. Flags and capitals.</p>

      <ul className="mt-10 flex flex-col gap-2">
        {REGIONS.map((region) => (
          <li key={region}>
            <Link
              href={`/learn/${region}`}
              className="flex min-h-[56px] items-center justify-between rounded-lg border border-line bg-surface px-4"
            >
              <span className="text-lg">{REGION_LABELS[region]}</span>
              <span className="text-sm tabular-nums text-muted">
                {countriesInRegion(region).length} countries
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
