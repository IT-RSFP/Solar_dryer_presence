import { useEffect, useMemo, useState } from "react";
import {
  Sun,
  MapPin,
  Layers,
  Users,
  X,
  SlidersHorizontal,
  ChevronRight,
  FileBarChart2,
  ArrowLeft,
} from "lucide-react";
import { usePresenceData } from "./hooks/usePresenceData";
import { useRoute } from "./hooks/useRoute";
import { IndiaMap } from "./components/IndiaMap";
import { ImpactReport } from "./components/ImpactReport";
import { SplashScreen } from "./components/SplashScreen";
import { aggregateDistricts } from "./lib/districtNames";
import type { DistrictAggregate } from "./lib/districtNames";
import type { DistrictRow, FilterState } from "./types/presence";

const FAMILY_NAMES = ["Sahaj", "Samagra", "Agraj"];
const SEGMENT_NAMES = ["Farmers", "FPOs", "Others"];

const FISCAL_YEARS = ["ALL", "2022-23", "2023-24", "2024-25", "2025-26"];
const FAMILIES = ["ALL", ...FAMILY_NAMES];
const SEGMENTS = ["ALL", ...SEGMENT_NAMES];

const MIN_SPLASH_MS = 2800;

export default function App() {
  const {
    summaryRows,
    loadingSummary,
    summaryError,
    districtRows,
    loadingDistricts,
    districtError,
  } = usePresenceData();

  const [filters, setFilters] = useState<FilterState>({
    fiscalYear: "ALL",
    dryerFamily: "ALL",
    customerSegment: "ALL",
  });

  const [selectedState, setSelectedState] = useState<{
    code: string;
    name: string;
  } | null>(null);

  /**
   * Which page is on screen, driven by the URL: "/" for the presence
   * dashboard, "/impact-report" for the impact report. The two render as
   * siblings under one shell, so the header stays put across both and there
   * is never a screen without a way back.
   */
  const { route, navigate } = useRoute();

  // ── Splash screen lifecycle ──
  const [minTimePassed, setMinTimePassed] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMinTimePassed(true), MIN_SPLASH_MS);
    return () => clearTimeout(timer);
  }, []);

  // The impact report does not use presence data, so a deep link to it waits
  // only on the splash's minimum time, not on the dashboard's Supabase query.
  const readyToReveal = minTimePassed && (route === "impact" || !loadingSummary);

  useEffect(() => {
    if (readyToReveal) {
      const timer = setTimeout(() => setSplashDone(true), 750);
      return () => clearTimeout(timer);
    }
  }, [readyToReveal]);

  // ── Derived data (unchanged logic) ──

  const filteredSummary = useMemo(() => {
    return summaryRows.filter((row) => {
      if (filters.fiscalYear !== "ALL" && row.fiscal_year !== filters.fiscalYear)
        return false;
      if (filters.dryerFamily !== "ALL" && row.dryer_family !== filters.dryerFamily)
        return false;
      if (
        filters.customerSegment !== "ALL" &&
        row.customer_segment !== filters.customerSegment
      )
        return false;
      return true;
    });
  }, [summaryRows, filters]);

  const { totalUnits, totalOrders, stateMetrics, familyBreakdown, segmentBreakdown } =
    useMemo(() => {
      let units = 0;
      let orders = 0;
      const byState = new Map<
        string,
        { state_code: string; state_name: string; total_units: number; order_count: number }
      >();
      const byFamily = new Map<string, number>();
      const bySegment = new Map<string, number>();

      for (const r of filteredSummary) {
        units += r.total_units;
        orders += r.order_count;

        const existing = byState.get(r.state_code) ?? {
          state_code: r.state_code,
          state_name: r.state_name,
          total_units: 0,
          order_count: 0,
        };
        existing.total_units += r.total_units;
        existing.order_count += r.order_count;
        byState.set(r.state_code, existing);

        byFamily.set(r.dryer_family, (byFamily.get(r.dryer_family) ?? 0) + r.total_units);
        bySegment.set(
          r.customer_segment,
          (bySegment.get(r.customer_segment) ?? 0) + r.total_units
        );
      }

      return {
        totalUnits: units,
        totalOrders: orders,
        stateMetrics: byState,
        familyBreakdown: Array.from(byFamily.entries()).sort((a, b) => b[1] - a[1]),
        segmentBreakdown: Array.from(bySegment.entries()).sort((a, b) => b[1] - a[1]),
      };
    }, [filteredSummary]);

  /**
   * Every state's district breakdown under the active filters, keyed by state
   * code. One pass serves three consumers: the national dot layer, the
   * spotlight card, and the district list in the side panel — so a dot on the
   * map and a row in the list can never disagree.
   *
   * `aggregateDistricts` folds spelling variants together, so "East Godavari"
   * is one entry (and one dot), not four.
   */
  const districtsByState = useMemo(() => {
    const grouped = new Map<string, { name: string; rows: DistrictRow[] }>();

    for (const d of districtRows) {
      if (filters.fiscalYear !== "ALL" && d.fiscal_year !== filters.fiscalYear)
        continue;
      if (filters.dryerFamily !== "ALL" && d.dryer_family !== filters.dryerFamily)
        continue;
      if (
        filters.customerSegment !== "ALL" &&
        d.customer_segment !== filters.customerSegment
      )
        continue;

      const entry = grouped.get(d.state_code) ?? {
        name: d.state_name,
        rows: [],
      };
      entry.rows.push(d);
      grouped.set(d.state_code, entry);
    }

    const out = new Map<string, DistrictAggregate[]>();
    for (const [code, { name, rows }] of grouped) {
      out.set(code, aggregateDistricts(rows, name));
    }
    return out;
  }, [districtRows, filters]);

  const districtTotals = useMemo(
    () => (selectedState ? districtsByState.get(selectedState.code) ?? [] : []),
    [districtsByState, selectedState]
  );

  const clearSelectedState = () => setSelectedState(null);

  const handleSelectState = (code: string, name: string) => {
    setSelectedState({ code, name });
  };

  const selectedMetric = selectedState
    ? stateMetrics.get(selectedState.code)
    : undefined;

  // KPI values scoped to selected state (falls back to national totals).
  // Breakdowns always list every family/segment so card height never shifts.
  const kpi = useMemo(() => {
    const pad = (
      entries: [string, number][],
      names: string[]
    ): [string, number][] => {
      const m = new Map(entries);
      return names.map((n) => [n, m.get(n) ?? 0]);
    };

    if (!selectedState) {
      return {
        units: totalUnits,
        orders: totalOrders,
        states: stateMetrics.size,
        families: pad(familyBreakdown, FAMILY_NAMES),
        segments: pad(segmentBreakdown, SEGMENT_NAMES),
        scope: "All India" as const,
      };
    }
    const stateRows = filteredSummary.filter(
      (r) => r.state_code === selectedState.code
    );
    let units = 0;
    let orders = 0;
    const byFamily = new Map<string, number>();
    const bySegment = new Map<string, number>();
    for (const r of stateRows) {
      units += r.total_units;
      orders += r.order_count;
      byFamily.set(r.dryer_family, (byFamily.get(r.dryer_family) ?? 0) + r.total_units);
      bySegment.set(r.customer_segment, (bySegment.get(r.customer_segment) ?? 0) + r.total_units);
    }
    return {
      units,
      orders,
      states: 1,
      families: pad(Array.from(byFamily.entries()), FAMILY_NAMES),
      segments: pad(Array.from(bySegment.entries()), SEGMENT_NAMES),
      scope: selectedState.name,
    };
  }, [selectedState, filteredSummary, totalUnits, totalOrders, stateMetrics, familyBreakdown, segmentBreakdown]);

  const hasActiveFilters =
    filters.fiscalYear !== "ALL" ||
    filters.dryerFamily !== "ALL" ||
    filters.customerSegment !== "ALL";

  // ── Render ──

  return (
    <>
      {/* Splash screen */}
      {!splashDone && <SplashScreen fading={readyToReveal} />}

      {/* Dashboard */}
      <div
        className={`min-h-screen text-slate-900 transition-opacity duration-500 ${
          route === "impact" ? "bg-[#f0fdf4]" : "bg-gradient-to-b from-slate-50 to-slate-100"
        } ${readyToReveal ? "opacity-100" : "opacity-0"}`}
      >
        {/* ── Header ── */}
        <header
          className={`bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white shadow-lg ${
            route === "impact" ? "sticky top-0 z-40" : ""
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shrink-0 shadow-md shadow-amber-500/25">
              <Sun className="w-6 h-6 text-white" strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">
                RSFP
                <span className="text-slate-600 font-light mx-2">|</span>
                <span className="font-semibold text-amber-400">Solar Dryer Presence</span>
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                {route === "impact"
                  ? "Environmental, social and economic impact report"
                  : "National deployment footprint across India • FY 2022–26"}
              </p>
            </div>

            {/*
              One slot, two jobs: the way out of the report sits exactly where
              the way in was, so it is never hunted for.
            */}
            {route === "dashboard" ? (
              <button
                onClick={() => navigate("impact")}
                className="ml-auto shrink-0 cursor-pointer inline-flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/15 hover:bg-emerald-500/25 px-3 py-2 text-xs sm:text-sm font-semibold text-emerald-50 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400/50"
              >
                <FileBarChart2 className="w-4 h-4 shrink-0" strokeWidth={1.8} />
                <span className="hidden sm:inline">Impact Report</span>
                <span className="sm:hidden">Impact</span>
              </button>
            ) : (
              <button
                onClick={() => navigate("dashboard")}
                className="ml-auto shrink-0 cursor-pointer inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 px-3 py-2 text-xs sm:text-sm font-semibold text-white transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400/50"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={2} />
                <span className="hidden sm:inline">Back to Dashboard</span>
                <span className="sm:hidden">Back</span>
              </button>
            )}
          </div>
        </header>

        {route === "dashboard" ? (
          <>

        {/* ── Filter Bar ── */}
        <div className="bg-white border-b border-slate-200 shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center gap-3 text-sm">
            <div className="flex items-center gap-1.5 text-slate-400 mr-1">
              <SlidersHorizontal className="w-4 h-4" />
              <span className="text-xs font-medium hidden sm:inline">Filters</span>
            </div>

            <select
              value={filters.fiscalYear}
              onChange={(e) =>
                setFilters((f) => ({ ...f, fiscalYear: e.target.value }))
              }
              className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition"
            >
              {FISCAL_YEARS.map((fy) => (
                <option key={fy} value={fy}>
                  {fy === "ALL" ? "All Fiscal Years" : `FY ${fy}`}
                </option>
              ))}
            </select>

            <select
              value={filters.dryerFamily}
              onChange={(e) =>
                setFilters((f) => ({ ...f, dryerFamily: e.target.value }))
              }
              className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition"
            >
              {FAMILIES.map((fam) => (
                <option key={fam} value={fam}>
                  {fam === "ALL" ? "All Dryer Families" : fam}
                </option>
              ))}
            </select>

            <select
              value={filters.customerSegment}
              onChange={(e) =>
                setFilters((f) => ({ ...f, customerSegment: e.target.value }))
              }
              className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition"
            >
              {SEGMENTS.map((seg) => (
                <option key={seg} value={seg}>
                  {seg === "ALL" ? "All Segments" : seg}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                onClick={() =>
                  setFilters({ fiscalYear: "ALL", dryerFamily: "ALL", customerSegment: "ALL" })
                }
                className="text-xs text-amber-600 hover:text-amber-700 font-medium flex items-center gap-1 ml-1 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                Clear
              </button>
            )}

            {/*
              Lives in the filter bar, not above the KPI cards: as a block in
              <main> it appeared and disappeared with the selection, pushing
              the whole dashboard down and letting it spring back. Here it
              grows into space the bar already reserves, so nothing below moves.
            */}
            {selectedState && (
              <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-700 text-xs font-semibold pl-3 pr-1.5 py-1 rounded-full border border-amber-200 animate-dash-enter">
                <MapPin className="w-3 h-3 shrink-0" />
                {/* Capped per breakpoint so the chip stays on the filter
                    bar's first line rather than wrapping it onto a second. */}
                <span className="truncate max-w-[120px] sm:max-w-[160px] lg:max-w-[240px]">
                  <span className="hidden sm:inline">Showing metrics for </span>
                  {selectedState.name}
                </span>
                <button
                  onClick={clearSelectedState}
                  title="Clear state selection"
                  className="p-0.5 rounded-full text-amber-500 hover:bg-amber-100 hover:text-amber-800 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>
        </div>

        {/* ── Error State ── */}
        {(summaryError || districtError) && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-6">
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
              Failed to load presence data: {summaryError ?? districtError}
            </div>
          </div>
        )}

        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
          {/* ── KPI Cards ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-dash-enter">
            {/* Total Dryers */}
            <div className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 border-l-4 border-l-amber-500 group">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Dryers Deployed
                </span>
                <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center group-hover:bg-amber-100 transition-colors">
                  <Sun className="w-[18px] h-[18px] text-amber-600" />
                </div>
              </div>
              <div className="text-3xl font-bold text-slate-900 mt-2 tabular-nums">
                {kpi.units.toLocaleString()}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Across <span className="text-slate-600 font-medium">{kpi.orders.toLocaleString()}</span> verified orders
              </p>
            </div>

            {/* States / Districts Covered */}
            <div className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 border-l-4 border-l-orange-500 group">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  {selectedState ? "Districts Active" : "States & UTs Covered"}
                </span>
                <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center group-hover:bg-orange-100 transition-colors">
                  <MapPin className="w-[18px] h-[18px] text-orange-600" />
                </div>
              </div>
              <div className="text-3xl font-bold text-slate-900 mt-2 tabular-nums">
                {selectedState ? districtTotals.length : stateMetrics.size}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {selectedState ? `In ${selectedState.name}` : "Active geographic footprint"}
              </p>
            </div>

            {/* By Family */}
            <div className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 border-l-4 border-l-emerald-500 group">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  By Dryer Family
                </span>
                <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center group-hover:bg-emerald-100 transition-colors">
                  <Layers className="w-[18px] h-[18px] text-emerald-600" />
                </div>
              </div>
              <div className="space-y-2">
                {kpi.families.map(([name, val]) => (
                  <div key={name} className="flex items-center justify-between text-sm">
                    <span className={val === 0 ? "font-medium text-slate-300" : "font-medium text-slate-700"}>
                      {name}
                    </span>
                    <span className={val === 0 ? "text-slate-300 tabular-nums" : "text-slate-500 tabular-nums"}>
                      {val.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* By Segment */}
            <div className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 border-l-4 border-l-teal-500 group">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  By Customer Segment
                </span>
                <div className="w-9 h-9 rounded-lg bg-teal-50 flex items-center justify-center group-hover:bg-teal-100 transition-colors">
                  <Users className="w-[18px] h-[18px] text-teal-600" />
                </div>
              </div>
              <div className="space-y-2">
                {kpi.segments.map(([name, val]) => (
                  <div key={name} className="flex items-center justify-between text-sm">
                    <span className={val === 0 ? "font-medium text-slate-300" : "font-medium text-slate-700"}>
                      {name}
                    </span>
                    <span className={val === 0 ? "text-slate-300 tabular-nums" : "text-slate-500 tabular-nums"}>
                      {val.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ── Map + State Panel ── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-dash-enter-d1">
            {/* Map */}
            <div className="lg:col-span-7 bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow duration-300 overflow-hidden">
              <IndiaMap
                stateMetrics={stateMetrics}
                selectedStateCode={selectedState?.code ?? null}
                onSelectState={handleSelectState}
                districtsByState={districtsByState}
                loadingDistricts={loadingDistricts}
                onClearState={clearSelectedState}
              />
            </div>

            {/* State Detail Panel */}
            <div className="lg:col-span-5 bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow duration-300 flex flex-col overflow-hidden">
              {selectedState ? (
                <>
                  {/* Selected state header */}
                  <div className="px-5 pt-5 pb-4 border-b border-slate-100 bg-gradient-to-r from-amber-50/60 to-transparent">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-amber-600 bg-amber-100 px-2 py-0.5 rounded-md">
                          {selectedState.code}
                        </span>
                        <h2 className="text-xl font-bold text-slate-900 mt-1.5">
                          {selectedState.name}
                        </h2>
                        <p className="text-sm text-slate-500 mt-0.5">
                          <span className="font-semibold text-slate-700">
                            {(selectedMetric?.total_units ?? 0).toLocaleString()}
                          </span>{" "}
                          dryers &bull;{" "}
                          <span className="font-semibold text-slate-700">
                            {(selectedMetric?.order_count ?? 0).toLocaleString()}
                          </span>{" "}
                          orders
                        </p>
                      </div>
                      <button
                        onClick={clearSelectedState}
                        className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
                        title="Clear state selection"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* District list */}
                  <div className="flex-1 overflow-y-auto px-5 py-4 max-h-[420px]">
                    <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3">
                      District / City Distribution
                    </h3>

                    {loadingDistricts ? (
                      <div className="py-12 flex flex-col items-center text-slate-400">
                        <div className="w-6 h-6 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
                        <p className="text-sm mt-3">Loading districts...</p>
                      </div>
                    ) : districtTotals.length === 0 ? (
                      <div className="text-sm text-slate-400 py-12 text-center">
                        No installations match the active filters.
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {districtTotals.map((d) => (
                          <div
                            key={d.district}
                            className="py-2.5 px-3 flex items-center justify-between text-sm rounded-lg hover:bg-slate-50 transition-colors"
                          >
                            <span
                              className={
                                d.unspecified
                                  ? "italic text-slate-400"
                                  : "font-medium text-slate-700"
                              }
                              title={
                                d.unspecified
                                  ? `No district recorded on these orders${
                                      d.variants.length
                                        ? ` (filed as: ${d.variants.join(", ")})`
                                        : ""
                                    }`
                                  : d.variants.length > 1
                                    ? `Merged spellings: ${d.variants.join(", ")}`
                                    : undefined
                              }
                            >
                              {d.district}
                              {/* The +N badge counts merged spellings of one
                                  real place. The Unspecified bucket holds
                                  several different placeholder values, so a
                                  count there would read as districts. */}
                              {!d.unspecified && d.variants.length > 1 && (
                                <span className="ml-1.5 text-[10px] font-normal text-amber-600">
                                  +{d.variants.length - 1}
                                </span>
                              )}
                            </span>
                            <span className="text-slate-500 tabular-nums">
                              <strong className="text-slate-800">
                                {d.units.toLocaleString()}
                              </strong>{" "}
                              <span className="text-slate-400">({d.orders})</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col">
                  <div className="px-5 pt-5 pb-3">
                    <h2 className="text-base font-bold text-slate-900">
                      Top States by Deployment
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Select a state below or click on the map
                    </p>
                  </div>
                  <div className="flex-1 overflow-y-auto px-3 pb-3 max-h-[460px]">
                    {Array.from(stateMetrics.values())
                      .sort((a, b) => b.total_units - a.total_units)
                      .map((st, i) => (
                        <button
                          key={st.state_code}
                          onClick={() =>
                            handleSelectState(st.state_code, st.state_name)
                          }
                          className="w-full py-3 px-3 hover:bg-amber-50/60 rounded-xl flex items-center justify-between text-sm text-left transition-colors group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-6 h-6 rounded-full bg-slate-100 group-hover:bg-amber-100 text-[10px] font-bold text-slate-500 group-hover:text-amber-700 flex items-center justify-center shrink-0 transition-colors">
                              {i + 1}
                            </span>
                            <span className="font-medium text-slate-700 truncate">
                              {st.state_name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-amber-700 font-bold tabular-nums">
                              {st.total_units.toLocaleString()}
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-amber-500 transition-colors" />
                          </div>
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>

        {/* ── Footer ── */}
        <footer className="border-t border-slate-200/60 bg-white/50 backdrop-blur-sm mt-4">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-400">
            <span>&copy; {new Date().getFullYear()} Raheja Solar Food Processing Pvt. Ltd.</span>
            <span className="text-slate-300">Solar Dryer National Presence Dashboard</span>
          </div>
        </footer>
          </>
        ) : (
          <ImpactReport onBack={() => navigate("dashboard")} />
        )}
      </div>
    </>
  );
}
