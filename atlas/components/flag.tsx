"use client";

import { useState } from "react";
import { flagUrl } from "@/lib/countries";

/**
 * Flags come from flagcdn as SVG, cached by the service worker on first load.
 * Plain <img>, not next/image: these are remote SVGs and the optimiser would
 * sit between them and that cache.
 *
 * If one cannot load — first run with no connection, a blocked CDN — the box
 * holds its shape and shows the country code rather than leaving a broken
 * image where the question should be.
 */
export function Flag({
  code,
  name,
  className = "",
}: {
  code: string;
  name?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const shared = `block w-full rounded-sm border border-line bg-surface ${className}`;

  if (failed) {
    return (
      <div
        role="img"
        aria-label={name ? `Flag of ${name}` : `Flag ${code}`}
        className={`${shared} flex aspect-[4/3] items-center justify-center`}
      >
        <span className="text-sm tracking-widest text-muted">{code}</span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={flagUrl(code)}
      alt={name ? `Flag of ${name}` : ""}
      width={640}
      height={480}
      draggable={false}
      onError={() => setFailed(true)}
      className={`${shared} object-cover`}
    />
  );
}
