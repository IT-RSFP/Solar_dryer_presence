/**
 * The Impact Report view.
 *
 * Data comes live from the Apps Script endpoint (see `useImpactData`); the
 * bundled snapshot is only ever a labelled fallback. The arithmetic lives in
 * `src/lib/impactReport.ts` and is shared with the standalone HTML report, so
 * the figures here and there cannot drift.
 *
 * ── Colour ──
 * Green-led, and measured rather than chosen by eye. The report's green is now
 * an accent on the shared neutral canvas rather than a page-wide wash, so every
 * value was re-validated against the three surfaces it can land on — white
 * cards (#ffffff) and the shell gradient (slate-50 #f8fafc → slate-100 #f1f5f9).
 * Worst case is quoted last; the ramp survived the reskin unchanged:
 *
 *   series      #059669  emerald-600   3.77:1 white · 3.60:1 · 3.44:1
 *   seriesDeep  #047857  emerald-700   5.48:1 · 5.24:1 · 5.01:1
 *   track       #d1fae5  emerald-100   meter track — a lighter step of the
 *                                      same ramp, deliberately recessive
 *   grid        #e2e8f0  slate-200     hairline, solid, recessive
 *   figure ink  #0f172a  slate-900     17.85:1 · 17.06:1 · 16.30:1
 *   label ink   #475569  slate-600      7.58:1 ·  7.24:1 ·  6.92:1
 *
 * Marks are a single series throughout, so one hue is correct and no legend is
 * needed — each panel's heading names what is plotted. Text never wears the
 * data colour. SDG panels keep the UN's official goal colours, which are
 * canonical and not ours to restyle.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Globe2,
  HandCoins,
  Leaf,
  Loader2,
  MapPin,
  Maximize2,
  Presentation,
  RefreshCw,
  Sprout,
  Sun,
  Target,
  TrendingUp,
  Users,
  Wheat,
  Zap,
} from "lucide-react";
import { useImpactData } from "../hooks/useImpactData";
import { BrandMark } from "./BrandMark";
import {
  buildImpactReport,
  buildPeriodOptions,
  fmt,
} from "../lib/impactReport";
import type {
  BarRow,
  Gauge,
  ImpactReportModel,
  KpiCard,
  RegionGroup,
  SeriesPoint,
} from "../lib/impactReport";

/** Validated tokens — see the colour note above before changing any of these. */
const VIZ = {
  series: "#059669",
  seriesDeep: "#047857",
  track: "#d1fae5",
  grid: "#e2e8f0",
  surface: "#ffffff",
} as const;

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-04" → "Apr 26" */
const shortMonth = (label: string) => {
  const [y, m] = label.split("-");
  return `${MONTHS_SHORT[+m - 1] ?? m} ${y.slice(2)}`;
};

/** "2026-04" → "April 2026" */
const longMonth = (label: string) => {
  const [y, m] = label.split("-");
  return `${MONTHS_LONG[+m - 1] ?? m} ${y}`;
};

/** "4 minutes ago", for the age of a cached copy. */
function relativeTime(when: Date | null): string {
  if (!when) return "earlier";
  const seconds = Math.max(0, Math.round((Date.now() - when.getTime()) / 1000));
  const [value, unit] =
    seconds < 60 ? [seconds, "second"]
    : seconds < 3600 ? [Math.round(seconds / 60), "minute"]
    : seconds < 86_400 ? [Math.round(seconds / 3600), "hour"]
    : [Math.round(seconds / 86_400), "day"];
  return value <= 0 ? "just now" : `${value} ${unit}${value === 1 ? "" : "s"} ago`;
}

/** "2026-09-30" → "30 September 2026" */
const longDate = (isoDate: string) => {
  const [y, m, d] = isoDate.split("-");
  return `${+d} ${MONTHS_LONG[+m - 1] ?? m} ${y}`;
};

// ── Axis helpers ──

/** Round an axis up to clean steps, so ticks read 0 / 200 / 400, never 0 / 183. */
function niceTicks(rawMax: number, count = 4): { max: number; ticks: number[] } {
  if (!(rawMax > 0)) return { max: 1, ticks: [0, 1] };
  const rough = rawMax / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalised = rough / magnitude;
  const step =
    (normalised <= 1 ? 1 : normalised <= 2 ? 2 : normalised <= 2.5 ? 2.5 : normalised <= 5 ? 5 : 10) *
    magnitude;
  const max = Math.ceil(rawMax / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step / 2; v += step) ticks.push(Number(v.toPrecision(12)));
  return { max, ticks };
}

/** Full numbers under 10,000; compact above. One style per axis. */
function axisLabel(value: number, axisMax: number): string {
  if (value === 0) return "0";
  if (axisMax < 10_000) return value.toLocaleString("en-IN", { maximumFractionDigits: 1 });
  if (axisMax >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString("en-IN", { maximumFractionDigits: 1 })}M`;
  }
  return `${(value / 1000).toLocaleString("en-IN", { maximumFractionDigits: 1 })}K`;
}

// ── Shared chrome ──

function Panel({
  title,
  subtitle,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-white rounded-2xl ring-1 ring-slate-900/5 shadow-sm hover:shadow-md transition-shadow duration-300 p-5 sm:p-6 ${className}`}
    >
      <h3 className="text-sm font-semibold text-slate-900 tracking-tight">{title}</h3>
      {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

/** KPI stat tile. Proportional figures — tabular-nums is for columns, not display numbers. */
function StatTile({ card, icon: Icon }: { card: KpiCard; icon: typeof Leaf }) {
  return (
    <div className="bg-white rounded-2xl ring-1 ring-slate-900/5 shadow-sm hover:shadow-md transition-all duration-300 border-l-4 border-l-emerald-600 p-5 group">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider leading-snug">
          {card.label}
        </span>
        <span className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0 group-hover:bg-emerald-100 transition-colors">
          <Icon className="w-[18px] h-[18px] text-emerald-700" strokeWidth={1.8} />
        </span>
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="text-3xl font-bold text-slate-900">{fmt(card.value)}</span>
        {card.unit && <span className="text-sm font-medium text-slate-500">{card.unit}</span>}
      </div>
    </div>
  );
}

// ── Monthly chart ──

const CHART_W = 720;
const CHART_H = 260;
const PAD = { top: 16, right: 14, bottom: 34, left: 56 };
const PLOT_W = CHART_W - PAD.left - PAD.right;
const PLOT_H = CHART_H - PAD.top - PAD.bottom;

/**
 * Monthly bars or a line with an area wash. One series, so no legend; the
 * panel heading names the measure. Hover is on by default — an invisible band
 * per month gives a hit target far larger than the mark itself.
 */
function TimeChart({
  data,
  unit,
  line = false,
}: {
  data: SeriesPoint[];
  unit?: string;
  line?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);

  const { max, ticks } = useMemo(
    () => niceTicks(Math.max(...data.map((p) => p.value ?? 0), 0)),
    [data]
  );

  const band = PLOT_W / data.length;
  const x = (i: number) => PAD.left + band * (i + 0.5);
  const y = (v: number) => PAD.top + PLOT_H * (1 - v / max);
  const barWidth = Math.min(24, band * 0.62);
  const labelEvery = Math.max(1, Math.ceil(data.length / 7));

  const points = data.map((p, i) => [x(i), y(p.value ?? 0)] as const);
  const active = hover == null ? null : data[hover];

  // Consecutive runs of reported months. A gap breaks the line rather than
  // being bridged, so a missing month never reads as an interpolated value.
  const baseline = PAD.top + PLOT_H;
  const runs: [number, number][][] = [];
  let run: [number, number][] = [];
  data.forEach((p, i) => {
    if (p.value == null) {
      if (run.length) runs.push(run);
      run = [];
      return;
    }
    run.push([points[i][0], points[i][1]]);
  });
  if (run.length) runs.push(run);

  const linePath = (pts: [number, number][]) =>
    pts.map(([px, py], i) => `${i ? "L" : "M"}${px} ${py}`).join(" ");
  const areaPath = (pts: [number, number][]) =>
    `${linePath(pts)}L${pts[pts.length - 1][0]} ${baseline}L${pts[0][0]} ${baseline}Z`;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} className="w-full h-auto" role="img">
        {/* Gridlines — hairline, solid, recessive */}
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={CHART_W - PAD.right}
              y1={y(t)}
              y2={y(t)}
              stroke={VIZ.grid}
              strokeWidth={1}
            />
            <text
              x={PAD.left - 10}
              y={y(t) + 4}
              textAnchor="end"
              fontSize={11}
              fill="#64748b"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {axisLabel(t, max)}
            </text>
          </g>
        ))}

        {/* Area wash — the series hue at 10%, never a saturated block */}
        {line &&
          runs.map((pts, i) =>
            pts.length > 1 ? (
              <path key={`area${i}`} d={areaPath(pts)} fill={VIZ.series} fillOpacity={0.1} />
            ) : null
          )}

        {line
          ? runs.map((pts, i) =>
              pts.length > 1 ? (
                <path
                  key={i}
                  d={linePath(pts)}
                  fill="none"
                  stroke={VIZ.series}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : (
                // A lone reported month between gaps still has to be visible.
                <circle
                  key={i}
                  cx={pts[0][0]}
                  cy={pts[0][1]}
                  r={4}
                  fill={VIZ.series}
                  stroke={VIZ.surface}
                  strokeWidth={2}
                />
              )
            )
          : data.map((p, i) =>
              p.value == null ? null : (
                // 4px rounded data-end, square at the baseline.
                <rect
                  key={i}
                  x={x(i) - barWidth / 2}
                  y={y(p.value)}
                  width={barWidth}
                  height={Math.max(0, PAD.top + PLOT_H - y(p.value))}
                  rx={4}
                  ry={4}
                  fill={VIZ.series}
                  opacity={hover == null || hover === i ? 1 : 0.45}
                  style={{ transition: "opacity 120ms" }}
                />
              )
            )}

        {/* Square off the rounded bottom corners so bars sit on the baseline. */}
        {!line &&
          data.map((p, i) =>
            p.value == null || p.value <= 0 ? null : (
              <rect
                key={`foot${i}`}
                x={x(i) - barWidth / 2}
                y={PAD.top + PLOT_H - 4}
                width={barWidth}
                height={4}
                fill={VIZ.series}
                opacity={hover == null || hover === i ? 1 : 0.45}
              />
            )
          )}

        {/* Crosshair + ringed marker on the hovered month */}
        {active && hover != null && active.value != null && (
          <>
            {line && (
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={PAD.top}
                y2={PAD.top + PLOT_H}
                stroke={VIZ.seriesDeep}
                strokeWidth={1}
                strokeOpacity={0.35}
              />
            )}
            <circle
              cx={x(hover)}
              cy={y(active.value)}
              r={5}
              fill={VIZ.series}
              stroke={VIZ.surface}
              strokeWidth={2}
            />
          </>
        )}

        {/* Baseline */}
        <line
          x1={PAD.left}
          x2={CHART_W - PAD.right}
          y1={PAD.top + PLOT_H}
          y2={PAD.top + PLOT_H}
          stroke="#cbd5e1"
          strokeWidth={1}
        />

        {data.map((p, i) =>
          i % labelEvery === 0 ? (
            <text
              key={`x${i}`}
              x={x(i)}
              y={CHART_H - 12}
              textAnchor="middle"
              fontSize={11}
              fill="#64748b"
            >
              {shortMonth(p.label)}
            </text>
          ) : null
        )}

        {/* Hit targets — a full-height band per month, wider than any mark */}
        {data.map((_, i) => (
          <rect
            key={`hit${i}`}
            x={PAD.left + band * i}
            y={PAD.top}
            width={band}
            height={PLOT_H}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover((h) => (h === i ? null : h))}
          />
        ))}
      </svg>

      {active && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg whitespace-nowrap"
          style={{
            left: `${(x(hover!) / CHART_W) * 100}%`,
            top: `${((y(active.value ?? 0) - 12) / CHART_H) * 100}%`,
          }}
        >
          <span className="font-semibold">{longMonth(active.label)}</span>
          <span className="mx-1.5 text-slate-500">·</span>
          {active.value == null ? (
            <span className="text-slate-300">no data</span>
          ) : (
            <span style={{ fontVariantNumeric: "tabular-nums" }}>
              {fmt(active.value)}
              {unit ? ` ${unit}` : ""}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// ── Horizontal bars ──

function RankedBars({ rows, unit }: { rows: BarRow[]; unit?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="space-y-4">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="flex items-baseline justify-between gap-4 mb-1.5">
            <span className="text-sm text-slate-600">{r.label}</span>
            <span
              className="text-sm font-semibold text-slate-900"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {fmt(r.value)}
              {unit ? <span className="ml-1 font-normal text-slate-500">{unit}</span> : null}
            </span>
          </div>
          <div
            className="h-5 rounded-[4px] bg-emerald-50 overflow-hidden"
            role="img"
            aria-label={`${r.label}: ${fmt(r.value)}`}
          >
            <div
              className="h-full rounded-r-[4px] bg-emerald-600"
              style={{ width: `${Math.max(r.value > 0 ? 0.8 : 0, (100 * r.value) / max)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Gauge ──

/** Half-doughnut meter: emerald fill on a lighter step of the same ramp. */
function GaugeDial({ gauge }: { gauge: Gauge }) {
  const arc = "M30 122 A92 92 0 0 1 210 122";
  return (
    <div className="text-center">
      <svg viewBox="0 0 240 150" className="w-full h-auto max-h-[180px]" role="img">
        <path d={arc} pathLength={100} fill="none" stroke={VIZ.track} strokeWidth={16} strokeLinecap="round" />
        <path
          d={arc}
          pathLength={100}
          fill="none"
          stroke={VIZ.series}
          strokeWidth={16}
          strokeLinecap="round"
          strokeDasharray={`${Math.max(0, Math.min(100, gauge.percent))} 100`}
        />
        <text x={120} y={116} textAnchor="middle" fontSize={40} fontWeight={700} fill="#0f172a">
          {fmt(gauge.percent)}%
        </text>
      </svg>
      <p className="text-xs text-slate-500 -mt-1">{gauge.caption}</p>
    </div>
  );
}

// ── Geographical reach ──

function Regions({ groups }: { groups: RegionGroup[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const all = groups.flatMap((g) => g.rows);
  const max = Math.max(1, ...all.map((r) => r.units));
  const active = all.find((r) => r.name === selected) ?? null;

  return (
    <div>
      {groups.map((group) => (
        <div key={group.label} className="mb-5 last:mb-0">
          <div className="flex items-baseline justify-between mb-2">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              {group.label}
            </h4>
            <span className="text-[11px] text-slate-400">
              0 — {fmt(max)} standard units
            </span>
          </div>
          <div className="space-y-0.5">
            {group.rows.map((r) => {
              const on = r.name === active?.name;
              return (
                <button
                  key={r.name}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSelected(on ? null : r.name)}
                  className={`w-full grid grid-cols-[minmax(84px,150px)_1fr_auto] items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                    on ? "bg-emerald-50" : "hover:bg-emerald-50/60"
                  }`}
                >
                  <span className="text-sm text-slate-700 break-words">{r.name}</span>
                  <span className="h-5 rounded-[4px] bg-emerald-50 overflow-hidden">
                    <span
                      className={`block h-full rounded-r-[4px] ${on ? "bg-emerald-700" : "bg-emerald-600"}`}
                      style={{ width: `${Math.max(r.units > 0 ? 0.8 : 0, (100 * r.units) / max)}%` }}
                    />
                  </span>
                  <span
                    className="text-sm font-semibold text-slate-900 text-right w-14"
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {fmt(r.units)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {active && (
        <div className="mt-3 rounded-xl bg-emerald-50 ring-1 ring-emerald-600/15 px-4 py-3 text-sm text-emerald-900">
          <strong className="font-semibold">{active.name}</strong> · {fmt(active.units)} standard
          units · {fmt(active.share)}% of mapped units in the selected period
        </div>
      )}
    </div>
  );
}

// ── Sections ──

interface Section {
  title: string;
  icon: typeof Leaf;
  blurb: string;
  visible: boolean;
  body: React.ReactNode;
}

const OVERVIEW_ICONS = [Users, TrendingUp, Leaf, Globe2, Wheat];
const ENVIRONMENT_ICONS = [Sprout, Wheat, Leaf, Globe2, Zap];

function buildSections(r: ImpactReportModel): Section[] {
  const has = (s: SeriesPoint[]) => s.some((p) => Number.isFinite(p.value as number));
  const lossChart = has(r.lossSeries);
  const freshChart = has(r.freshSeries);
  const entChart = has(r.entrepreneurSeries);
  const jobChart = has(r.jobSeries);
  const unitsChart = has(r.unitsSeries);
  const hasRegions = r.regionCount > 0;

  return [
    {
      title: "Impact at a glance",
      icon: Target,
      blurb: "The headline figures for the selected reporting period.",
      visible: r.overview.length > 0 || !!r.womenEntrepreneurs || !!r.womenJobs,
      body: (
        /*
         * Gender balance sits beside the headline tiles rather than below
         * them, so promoting it to the top does not push the other at-a-glance
         * figures off the first screen. Below `lg` the two stack, tiles first.
         */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {r.overview.length > 0 && (
            <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {r.overview.map((c, i) => (
                <StatTile key={c.label} card={c} icon={OVERVIEW_ICONS[i] ?? Leaf} />
              ))}
            </div>
          )}
          {(r.womenEntrepreneurs || r.womenJobs) && (
            <Panel
              title="Gender balance"
              subtitle="Share of women among those reached"
              className={r.overview.length > 0 ? "" : "lg:col-span-3"}
            >
              <div className="grid grid-cols-2 gap-3">
                {r.womenEntrepreneurs && (
                  <div>
                    <p className="text-xs font-medium text-slate-600 text-center mb-1">
                      Among entrepreneurs
                    </p>
                    <GaugeDial gauge={r.womenEntrepreneurs} />
                  </div>
                )}
                {r.womenJobs && (
                  <div>
                    <p className="text-xs font-medium text-slate-600 text-center mb-1">
                      Among direct jobs
                    </p>
                    <GaugeDial gauge={r.womenJobs} />
                  </div>
                )}
              </div>
            </Panel>
          )}
        </div>
      ),
    },
    {
      title: "Environmental impact",
      icon: Leaf,
      blurb: "Food preserved, emissions avoided and processing potential.",
      visible: r.environment.length > 0 || lossChart || freshChart,
      body: (
        <div className="space-y-4">
          {r.environment.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {r.environment.map((c, i) => (
                <StatTile key={c.label} card={c} icon={ENVIRONMENT_ICONS[i] ?? Leaf} />
              ))}
            </div>
          )}
          {(lossChart || freshChart) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {lossChart && (
                <Panel title="Food loss avoided" subtitle="Monthly, tonnes · reported in the Impact MIS">
                  <TimeChart data={r.lossSeries} unit="MT" line />
                </Panel>
              )}
              {freshChart && (
                <Panel
                  title="Fresh produce processing potential"
                  subtitle="Monthly, tonnes · modelled from installed capacity"
                >
                  <TimeChart data={r.freshSeries} unit="MT" line />
                </Panel>
              )}
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Social & livelihood impact",
      icon: Users,
      blurb: "Entrepreneurs engaged, jobs created and who is doing the work.",
      visible: r.socialBars.length > 0 || r.workforceBars.length > 0 || entChart || jobChart,
      body: (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {r.socialBars.length > 0 && (
            <Panel
              title="Livelihood generation"
              subtitle="Reported reach · indicators may overlap, so do not add them together"
            >
              <RankedBars rows={r.socialBars} />
            </Panel>
          )}
          {r.workforceBars.length > 0 && (
            <Panel title="Workforce" subtitle="Headcount in the latest reported month">
              <RankedBars rows={r.workforceBars} />
            </Panel>
          )}
          {/* Gender balance was moved up into "Impact at a glance". */}
          {entChart && (
            <Panel title="Entrepreneur engagements" subtitle="Monthly">
              <TimeChart data={r.entrepreneurSeries} />
            </Panel>
          )}
          {jobChart && (
            <Panel title="Direct jobs reported" subtitle="Monthly">
              <TimeChart data={r.jobSeries} />
            </Panel>
          )}
        </div>
      ),
    },
    {
      title: "Economic impact",
      icon: HandCoins,
      blurb: "Modelled income potential, not verified earnings.",
      visible: r.economic.length > 0,
      body: (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {r.economic.map((c) => (
            <StatTile key={c.label} card={c} icon={HandCoins} />
          ))}
        </div>
      ),
    },
    {
      title: "Technology & geographical reach",
      icon: MapPin,
      blurb: "Where the dryers are and how the fleet has grown.",
      visible: r.tech.length > 0 || hasRegions || unitsChart,
      body: (
        <div className="space-y-4">
          {r.tech.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {r.tech.map((c, i) => (
                <StatTile key={c.label} card={c} icon={i === 0 ? Sun : MapPin} />
              ))}
            </div>
          )}
          {(hasRegions || unitsChart) && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {hasRegions && (
                <Panel
                  title="Geographical impact & reach"
                  subtitle="Standard dryer units by location · select a bar for its share"
                  className="lg:col-span-2"
                >
                  <Regions groups={r.regionGroups} />
                </Panel>
              )}
              {unitsChart && (
                <Panel title="Standard dryer units" subtitle="Monthly">
                  <TimeChart data={r.unitsSeries} />
                </Panel>
              )}
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Our contribution to global sustainable development",
      icon: Globe2,
      blurb: "Mapped to the UN Sustainable Development Goals.",
      visible: r.sdgGroups.length > 0,
      body: (
        /*
         * Flex-wrap rather than a grid. How many goals appear depends on the
         * period — one with no reported data drops out — so a fixed 3-column
         * grid leaves whatever lands on the last row stranded at the left.
         * `justify-center` centres any incomplete row at any count, and the
         * widths are the grid tracks the cards would have had: an n-th of the
         * row, less that card's share of the 1rem gap.
         */
        <div className="flex flex-wrap justify-center gap-4">
          {r.sdgGroups.map((g) => (
            <div
              key={g.goal}
              className="flex flex-col w-full sm:w-[calc(50%_-_0.5rem)] lg:w-[calc(33.333%_-_0.667rem)] bg-white rounded-2xl ring-1 ring-slate-900/5 shadow-sm hover:shadow-md transition-shadow p-5 overflow-hidden"
              style={{ borderTop: `5px solid ${g.color}` }}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold text-white shrink-0"
                  style={{ backgroundColor: g.color }}
                >
                  {g.goal}
                </span>
                <h3 className="text-sm font-semibold text-slate-900 leading-tight">{g.goalName}</h3>
              </div>
              {/*
                Cards in a row stretch to a common height, so a one-metric card
                beside a two-metric one would sit top-heavy with dead space
                below. Centring the block in the space left over evens them out.
              */}
              <div className="mt-4 flex-1 flex flex-col justify-center gap-3">
                {g.metrics.map((m) => (
                  <div key={m.label}>
                    <div className="text-2xl font-bold text-slate-900">{m.display}</div>
                    <div className="text-xs text-slate-500">{m.label}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ),
    },
  ];
}

// ── The view ──

export function ImpactReport({ onBack }: { onBack: () => void }) {
  const { data, source, loading, error, fetchedAt, configured, reload } = useImpactData();
  const [period, setPeriod] = useState("all");
  const [presenting, setPresenting] = useState(false);
  const [slide, setSlide] = useState(0);

  const periodOptions = useMemo(() => buildPeriodOptions(data), [data]);

  /**
   * A period chosen against one payload may not exist in the next — the
   * dropdown is built from the sheet's cutoff, which can move. Resolving it
   * during render means there is never an invalid period in state to correct.
   */
  const activePeriod = periodOptions.some((o) => o.value === period) ? period : "all";
  const report = useMemo(() => buildImpactReport(data, activePeriod), [data, activePeriod]);
  const sections = useMemo(() => buildSections(report), [report]);
  const available = useMemo(() => sections.filter((s) => s.visible), [sections]);

  const current = Math.max(0, Math.min(slide, available.length - 1));
  const shown = presenting ? available.slice(current, current + 1) : available;

  const go = useCallback((delta: number) => {
    setSlide((s) => s + delta);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (presenting) setPresenting(false);
        else onBack();
        return;
      }
      if (!presenting) return;
      if (["SELECT", "INPUT", "BUTTON"].includes(document.activeElement?.tagName ?? "")) return;
      if (e.key === "ArrowRight" && current < available.length - 1) go(1);
      if (e.key === "ArrowLeft" && current > 0) go(-1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [presenting, current, available.length, go, onBack]);

  const toggleFullScreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      /* Full screen can be refused; the report stays usable without it. */
    }
  };

  // The one hero figure on this view — the single number the report leads with.
  const hero =
    report.overview.find((c) => c.label.startsWith("Food loss avoided")) ??
    report.environment.find((c) => c.label.startsWith("Fresh produce")) ??
    report.overview[0];

  const firstLoad = loading && fetchedAt === null && error === null;

  if (firstLoad) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-4">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
        <p className="text-sm text-slate-600">Fetching live impact data…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* ── Header ──
          Brand tier and report identity share one band. They used to be two
          stacked dark slabs — slate under emerald, each shaded from its own
          corner — which read as two applications bolted together. One surface,
          one gradient, a hairline between the tiers.

          Not sticky: at this height it would eat the screen. The controls bar
          below takes the sticky slot instead, since period and refresh are what
          you reach for while reading, not the wordmark.

          The company name is deliberately not repeated as an eyebrow here; the
          wordmark states it one line above. */}
      <header className="bg-gradient-to-br from-slate-900 via-emerald-900 to-teal-800 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="py-4 flex items-center gap-4">
            <BrandMark subtitle="Environmental, social and economic impact report" />

            {/*
              One slot, two jobs: the way out of the report sits exactly where
              the way in was, so it is never hunted for.
            */}
            <button
              onClick={onBack}
              className="ml-auto shrink-0 inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 px-3 py-2 text-xs sm:text-sm font-semibold text-white transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400/50"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={2} />
              <span className="hidden sm:inline">Back to Dashboard</span>
              <span className="sm:hidden">Back</span>
            </button>
          </div>

          {/*
            Two columns from `lg` up, with the hero figure beside the title
            rather than beneath it. Stacked, the hero ate roughly 100px more
            height than the section below it could spare, which is what pushed
            the at-a-glance figures off the opening screen.
          */}
          {!presenting && (
            <div className="border-t border-white/10 py-6 sm:py-7 lg:flex lg:items-end lg:justify-between lg:gap-10">
              <div className="min-w-0">
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
                  Impact in action
                </h1>
                <p className="mt-2 text-emerald-100/85 text-sm sm:text-base">
                  Environmental sustainability · Rural livelihoods · Inclusive growth
                </p>
              </div>

              {hero && (
                <div className="mt-6 lg:mt-0 shrink-0 lg:text-right">
                  <div className="text-4xl sm:text-5xl font-bold tracking-tight">
                    {fmt(hero.value)}
                    {hero.unit && (
                      <span className="ml-2 text-xl sm:text-2xl font-semibold text-emerald-200">
                        {hero.unit}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 text-emerald-200/90 text-sm">{hero.label}</div>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/*
        ── Stale-data warning ──
        A cached copy that is still revalidating gets the quiet "updating" pill
        in the controls bar instead of this, since it is about to be replaced.
        It is only promoted to a warning once the refresh has actually failed.
      */}
      {(source === "snapshot" || (source === "cache" && !loading)) && (
        <div className="bg-amber-50 border-b border-amber-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold text-amber-900">
                {source === "cache"
                  ? `Could not refresh — showing a copy saved ${relativeTime(fetchedAt)}`
                  : configured
                    ? "Live data unavailable — showing the last published snapshot"
                    : "Not connected to the live sheet — showing the bundled snapshot"}
              </p>
              <p className="text-amber-800 mt-0.5">
                {source === "cache" ? (
                  <>
                    These are the figures from the last successful fetch
                    {fetchedAt && <> at <strong>{fetchedAt.toLocaleString()}</strong></>}, not
                    current ones.
                  </>
                ) : (
                  <>
                    These figures cover data up to{" "}
                    <strong>
                      {report.cutoff ? longDate(report.cutoff) : "the approved cutoff"}
                    </strong>{" "}
                    and may be out of date.
                  </>
                )}
                {error && <span className="block mt-0.5 text-amber-700">{error}</span>}
              </p>
            </div>
            {/*
              Retry only exists when there is an endpoint to retry. Without one
              the button would be a no-op, which is worse than no button.
            */}
            {configured && (
              <button
                onClick={reload}
                disabled={loading}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                Retry
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Controls ── */}
      <div className="sticky top-0 z-40 bg-white/85 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center gap-2.5 text-sm">
          <select
            aria-label="Reporting period"
            value={activePeriod}
            onChange={(e) => setPeriod(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition"
          >
            {periodOptions.map((o) => (
              <option value={o.value} key={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <button
            onClick={reload}
            disabled={loading || !configured}
            title={configured ? "Re-fetch live data" : "No live endpoint is configured"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 disabled:opacity-60 disabled:cursor-not-allowed px-3 py-1.5 font-medium text-slate-700 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            onClick={() => {
              setPresenting((p) => !p);
              setSlide(0);
              window.scrollTo({ top: 0 });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 px-3 py-1.5 font-medium text-slate-700 transition-colors"
          >
            <Presentation className="w-4 h-4" />
            {presenting ? "Exit presentation" : "Presentation"}
          </button>

          {presenting && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 ring-1 ring-emerald-600/15 px-1 py-0.5">
              <button
                onClick={() => go(-1)}
                disabled={current === 0}
                aria-label="Previous section"
                className="p-1.5 rounded-md hover:bg-emerald-100 disabled:opacity-40 disabled:hover:bg-transparent text-emerald-800 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span
                className="px-1 text-xs font-semibold text-emerald-900"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {current + 1} / {available.length}
              </span>
              <button
                onClick={() => go(1)}
                disabled={current >= available.length - 1}
                aria-label="Next section"
                className="p-1.5 rounded-md hover:bg-emerald-100 disabled:opacity-40 disabled:hover:bg-transparent text-emerald-800 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                onClick={toggleFullScreen}
                aria-label="Toggle full screen"
                className="p-1.5 rounded-md hover:bg-emerald-100 text-emerald-800 transition-colors"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </span>
          )}

          <span className="ml-auto flex items-center gap-2 text-xs text-slate-500">
            {source === "live" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 text-emerald-800 px-2.5 py-1 font-medium ring-1 ring-emerald-600/15">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Live
                {fetchedAt && ` · ${fetchedAt.toLocaleTimeString()}`}
              </span>
            )}
            {/*
              A cached copy is on screen and the live fetch is in flight. Say
              so plainly: it is neither live nor a failure, and it is about to
              be replaced.
            */}
            {source === "cache" && loading && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 text-slate-600 px-2.5 py-1 font-medium ring-1 ring-slate-900/10">
                <Loader2 className="w-3 h-3 animate-spin" />
                Showing saved copy · updating…
              </span>
            )}
            <span className="hidden sm:inline">{report.coverage}</span>
          </span>
        </div>
      </div>

      {/* ── Sections ── */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
        {shown.map((section) => {
          const callouts = report.highlights[section.title] ?? [];
          const Icon = section.icon;
          return (
            <section key={section.title}>
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-emerald-600/10 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-emerald-700" strokeWidth={1.8} />
                </span>
                <div className="min-w-0">
                  <h2
                    className={`font-bold tracking-tight text-slate-900 ${
                      presenting ? "text-2xl sm:text-4xl" : "text-xl sm:text-2xl"
                    }`}
                  >
                    {section.title}
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">{section.blurb}</p>
                </div>
              </div>

              {callouts.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
                  {callouts.slice(0, 2).map((h) => (
                    <div
                      key={h.title}
                      className="bg-white rounded-xl border-l-4 border-l-emerald-600 ring-1 ring-slate-900/5 shadow-sm px-5 py-4"
                    >
                      <b className="block text-base font-semibold text-emerald-900 mb-1">
                        {h.title}
                      </b>
                      <span className="text-sm text-slate-600 leading-relaxed">{h.body}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-5">{section.body}</div>
            </section>
          );
        })}

        <footer className="border-t border-slate-200 pt-6 text-xs text-slate-500">
          <p>
            Impact figures are based on recorded operational data, field assessments and
            standardized estimation methodologies.
          </p>
          <button
            onClick={onBack}
            className="mt-4 inline-flex items-center gap-1.5 text-emerald-700 hover:text-emerald-900 font-medium transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to the presence dashboard
          </button>
        </footer>
      </main>
    </div>
  );
}
