"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Flag } from "@/components/flag";
import { QuizOption } from "@/components/quiz-option";
import { useProgress } from "@/components/progress-provider";
import { createRng, type Rng } from "@/lib/random";
import {
  advance,
  answerCurrent,
  feedbackDelay,
  nextStudyCard,
  sessionTotals,
  startSession,
  type Session,
} from "@/lib/session";
import { REGION_LABELS, type LearnScope } from "@/lib/types";

const SCOPE_LABELS: Record<LearnScope, string> = {
  ...REGION_LABELS,
  review: "Review",
};

export function LearnSession({ scope }: { scope: LearnScope }) {
  const { progress, ready, saveProgress } = useProgress();

  // "Review these" from Africa 60 arrives as ?ids=a,b,c. Read on the client so
  // the page stays static and works offline.
  const searchParams = useSearchParams();
  const idsParam = searchParams.get("ids");
  const only = useMemo(
    () => (idsParam ? idsParam.split(",").filter(Boolean) : undefined),
    [idsParam],
  );
  // One RNG for the life of the screen, created on the client so the server
  // and client never disagree about option order.
  const rngRef = useRef<Rng | null>(null);
  const getRng = () => (rngRef.current ??= createRng());

  // The batch is chosen once, from whatever progress had been stored when the
  // screen opened. Later saves must not reshuffle it mid-session.
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    if (!ready) return;
    setSession((current) => current ?? startSession({ scope, progress, only }));
    // progress is deliberately not a dependency: this seeds the session once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, scope, only]);

  // Persist after every answer, so a session abandoned halfway still counts
  // for what it got right. Same reference on mount, so this no-ops until the
  // first answer.
  const sessionProgress = session?.progress;
  useEffect(() => {
    if (sessionProgress) saveProgress(sessionProgress);
  }, [sessionProgress, saveProgress]);

  const advanceAfterFeedback = useCallback(() => {
    setSession((current) => (current ? advance(current, getRng()) : current));
  }, []);

  // Feedback advances on a timer, never on a tap.
  const answer = session?.answer ?? null;
  useEffect(() => {
    if (!answer) return;
    const timer = setTimeout(advanceAfterFeedback, feedbackDelay(answer));
    return () => clearTimeout(timer);
  }, [answer, advanceAfterFeedback]);

  if (!session) return <div className="min-h-dvh" />;

  if (session.phase === "study") {
    return (
      <StudyCard
        session={session}
        onNext={() =>
          setSession((current) => (current ? nextStudyCard(current, getRng()) : current))
        }
      />
    );
  }

  if (session.phase === "complete") {
    return <SessionComplete session={session} scope={scope} />;
  }

  const question = session.current;
  if (!question) return null;

  const { learned, total } = sessionTotals(session);

  return (
    <div className="flex min-h-dvh flex-col">
      <SessionHeader learned={learned} total={total} />

      <div className="flex flex-1 flex-col justify-center px-6 py-8">
        {question.flagCode ? (
          <div className="mx-auto w-full max-w-xs">
            <Flag code={question.flagCode} />
          </div>
        ) : (
          <p className="text-center text-3xl font-semibold tracking-tight">
            {question.countryName}
          </p>
        )}
        <p className="mt-6 text-center text-sm text-muted">
          {question.type === "FLAG_TO_COUNTRY"
            ? "Which country?"
            : "Which capital?"}
        </p>
      </div>

      <div className="flex flex-col gap-3 px-6 pb-10">
        {question.options.map((option, index) => (
          <QuizOption
            key={`${option.countryId}-${index}`}
            label={option.label}
            state={optionState(session, index)}
            disabled={session.answer !== null}
            onSelect={() =>
              setSession((current) =>
                current ? answerCurrent(current, index, Date.now()) : current,
              )
            }
          />
        ))}
      </div>
    </div>
  );
}

/** Untouched until an answer lands; then the truth shows and the rest recede. */
function optionState(session: Session, index: number) {
  const { answer, current } = session;
  if (!answer || !current) return "idle" as const;
  if (index === current.correctIndex) return "correct" as const;
  if (index === answer.chosenIndex) return "wrong" as const;
  return "muted" as const;
}

function SessionHeader({ learned, total }: { learned: number; total: number }) {
  return (
    <header className="flex items-center justify-between px-6 pt-6">
      <Link
        href="/"
        className="-ml-2 flex min-h-[44px] items-center px-2 text-sm text-muted"
      >
        Back
      </Link>
      <p className="text-sm tabular-nums text-muted">
        {learned} of {total}
      </p>
    </header>
  );
}

function StudyCard({
  session,
  onNext,
}: {
  session: Session;
  onNext: () => void;
}) {
  const country = session.batch[session.studyIndex];

  return (
    <div className="flex min-h-dvh flex-col">
      <SessionHeader
        learned={session.studyIndex + 1}
        total={session.batch.length}
      />

      <div className="flex flex-1 flex-col justify-center px-6 py-8">
        <div className="mx-auto w-full max-w-xs">
          <Flag code={country.flagCode} name={country.name} />
        </div>
        <h1 className="mt-8 text-center text-3xl font-semibold tracking-tight">
          {country.name}
        </h1>
        <p className="mt-2 text-center text-lg text-muted">{country.capital}</p>
      </div>

      <div className="px-6 pb-10">
        <button
          type="button"
          onClick={onNext}
          className="min-h-[56px] w-full rounded-lg bg-foreground px-4 text-lg font-medium text-background"
        >
          {session.studyIndex === session.batch.length - 1 ? "Start quiz" : "Next"}
        </button>
      </div>
    </div>
  );
}

function SessionComplete({
  session,
  scope,
}: {
  session: Session;
  scope: LearnScope;
}) {
  const accuracy =
    session.asked === 0 ? 0 : Math.round((session.correct / session.asked) * 100);

  return (
    <div className="flex min-h-dvh flex-col justify-center px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">
        {SCOPE_LABELS[scope]} — {session.batch.length} learned
      </h1>
      <dl className="mt-8 flex gap-10">
        <div>
          <dt className="text-sm text-muted">Questions</dt>
          <dd className="text-2xl tabular-nums">{session.asked}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Accuracy</dt>
          <dd className="text-2xl tabular-nums">{accuracy}%</dd>
        </div>
      </dl>
      <div className="mt-10 flex flex-col gap-3">
        <Link
          href="/"
          className="flex min-h-[56px] items-center justify-center rounded-lg bg-foreground px-4 text-lg font-medium text-background"
        >
          Done
        </Link>
      </div>
    </div>
  );
}
