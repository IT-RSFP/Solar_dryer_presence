/**
 * Impact-report arithmetic.
 *
 * A direct port of the calculation half of
 * `src/components/RSFP_Impact_V12.html` — the standalone report that is
 * published from Apps Script. Everything here is pure: given the snapshot in
 * `src/data/impactData.ts` and a reporting period, it returns the finished
 * numbers, labels and groupings, and `ImpactReport.tsx` only lays them out.
 *
 * Formulas, rounding, hide-when-empty rules and wording are kept identical to
 * the HTML file on purpose. If a figure changes there, change it here too.
 */

import type { ImpactData, SocialRow } from "../data/impactData";

// ── Date and number helpers (same semantics as the HTML report) ──

const DAY = 86400000;

/** Dates in the snapshot are plain dates; parse them as UTC midnight. */
export const toDate = (s: string | number): Date =>
  new Date(String(s).slice(0, 10) + "T00:00:00Z");

export const iso = (d: Date): string => d.toISOString().slice(0, 10);

const addDays = (d: Date, n: number): Date => new Date(+d + n * DAY);

/** The same calendar date, n years later or earlier (UTC). */
const addYears = (d: Date, n: number): Date => {
  const a = new Date(d);
  a.setUTCFullYear(a.getUTCFullYear() + n);
  return a;
};

/** Indian fiscal year: April–March, labelled by its starting year. */
const fiscalYear = (d: Date): number =>
  d.getUTCFullYear() - (d.getUTCMonth() < 3 ? 1 : 0);

const startOfNextMonth = (d: Date): Date =>
  new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));

/** Indian-format number, or an empty string when there is nothing to show. */
export const fmt = (n: number | null | undefined): string =>
  n == null || !Number.isFinite(n)
    ? ""
    : n.toLocaleString("en-IN", { maximumFractionDigits: 1 });

/** The first month of recorded historical sales. */
const HISTORY_START = "2022-07-01";

// ── Shapes handed to the view ──

export interface PeriodOption {
  value: string;
  label: string;
}

export interface KpiCard {
  label: string;
  value: number;
  unit?: string;
}

export interface BarRow {
  label: string;
  value: number;
}

export interface SeriesPoint {
  label: string;
  value: number | null;
}

export interface Gauge {
  /** Percentage, already clamped for the arc but not for the printed value. */
  percent: number;
  /** "12 women · 30 men · 42 total" — omits whichever parts are missing. */
  caption: string;
}

export interface RegionRow {
  name: string;
  units: number;
  /** Share of all mapped units in the period, as a percentage. */
  share: number;
}

export interface RegionGroup {
  label: string;
  rows: RegionRow[];
}

export interface SdgMetric {
  label: string;
  /** Pre-formatted value with its unit, e.g. "57.3 %" or "432 farmers". */
  display: string;
}

export interface SdgGroup {
  goal: number;
  goalName: string;
  color: string;
  metrics: SdgMetric[];
}

export interface Highlight {
  title: string;
  body: string;
}

export interface ImpactReportModel {
  overview: KpiCard[];
  environment: KpiCard[];
  economic: KpiCard[];
  tech: KpiCard[];
  socialBars: BarRow[];
  workforceBars: BarRow[];
  womenEntrepreneurs: Gauge | null;
  womenJobs: Gauge | null;
  lossSeries: SeriesPoint[];
  freshSeries: SeriesPoint[];
  entrepreneurSeries: SeriesPoint[];
  jobSeries: SeriesPoint[];
  unitsSeries: SeriesPoint[];
  regionGroups: RegionGroup[];
  /** Largest location total, used to scale every bar. */
  regionMax: number;
  regionCount: number;
  sdgGroups: SdgGroup[];
  /** Callouts keyed by the section heading they sit under. */
  highlights: Record<string, Highlight[]>;
  coverage: string;
  /** The approved reporting end from the sheet's config, as `YYYY-MM-DD`. */
  cutoff: string;
}

/** Indian states and union territories, including spellings seen in the data. */
const INDIAN_REGIONS = new Set(
  (
    "andhra pradesh|arunachal pradesh|assam|bihar|chhattisgarh|goa|gujarat|" +
    "haryana|himachal pradesh|jharkhand|karnataka|kerala|madhya pradesh|" +
    "maharashtra|manipur|meghalaya|mizoram|nagaland|odisha|orissa|punjab|" +
    "rajasthan|sikkim|tamil nadu|telangana|tripura|uttar pradesh|uttarakhand|" +
    "west bengal|delhi|jammu and kashmir|jammu & kashmir|ladakh|chandigarh|" +
    "puducherry|andaman and nicobar islands|lakshadweep|" +
    "dadra and nagar haveli and daman and diu"
  ).split("|")
);

/**
 * SDG goals withheld from the report.
 *
 * Zero Hunger (2) is excluded by request. The mapping still arrives from the
 * endpoint — this is a decision about what the app presents, not about what
 * the sheet publishes, so the standalone HTML report at /exec still shows it.
 *
 * The durable alternative is an "SDG Mapping" tab in the spreadsheet with
 * `enabled = FALSE` on that row: `getImpactData()` already prefers that tab
 * over its built-in fallback list, and both reports honour the flag. That
 * would move the choice to the people who own the data. See the note in
 * `src/data/impactData.ts` about the tab being absent today.
 */
const EXCLUDED_SDG_GOALS = new Set<number>([2]);

const SDG_COLORS: Record<number, string> = {
  2: "#DDA63A",
  5: "#FF3A21",
  7: "#FCC30B",
  8: "#A21942",
  12: "#BF8B2E",
  13: "#3F7E44",
};

/**
 * The reporting-period dropdown: all time, then each fiscal year with its
 * quarters, then every month from the first historical month to the cutoff.
 */
export function buildPeriodOptions(data: ImpactData): PeriodOption[] {
  const config = Object.fromEntries(data.config.map((r) => [r[0], r[1]]));
  const end = toDate(config.cutoff as string);
  const options: PeriodOption[] = [
    { value: "all", label: "All Time (2022 onwards)" },
  ];

  for (let y = fiscalYear(end); y >= 2022; y--) {
    options.push({
      value: "fy:" + y,
      label: "FY " + y + "–" + String(y + 1).slice(-2),
    });
    for (let q = 0; q < 4; q++) {
      const d = new Date(Date.UTC(y, 3 + q * 3, 1));
      if (d <= end) {
        options.push({ value: "q:" + iso(d), label: "FY " + y + " Q" + (q + 1) });
      }
    }
  }

  for (let d = toDate(HISTORY_START); d <= end; d = startOfNextMonth(d)) {
    options.push({ value: "m:" + iso(d), label: iso(d).slice(0, 7) });
  }

  return options;
}

/** Resolves a dropdown value into the half-open window `[start, end)`. */
function periodWindow(
  data: ImpactData,
  period: string
): { start: Date; end: Date } {
  const config = Object.fromEntries(data.config.map((r) => [r[0], r[1]]));
  let start = toDate(HISTORY_START);
  // The cutoff is the last reportable day, so the window ends the day after.
  let end = addDays(toDate(config.cutoff as string), 1);

  if (period.startsWith("fy:")) {
    start = new Date(Date.UTC(+period.slice(3), 3, 1));
    end = new Date(Math.min(+end, +addYears(start, 1)));
  } else if (period !== "all") {
    start = toDate(period.slice(2));
    end = new Date(
      Math.min(
        +end,
        Date.UTC(
          start.getUTCFullYear(),
          start.getUTCMonth() + (period[0] === "q" ? 3 : 1),
          1
        )
      )
    );
  }

  return { start, end };
}

/** Builds every figure the report shows for one reporting period. */
export function buildImpactReport(
  data: ImpactData,
  period: string
): ImpactReportModel {
  const config = Object.fromEntries(data.config.map((r) => [r[0], r[1]]));
  /** Dryer capacity in kg → standard-unit equivalent. */
  const standardUnits = new Map<number, number>(data.master);
  const { start, end } = periodWindow(data, period);

  /** A config value counts as known only when it is a finite number. */
  const known = (k: string): boolean => {
    const v = config[k];
    return v !== "" && v != null && Number.isFinite(+v);
  };
  const num = (k: string): number => Number(config[k]);

  /**
   * Modelled throughput for a window: standard units sold inside it, plus
   * fresh-produce capacity from every dryer ever sold, de-rated by its age.
   */
  const calc = (a: Date, b: Date) => {
    let fresh = 0;
    let units = 0;
    const regions: Record<string, number> = {};

    for (const [month, capacityKg, quantity, location] of data.sales) {
      const d = toDate(month);

      if (d >= a && d < b) {
        const u = quantity * (standardUnits.get(capacityKg) as number);
        units += u;
        regions[location] = (regions[location] || 0) + u;
      }

      const ageBands: [Date, Date, number][] = [
        [d, addYears(d, 1), num("age0_pct")],
        [addYears(d, 1), addYears(d, 2), num("age1_pct")],
        [addYears(d, 2), b, num("age2_pct")],
      ];
      for (const [lo, hi, rate] of ageBands) {
        // Kept in the HTML report's exact operand order so the two copies
        // agree to the last floating-point digit.
        const overlapDays = Math.max(0, Math.min(+hi, +b) - Math.max(+lo, +a)) / DAY;
        fresh +=
          (((((overlapDays * quantity * capacityKg * num("operational_pct")) / 100) /
            num("cycle_days")) *
            rate) /
            100);
      }
    }

    return { fresh, units, regions };
  };

  /**
   * A reported MIS indicator over a window: summed, or the latest month's
   * reading when the indicator is a stock measure such as headcount.
   */
  const social = (
    indicator: string,
    a: Date = start,
    b: Date = end,
    latest = false
  ): number | null => {
    const rows: SocialRow[] = data.social
      .filter(
        (r) =>
          r[1] === indicator &&
          toDate(r[0]) >= a &&
          toDate(r[0]) < b &&
          (r[2] as number | string) !== "" &&
          r[2] != null
      )
      .sort((x, y) => x[0].localeCompare(y[0]));

    if (!rows.length) return null;
    return latest
      ? +rows[rows.length - 1][2]
      : rows.reduce((sum, r) => sum + +r[2], 0);
  };

  /** Reported units per month where available, modelled sales otherwise. */
  const unitsIn = (a: Date, b: Date): number => {
    let n = 0;
    for (let d = new Date(a); d < b; d = startOfNextMonth(d)) {
      const e = new Date(Math.min(+b, +startOfNextMonth(d)));
      n += social("Standard dryer units", d, e) ?? calc(d, e).units;
    }
    return n;
  };

  // ── Headline figures ──

  const v = calc(start, end);
  const ent = social("Entrepreneur engagements");
  const women = social("Women entrepreneur engagements");
  const jobs = social("Direct jobs reported");
  const womenJobsCount = social("Women direct jobs");
  const farmers = social("Small and marginal farmers (estimated)");
  const loss = social("Reported food loss kg");
  const ghg =
    loss == null || !known("ghg_factor") ? null : loss * num("ghg_factor");
  const modeled = known("loss_pct") ? (v.fresh * num("loss_pct")) / 100 : null;
  const gross = known("price") ? (v.fresh / num("fresh_ratio")) * num("price") : null;

  const finite = (rows: (KpiCard | null)[]): KpiCard[] =>
    rows.filter((r): r is KpiCard => r != null && Number.isFinite(r.value));

  const card = (
    label: string,
    value: number | null,
    unit?: string
  ): KpiCard | null => (value == null ? null : { label, value, unit });

  const overview = finite([
    card("Rural entrepreneur engagements", ent),
    card("Direct jobs reported", jobs),
    card("Food loss avoided · MIS", loss == null ? null : loss / 1000, "MT"),
    card("Estimated GHG avoided", ghg == null ? null : ghg / 1000, "MT CO₂e"),
    card("Small & marginal farmers · estimated", farmers),
  ]);

  const environment = finite([
    card("Fresh produce processing potential", v.fresh / 1000, "MT"),
    card("Dried output potential", v.fresh / num("fresh_ratio") / 1000, "MT"),
    card("Food loss avoided · modeled", modeled == null ? null : modeled / 1000, "MT"),
    card(
      "GHG avoided · modeled",
      modeled != null && known("ghg_factor") ? (modeled * num("ghg_factor")) / 1000 : null,
      "MT CO₂e"
    ),
    // Pending an approved net-electricity factor; shown once one is published.
    card("Electricity saved · modeled", null, "kWh"),
  ]);

  const economic = finite([
    card("Gross income potential", gross, "₹"),
    card(
      "Net income potential",
      gross != null && known("cost_pct") ? gross * (1 - num("cost_pct") / 100) : null,
      "₹"
    ),
  ]);

  const tech = finite([
    card("Standard dryer units", unitsIn(start, end)),
    card(
      "Locations reached",
      Object.keys(v.regions).filter((k) => k !== "Unknown").length
    ),
  ]);

  // ── Bar panels ──

  const bars = (rows: [string, number | null][]): BarRow[] =>
    rows
      .filter((r): r is [string, number] => Number.isFinite(r[1] as number) && (r[1] as number) >= 0)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);

  const socialBars = bars([
    ["Entrepreneur engagements", ent],
    ["Direct jobs reported", jobs],
    ["Small and marginal farmers (estimated)", farmers],
    ["Smallholder entrepreneur engagements", social("Smallholder entrepreneur engagements")],
    ["FPO/VLE engagements", social("FPO/VLE engagements")],
  ]);

  const workforceBars = bars([
    ["Company payroll", social("Payroll headcount", start, end, true)],
    ["Contract payroll", social("Contract payroll headcount", start, end, true)],
  ]);

  // ── Gender dials ──

  const gauge = (
    percent: number | null,
    womenCount: number | null,
    menCount: number | null,
    total: number | null
  ): Gauge | null => {
    if (percent == null || !Number.isFinite(percent)) return null;
    const parts: string[] = [];
    if (Number.isFinite(womenCount as number)) parts.push(fmt(womenCount) + " women");
    if (Number.isFinite(menCount as number)) parts.push(fmt(menCount) + " men");
    if (Number.isFinite(total as number)) parts.push(fmt(total) + " total");
    return { percent, caption: parts.join(" · ") };
  };

  const womenEntrepreneurs = gauge(
    ent && women != null ? (100 * women) / ent : null,
    women,
    social("Male entrepreneur engagements"),
    ent
  );

  const womenJobs = gauge(
    jobs && womenJobsCount != null ? (100 * womenJobsCount) / jobs : null,
    womenJobsCount,
    social("Male direct jobs"),
    jobs
  );

  // ── Monthly series ──

  const months: [string, Date, Date][] = [];
  for (let d = new Date(start); d < end; d = startOfNextMonth(d)) {
    const e = new Date(Math.min(+end, +startOfNextMonth(d)));
    months.push([iso(d).slice(0, 7), d, e]);
  }

  const series = (fn: (a: Date, b: Date) => number | null): SeriesPoint[] =>
    months.map(([label, a, b]) => ({ label, value: fn(a, b) }));

  const lossSeries = series((a, b) => {
    const n = social("Reported food loss kg", a, b);
    return n == null ? null : n / 1000;
  });
  const freshSeries = series((a, b) => calc(a, b).fresh / 1000);
  const entrepreneurSeries = series((a, b) => social("Entrepreneur engagements", a, b));
  const jobSeries = series((a, b) => social("Direct jobs reported", a, b));
  const unitsSeries = series(unitsIn);

  // ── Geographical reach ──

  const ranked = Object.entries(v.regions)
    .filter(([k]) => k !== "Unknown")
    .sort((a, b) => b[1] - a[1]);

  const regionMax = Math.max(1, ...ranked.map((r) => r[1]));
  const regionTotal = ranked.reduce((a, r) => a + r[1], 0);
  const isIndian = (name: string) =>
    INDIAN_REGIONS.has(String(name).trim().toLowerCase());

  const regionGroups: RegionGroup[] = (
    [
      ["India · states and union territories", ranked.filter((r) => isIndian(r[0]))],
      ["Other locations", ranked.filter((r) => !isIndian(r[0]))],
    ] as [string, [string, number][]][]
  )
    .filter(([, rows]) => rows.length)
    .map(([label, rows]) => ({
      label,
      rows: rows.map(([name, units]) => ({
        name,
        units,
        share: regionTotal ? (100 * units) / regionTotal : 0,
      })),
    }));

  // ── Sustainable development goals ──

  const sdgValue = (indicator: string) =>
    indicator === "Reported GHG kg" ? ghg : social(indicator);

  const grouped = new Map<number, SdgGroup>();
  for (const [goal, goalName, label, numerator, denominator, factor, unit, enabled] of
    data.sdg ?? []) {
    if (EXCLUDED_SDG_GOALS.has(goal)) continue;
    if (enabled !== true || (factor as unknown) === "" || !Number.isFinite(+factor)) continue;
    const n = sdgValue(numerator);
    const d = denominator ? sdgValue(denominator) : 1;
    if (!Number.isFinite(n as number) || !Number.isFinite(d as number) || (d as number) <= 0)
      continue;
    const value = ((n as number) / (d as number)) * factor;
    if (!Number.isFinite(value)) continue;
    if (!grouped.has(goal)) {
      grouped.set(goal, {
        goal,
        goalName,
        color: SDG_COLORS[goal] || "#397d59",
        metrics: [],
      });
    }
    grouped.get(goal)!.metrics.push({
      label,
      display: fmt(value) + (unit === "%" ? "%" : " " + unit),
    });
  }

  // ── Narrative callouts ──

  const positive = (n: number | null): n is number => Number.isFinite(n as number) && (n as number) > 0;

  const envHighlights: Highlight[] = [];
  if (positive(loss)) {
    envHighlights.push({
      title: "Food preserved",
      body: fmt(loss / 1000) + " MT of food loss avoided, as reported in the Impact MIS.",
    });
  }
  if (positive(ghg)) {
    envHighlights.push({
      title: "Climate impact",
      body:
        fmt(ghg / 1000) +
        " MT CO₂e estimated from food waste prevented × " +
        config.ghg_factor +
        ". Reference: Tonini et al. (2018), Environmental impacts of food waste: " +
        "Learnings and challenges from a case study on UK, Waste Management.",
    });
  }
  if (!envHighlights.length && positive(v.fresh)) {
    envHighlights.push({
      title: "Processing potential",
      body: fmt(v.fresh / 1000) + " MT of fresh produce processing potential (modeled).",
    });
  }

  const socialHighlights: Highlight[] = [];
  if (positive(ent)) {
    socialHighlights.push({
      title: "Rural entrepreneurship",
      body: fmt(ent) + " reported entrepreneur engagements.",
    });
  }
  if (positive(jobs)) {
    socialHighlights.push({
      title: "Employment generation",
      body: fmt(jobs) + " direct jobs reported.",
    });
  }

  const regionalHighlights: Highlight[] = [];
  if (ranked.length) {
    regionalHighlights.push({
      title: "Geographical coverage",
      body: fmt(ranked.length) + " locations reached.",
    });
    if (positive(ranked[0][1])) {
      regionalHighlights.push({
        title: "Leading location",
        body:
          String(ranked[0][0]) +
          " accounts for " +
          fmt(ranked[0][1]) +
          " standard dryer units in the selected period.",
      });
    }
  }

  const economicHighlights: Highlight[] = positive(gross)
    ? [
        {
          title: "Income potential",
          body: "₹" + fmt(gross) + " modeled gross income potential, not verified earnings.",
        },
      ]
    : [];

  const highlights: Record<string, Highlight[]> = {
    "Impact at a glance": [socialHighlights[0], envHighlights[0]].filter(Boolean),
    "Environmental impact": envHighlights,
    "Social & livelihood impact": socialHighlights,
    "Economic impact": economicHighlights,
    "Technology & geographical reach": regionalHighlights,
  };

  return {
    overview,
    environment,
    economic,
    tech,
    socialBars,
    workforceBars,
    womenEntrepreneurs,
    womenJobs,
    lossSeries,
    freshSeries,
    entrepreneurSeries,
    jobSeries,
    unitsSeries,
    regionGroups,
    regionMax,
    regionCount: ranked.length,
    sdgGroups: [...grouped.values()],
    highlights,
    coverage:
      `${iso(start)} to ${iso(addDays(end, -1))} · Social and reported ` +
      `environmental data: April 2025–September 2026.`,
    cutoff: String(config.cutoff ?? "").slice(0, 10),
  };
}
