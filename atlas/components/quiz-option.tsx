"use client";

type State = "idle" | "correct" | "wrong" | "muted";

const STATE_CLASSES: Record<State, string> = {
  idle: "border-line bg-surface active:border-foreground/40",
  correct: "border-correct bg-correct/10 text-correct",
  wrong: "border-wrong bg-wrong/10 text-wrong",
  muted: "border-line bg-surface opacity-45",
};

export function QuizOption({
  label,
  state,
  disabled,
  onSelect,
}: {
  label: string;
  state: State;
  disabled: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      className={`min-h-[56px] w-full rounded-lg border px-4 py-3 text-left text-lg transition-colors duration-150 ${STATE_CLASSES[state]}`}
    >
      {label}
    </button>
  );
}
