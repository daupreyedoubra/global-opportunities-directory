"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Progress } from "@/lib/types";

interface ProgressContextValue {
  progress: Progress;
  /** True once stored progress has been read. Screens wait for it. */
  ready: boolean;
  saveProgress: (next: Progress) => void;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

/**
 * Holds progress for the whole app. Step 5 gives this an IndexedDB backing;
 * for now it lives in memory for the lifetime of the tab.
 */
export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress>({});

  const saveProgress = useCallback((next: Progress) => {
    setProgress(next);
  }, []);

  const value = useMemo(
    () => ({ progress, ready: true, saveProgress }),
    [progress, saveProgress],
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
