import { useMemo, useState } from "react";
import { Sun, MapPin, Layers, Users, X, Filter } from "lucide-react";
import { usePresenceData } from "./hooks/usePresenceData";
import { IndiaMap } from "./components/IndiaMap";
import type { FilterState } from "./types/presence";

const FISCAL_YEARS = ["ALL", "2022-23", "2023-24", "2024-25", "2025-26"];
const FAMILIES = ["ALL", "Sahaj", "Samagra", "Agraj"];
const SEGMENTS = ["ALL", "Farmers", "FPOs", "Others"];

export default function App() {
  const {
    summaryRows,
    loadingSummary,
    summaryError,
    activeDistricts,
    loadingDistricts,
    fetchStateDistricts,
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

  // Filter summary rows in memory (0 ms latency)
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

  // Aggregate national KPIs & per-state map totals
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

  // Aggregate LRU-cached district rows for the selected state under active filters
  const districtTotals = useMemo(() => {
    if (!selectedState) return [];
    const map = new Map<string, { district: string; units: number; orders: number }>();

    for (const d of activeDistricts) {
      if (filters.fiscalYear !== "ALL" && d.fiscal_year !== filters.fiscalYear)
        continue;
      if (filters.dryerFamily !== "ALL" && d.dryer_family !== filters.dryerFamily)
        continue;
      if (
        filters.customerSegment !== "ALL" &&
        d.customer_segment !== filters.customerSegment
      )
        continue;

      const cur = map.get(d.district_or_city) ?? {
        district: d.district_or_city,
        units: 0,
        orders: 0,
      };
      cur.units += d.total_units;
      cur.orders += d.order_count;
      map.set(d.district_or_city, cur);
    }

    return Array.from(map.values()).sort((a, b) => b.units - a.units);
  }, [activeDistricts, selectedState, filters]);

  const handleSelectState = (code: string, name: string) => {
    setSelectedState({ code, name });
    fetchStateDistricts(code);
  };

  if (loadingSummary) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        Loading Solar Dryer Presence Data...
      </div>
    );
  }

  if (summaryError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-red-50 text-red-700 p-6">
        Failed to load presence data: {summaryError}
      </div>
    );
  }

  const selectedMetric = selectedState
    ? stateMetrics.get(selectedState.code)
    : undefined;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Sun className="w-6 h-6 text-emerald-600" />
              Solar Dryer National Presence (FY 2022–26)
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Aggregated deployment footprint across India • Click any state for district breakdown
            </p>
          </div>

          {/* Filter Controls */}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Filter className="w-4 h-4 text-slate-400 mr-1" />
            <select
              value={filters.fiscalYear}
              onChange={(e) =>
                setFilters((f) => ({ ...f, fiscalYear: e.target.value }))
              }
              className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5"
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
              className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5"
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
              className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5"
            >
              {SEGMENTS.map((seg) => (
                <option key={seg} value={seg}>
                  {seg === "ALL" ? "All Segments" : seg}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 space-y-6">
        {/* Top KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>TOTAL DRYERS DEPLOYED</span>
              <Sun className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold mt-2">
              {totalUnits.toLocaleString()}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Across {totalOrders.toLocaleString()} verified orders
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>STATES & UTs COVERED</span>
              <MapPin className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold mt-2">{stateMetrics.size}</div>
            <div className="text-xs text-slate-500 mt-1">Active geographic footprint</div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>BY DRYER FAMILY</span>
              <Layers className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 space-y-1 text-xs">
              {familyBreakdown.map(([name, val]) => (
                <div key={name} className="flex justify-between">
                  <span className="font-medium text-slate-700">{name}</span>
                  <span className="text-slate-600">{val.toLocaleString()} units</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>BY CUSTOMER SEGMENT</span>
              <Users className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 space-y-1 text-xs">
              {segmentBreakdown.map(([name, val]) => (
                <div key={name} className="flex justify-between">
                  <span className="font-medium text-slate-700">{name}</span>
                  <span className="text-slate-600">{val.toLocaleString()} units</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Main Map + State Drill-Down Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <IndiaMap
              stateMetrics={stateMetrics}
              selectedStateCode={selectedState?.code ?? null}
              onSelectState={handleSelectState}
            />
          </div>

          <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col">
            {selectedState ? (
              <>
                <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
                      {selectedState.code}
                    </span>
                    <h2 className="text-lg font-bold text-slate-900">
                      {selectedState.name}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {(selectedMetric?.total_units ?? 0).toLocaleString()} dryers •{" "}
                      {(selectedMetric?.order_count ?? 0).toLocaleString()} orders
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedState(null);
                      fetchStateDistricts(null);
                    }}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                    title="Clear state selection"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-4 flex-1 overflow-y-auto max-h-105">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    District / City Distribution
                  </h3>

                  {loadingDistricts ? (
                    <div className="text-sm text-slate-500 py-8 text-center">
                      Loading district breakdown...
                    </div>
                  ) : districtTotals.length === 0 ? (
                    <div className="text-sm text-slate-500 py-8 text-center">
                      No installations match the active filters in this state.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {districtTotals.map((d) => (
                        <div
                          key={d.district}
                          className="py-2.5 flex items-center justify-between text-sm"
                        >
                          <span className="font-medium text-slate-800">
                            {d.district}
                          </span>
                          <span className="text-slate-600">
                            <strong className="text-slate-900">
                              {d.units.toLocaleString()}
                            </strong>{" "}
                            units ({d.orders})
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col">
                <h2 className="text-base font-bold text-slate-900">
                  Top States by Deployment
                </h2>
                <p className="text-xs text-slate-500 mb-3">
                  Select a state below or click directly on the map
                </p>
                <div className="divide-y divide-slate-100 overflow-y-auto max-h-110">
                  {Array.from(stateMetrics.values())
                    .sort((a, b) => b.total_units - a.total_units)
                    .map((st) => (
                      <button
                        key={st.state_code}
                        onClick={() =>
                          handleSelectState(st.state_code, st.state_name)
                        }
                        className="w-full py-2.5 px-2 hover:bg-slate-50 rounded-lg flex items-center justify-between text-sm text-left transition"
                      >
                        <span className="font-medium text-slate-800">
                          {st.state_name}
                        </span>
                        <span className="text-slate-600">
                          <strong className="text-emerald-700">
                            {st.total_units.toLocaleString()}
                          </strong>{" "}
                          units
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}