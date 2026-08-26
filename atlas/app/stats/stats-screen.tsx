"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useProgress } from "@/components/progress-provider";
import { COUNTRIES } from "@/lib/countries";
import { accuracyByType, learnedCount } from "@/lib/memory";
import { loadBestSpeed } from "@/lib/storage";
import { QUESTION_TYPES, type QuestionType } from "@/lib/types";

const TYPE_LABELS: Record<QuestionType, string> = {
  FLAG_TO_COUNTRY: "Flags",
  COUNTRY_TO_CAPITAL: "Capitals",
};

export function StatsScreen() {
  const { progress, ready } = useProgress();
  const [best, setBest] = useState<number | null>(null);

  useEffect(() => {
    loadBestSpeed().then(setBest);
  }, []);

  const learned = learnedCount(progress, COUNTRIES);
  const byType = accuracyByType(progress);

  return (
    <main className="mx-auto max-w-md px-6 py-14">
      <header className="flex items-baseline justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Stats</h1>
        <Link href="/" className="flex min-h-[44px] items-center text-sm text-muted">
          Back
        </Link>
      </header>

      <section className="mt-10">
        <h2 className="text-sm text-muted">Learned</h2>
        <p className="mt-1 text-4xl tabular-nums">
          {learned}
          <span className="text-muted"> of {COUNTRIES.length}</span>
        </p>
        <p className="mt-2 text-sm text-muted">
          A country counts once both its flag and its capital are right twice
          running.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="text-sm text-muted">Accuracy</h2>
        <dl className="mt-3 flex flex-col gap-2">
          {QUESTION_TYPES.map((type) => {
            const { seen, correct, accuracy } = byType[type];
            return (
              <div
                key={type}
                className="flex items-baseline justify-between gap-4 rounded-lg border border-line bg-surface px-4 py-3"
              >
                <dt className="text-lg">{TYPE_LABELS[type]}</dt>
                <dd className="text-right">
                  <span className="text-2xl tabular-nums">
                    {seen === 0 ? "—" : `${Math.round(accuracy * 100)}%`}
                  </span>
                  <span className="ml-2 text-sm tabular-nums text-muted">
                    {seen === 0 ? "not answered yet" : `${correct} of ${seen}`}
                  </span>
                </dd>
              </div>
            );
          })}
        </dl>
      </section>

      <section className="mt-12">
        <h2 className="text-sm text-muted">Best Africa 60</h2>
        <p className="mt-1 text-4xl tabular-nums">
          {best === null ? "" : best === 0 ? "—" : best}
        </p>
        {ready && best === 0 ? (
          <Link
            href="/speed"
            className="mt-4 flex min-h-[56px] items-center justify-center rounded-lg border border-line bg-surface px-4 text-lg"
          >
            Play Africa 60
          </Link>
        ) : null}
      </section>
    </main>
  );
}
