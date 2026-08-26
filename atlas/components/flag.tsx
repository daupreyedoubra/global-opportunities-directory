import { flagUrl } from "@/lib/countries";

/**
 * Flags come from flagcdn as SVG. Plain <img>, not next/image: these are
 * remote SVGs that the service worker caches for offline use, and the
 * optimiser would sit in the way of that.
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
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={flagUrl(code)}
      alt={name ? `Flag of ${name}` : ""}
      width={640}
      height={480}
      draggable={false}
      className={`block w-full rounded-sm border border-line bg-surface object-cover ${className}`}
    />
  );
}
