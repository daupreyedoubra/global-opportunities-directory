"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { loadProgress, saveProgress as writeProgress } from "@/lib/storage";
import type { Progress } from "@/lib/types";

interface ProgressContextValue {
  progress: Progress;
  /** True once stored progress has been read. Screens wait for it. */
  ready: boolean;
  saveProgress: (next: Progress) => void;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

/** Holds progress for the whole app, backed by IndexedDB. */
export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress>({});
  const [ready, setReady] = useState(false);

  // What we last handed out, so a save of the same object is a no-op.
  const latest = useRef<Progress>(progress);
  // Writes are chained, so two answers in quick succession cannot land out
  // of order.
  const writes = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    loadProgress().then((stored) => {
      if (cancelled) return;
      latest.current = stored;
      setProgress(stored);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const saveProgress = useCallback((next: Progress) => {
    if (next === latest.current) return;
    latest.current = next;
    setProgress(next);
    writes.current = writes.current.then(() => writeProgress(next));
  }, []);

  const value = useMemo(
    () => ({ progress, ready, saveProgress }),
    [progress, ready, saveProgress],
  );

  return (
    <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
  );
}

export function useProgress(): ProgressContextValue {
  const value = useContext(ProgressContext);
  if (!value) {
    throw new Error("useProgress must be used inside a ProgressProvider");
  }
  return value;
}
