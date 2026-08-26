"use client";

import { useEffect } from "react";

/**
 * Registers the service worker that makes Atlas work offline. Generated at
 * build time by scripts/build-sw.ts, so it only exists in a built app —
 * a failed registration in dev is expected and harmless.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    };
    if (document.readyState === "complete") register();
    else {
      window.addEventListener("load", register);
      return () => window.removeEventListener("load", register);
    }
  }, []);

  return null;
}
