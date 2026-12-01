import { Sun } from "lucide-react";

/**
 * The application wordmark — sun tile, "RSFP | Solar Dryer Presence", and a
 * per-page subtitle.
 *
 * Shared by both routes' headers so the brand tier is pixel-identical wherever
 * it appears; only the subtitle changes with the page. It sits on a dark band
 * in both places, but on two different gradients (slate on the dashboard, slate
 * to teal on the report), so the supporting ink is set in white alphas rather
 * than a slate step — those read the same against either.
 *
 * `asHeading` controls the tag, not the look. The dashboard's wordmark is that
 * page's <h1>; the report's is not, because "Impact in action" below it is.
 */
export function BrandMark({
  subtitle,
  asHeading = false,
}: {
  subtitle: string;
  asHeading?: boolean;
}) {
  const Tag = asHeading ? "h1" : "div";

  return (
    <div className="flex items-center gap-4 min-w-0">
      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shrink-0 shadow-md shadow-amber-500/25">
        <Sun className="w-6 h-6 text-white" strokeWidth={1.8} />
      </div>
      <div className="min-w-0">
        <Tag className="text-lg sm:text-xl font-bold tracking-tight truncate">
          RSFP
          <span className="text-white/30 font-light mx-2">|</span>
          <span className="font-semibold text-amber-400">Solar Dryer Presence</span>
        </Tag>
        <p className="text-[11px] sm:text-xs text-white/60 truncate">{subtitle}</p>
      </div>
    </div>
  );
}
