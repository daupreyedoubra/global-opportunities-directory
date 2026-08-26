"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Flag } from "@/components/flag";
import { QuizOption } from "@/components/quiz-option";
import { useProgress } from "@/components/progress-provider";
import { createRng, type Rng } from "@/lib/random";
import { feedbackDelay } from "@/lib/session";
import {
  SPEED_DURATION_MS,
  advanceSpeed,
  answerSpeedQuestion,
  finishSpeedRun,
  isTimeUp,
  missedCountries,
  remainingMs,
  speedAccuracy,
  startSpeedRun,
  type SpeedRun,
} from "@/lib/speed";
import { loadBestSpeed, saveBestSpeed } from "@/lib/storage";

export function SpeedScreen() {
  const { progress, ready, saveProgress } = useProgress();
  const rngRef = useRef<Rng | null>(null);
  const getRng = () => (rngRef.current ??= createRng());

  const [run, setRun] = useState<SpeedRun | null>(null);
  const [remaining, setRemaining] = useState(SPEED_DURATION_MS);
  const [best, setBest] = useState<number | null>(null);

  useEffect(() => {
    loadBestSpeed().then(setBest);
  }, []);

  const start = useCallback(() => {
    setRun(startSpeedRun({ progress, rng: getRng(), now: Date.now() }));
    setRemaining(SPEED_DURATION_MS);
  }, [progress]);

  // The clock. Also what ends the run — no answer needed.
  useEffect(() => {
    if (!run || run.finished) return;
    const tick = setInterval(() => {
      const now = Date.now();
      setRemaining(remainingMs(run, now));
      if (isTimeUp(run, now)) setRun((current) => (current ? finishSpeedRun(current) : current));
    }, 100);
    return () => clearInterval(tick);
  }, [run]);

  // Feedback advances on a timer, never on a tap.
  const answer = run?.answer ?? null;
  useEffect(() => {
    if (!answer) return;
    const timer = setTimeout(() => {
      setRun((current) => (current ? advanceSpeed(current, getRng(), Date.now()) : current));
    }, feedbackDelay(answer));
    return () => clearTimeout(timer);
  }, [answer]);

  // Persist what the run taught us, and the score if it is a new best.
  const runProgress = run?.progress;
  useEffect(() => {
    if (runProgress) saveProgress(runProgress);
  }, [runProgress, saveProgress]);

  const finished = run?.finished ?? false;
  const score = run?.correct ?? 0;
  useEffect(() => {
    if (!finished) return;
    saveBestSpeed(score).then(setBest);
  }, [finished, score]);

  if (!ready) return <div className="min-h-dvh" />;

  if (!run) return <SpeedStart best={best} onStart={start} />;
  if (run.finished) return <SpeedResult run={run} best={best} onRestart={start} />;

  const question = run.question;
  if (!question) return null;

  const seconds = Math.ceil(remaining / 1000);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-6 pt-6">
        <Link
          href="/"
          className="-ml-2 flex min-h-[44px] items-center px-2 text-sm text-muted"
        >
          Back
        </Link>
        <p
          className={`text-sm tabular-nums ${seconds <= 10 ? "text-accent" : "text-muted"}`}
          aria-live="off"
        >
          {seconds}s · {run.correct}
        </p>
      </header>

      <div className="flex flex-1 flex-col justify-center px-6 py-8">
        <div className="mx-auto w-full max-w-xs">
          <Flag code={question.flagCode!} />
        </div>
      </div>

      <div className="flex flex-col gap-3 px-6 pb-10">
        {question.options.map((option, index) => (
          <QuizOption
            key={`${option.countryId}-${index}`}
            label={option.label}
            state={
              !run.answer
                ? "idle"
                : index === question.correctIndex
                  ? "correct"
                  : index === run.answer.chosenIndex
                    ? "wrong"
                    : "muted"
            }
            disabled={run.answer !== null}
            onSelect={() =>
              setRun((current) =>
                current ? answerSpeedQuestion(current, index, Date.now()) : current,
              )
            }
          />
        ))}
      </div>
    </div>
  );
}

function SpeedStart({ best, onStart }: { best: number | null; onStart: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Africa 60</h1>
      <p className="mt-2 text-muted">
        Sixty seconds. Name the flag. As many as you can.
      </p>
      {best !== null && best > 0 ? (
        <p className="mt-6 text-sm tabular-nums text-muted">Best {best}</p>
      ) : null}

      <button
        type="button"
        onClick={onStart}
        className="mt-10 min-h-[56px] w-full rounded-lg bg-accent px-4 text-lg font-medium text-background"
      >
        Start
      </button>
      <Link
        href="/"
        className="mt-3 flex min-h-[56px] items-center justify-center rounded-lg border border-line bg-surface px-4 text-lg"
      >
        Back
      </Link>
    </main>
  );
}

function SpeedResult({
  run,
  best,
  onRestart,
}: {
  run: SpeedRun;
  best: number | null;
  onRestart: () => void;
}) {
  const missed = missedCountries(run);
  const accuracy = Math.round(speedAccuracy(run) * 100);
  const isBest = best !== null && run.correct >= best && run.correct > 0;

  return (
    <main className="mx-auto max-w-md px-6 py-14">
      <h1 className="text-3xl font-semibold tracking-tight">
        {run.correct} in sixty seconds
      </h1>
      {isBest ? <p className="mt-1 text-accent">New best</p> : null}

      <dl className="mt-8 flex gap-10">
        <div>
          <dt className="text-sm text-muted">Accuracy</dt>
          <dd className="text-2xl tabular-nums">{accuracy}%</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Best streak</dt>
          <dd className="text-2xl tabular-nums">{run.bestStreak}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Best</dt>
          <dd className="text-2xl tabular-nums">{best ?? run.correct}</dd>
        </div>
      </dl>

      {missed.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-sm text-muted">Missed</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {missed.map((country) => (
              <li
                key={country.id}
                className="flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2"
              >
                <span className="w-10 shrink-0">
                  <Flag code={country.flagCode} name={country.name} />
                </span>
                <span className="text-lg">{country.name}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-10 flex flex-col gap-3">
        {missed.length > 0 ? (
          <Link
            href={`/learn/review?ids=${missed.map((c) => c.id).join(",")}`}
            className="flex min-h-[56px] items-center justify-center rounded-lg bg-accent px-4 text-lg font-medium text-background"
          >
            Review these
          </Link>
        ) : null}
        <button
          type="button"
          onClick={onRestart}
          className="min-h-[56px] w-full rounded-lg bg-foreground px-4 text-lg font-medium text-background"
        >
          Again
        </button>
        <Link
          href="/"
          className="flex min-h-[56px] items-center justify-center rounded-lg border border-line bg-surface px-4 text-lg"
        >
          Done
        </Link>
      </div>
    </main>
  );
}
