import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ComposableMap, Geographies, Geography, Marker } from "react-simple-maps";
import { geoCentroid } from "d3-geo";
import { useIndiaFeatures } from "../hooks/useIndiaFeatures";
import { useLingering } from "../hooks/useLingering";
import { StateSpotlight, SPOTLIGHT_EXIT_MS } from "./StateSpotlight";
import type { DistrictAggregate } from "../lib/districtNames";

/** One projected feature as handed to us by `<Geographies>`. */
type GeoFeature = Parameters<
  React.ComponentProps<typeof Geographies>["children"]
>[0]["geographies"][number];

interface StateMetric {
  state_code: string;
  state_name: string;
  total_units: number;
  order_count: number;
}

interface IndiaMapProps {
  stateMetrics: Map<string, StateMetric>;
  selectedStateCode: string | null;
  onSelectState: (stateCode: string, stateName: string) => void;
  /** District breakdown for the selected state, already de-duplicated. */
  districts?: DistrictAggregate[];
  loadingDistricts?: boolean;
  onClearState?: () => void;
}

const NAME_TO_ISO: Record<string, string> = {
  "andhra pradesh": "IN-AP",
  "arunachal pradesh": "IN-AR",
  assam: "IN-AS",
  bihar: "IN-BR",
  chhattisgarh: "IN-CG",
  goa: "IN-GA",
  gujarat: "IN-GJ",
  haryana: "IN-HR",
  "himachal pradesh": "IN-HP",
  jharkhand: "IN-JH",
  karnataka: "IN-KA",
  kerala: "IN-KL",
  "madhya pradesh": "IN-MP",
  maharashtra: "IN-MH",
  manipur: "IN-MN",
  meghalaya: "IN-ML",
  mizoram: "IN-MZ",
  nagaland: "IN-NL",
  odisha: "IN-OD",
  orissa: "IN-OD",
  punjab: "IN-PB",
  rajasthan: "IN-RJ",
  sikkim: "IN-SK",
  "tamil nadu": "IN-TN",
  telangana: "IN-TS",
  tripura: "IN-TR",
  "uttar pradesh": "IN-UP",
  uttarakhand: "IN-UK",
  uttaranchal: "IN-UK",
  "west bengal": "IN-WB",
  "andaman and nicobar islands": "IN-AN",
  "andaman & nicobar": "IN-AN",
  chandigarh: "IN-CH",
  "dadra and nagar haveli and daman and diu": "IN-DH",
  "dadra and nagar haveli": "IN-DH",
  "daman and diu": "IN-DH",
  delhi: "IN-DL",
  "nct of delhi": "IN-DL",
  "jammu and kashmir": "IN-JK",
  "jammu & kashmir": "IN-JK",
  ladakh: "IN-LA",
  lakshadweep: "IN-LD",
  puducherry: "IN-PY",
  pondicherry: "IN-PY",
};

/* Flat fills - the magnitude is carried by the printed number, not by colour. */
const FILL_WITH_DATA = "#fef3c7";
const FILL_NO_DATA = "#f1f5f9";
const FILL_SELECTED = "#fcd34d";
const FILL_HOVER = "#fde68a";

/*
 * Nudges (in SVG units) for states whose badge would otherwise sit on top of a
 * neighbour's, or that are too small to hold a label inside their own outline.
 * Anything moved more than LEADER_MIN gets a thin leader line back to the state.
 */
const LABEL_OFFSET: Record<string, [number, number]> = {
  "IN-DL": [30, -6],
  "IN-CH": [-30, -26],
  "IN-GA": [-30, 4],
  "IN-SK": [-6, -20],
  "IN-PY": [38, 12],
  "IN-DH": [-32, 2],
  "IN-ML": [-18, 14],
  "IN-NL": [26, -8],
  "IN-MN": [28, 6],
  "IN-MZ": [20, 20],
  "IN-TR": [-20, 18],
  "IN-KL": [-12, 4],
  "IN-TN": [14, 6],
};

/** Offsets below this stay unlabelled by a leader line — they read as a nudge. */
const LEADER_MIN = 18;

/*
 * Territories made of scattered enclaves, where the geometric centroid is an
 * average of parts that lands nowhere meaningful. Pinned to the main enclave.
 */
const LABEL_ANCHOR: Record<string, [number, number]> = {
  "IN-PY": [79.81, 11.94],
  "IN-DH": [73.0, 20.27],
};

/**
 * `geoCentroid` walks every ring of a polygon, and this component re-renders on
 * each mouse move (the tooltip tracks the cursor in state). `<Geographies>`
 * keeps feature identity stable between renders, so cache per feature object —
 * a WeakMap drops the entry when the map data is replaced.
 */
const centroidCache = new WeakMap<GeoFeature, [number, number]>();

const centroidOf = (geo: GeoFeature): [number, number] => {
  const cached = centroidCache.get(geo);
  if (cached) return cached;
  const centroid = geoCentroid(geo);
  centroidCache.set(geo, centroid);
  return centroid;
};

const nameOf = (geo: GeoFeature): string => {
  const p = (geo.properties ?? {}) as Record<string, unknown>;
  return String(p.ST_NM || p.st_nm || p.NAME_1 || p.name || "").trim();
};

const isoOf = (geo: GeoFeature): string => {
  const p = (geo.properties ?? {}) as Record<string, unknown>;
  return String(p.state_code || NAME_TO_ISO[nameOf(geo).toLowerCase()] || "");
};

export const IndiaMap: React.FC<IndiaMapProps> = ({
  stateMetrics,
  selectedStateCode,
  onSelectState,
  districts = [],
  loadingDistricts = false,
  onClearState,
}) => {
  const [tooltip, setTooltip] = useState<{
    name: string;
    units: number;
    orders: number;
    x: number;
    y: number;
  } | null>(null);
  const [hoveredIso, setHoveredIso] = useState<string | null>(null);

  const allFeatures = useIndiaFeatures();

  /**
   * Everything the card needs, bundled so it can be held on screen during the
   * collapse — by then App has already cleared the selection, and reading the
   * live props would blank the card mid-animation.
   */
  const liveSpotlight = useMemo(() => {
    if (!selectedStateCode || !onClearState) return null;
    const feature = allFeatures.find(
      (f) => isoOf(f as GeoFeature) === selectedStateCode
    );
    if (!feature) return null;
    const metric = stateMetrics.get(selectedStateCode);
    return {
      feature,
      code: selectedStateCode,
      name: metric?.state_name ?? "",
      units: metric?.total_units ?? 0,
      orders: metric?.order_count ?? 0,
      districts,
      loadingDistricts,
    };
  }, [
    allFeatures,
    selectedStateCode,
    stateMetrics,
    districts,
    loadingDistricts,
    onClearState,
  ]);

  const { rendered: spotlight, exiting } = useLingering(
    liveSpotlight,
    SPOTLIGHT_EXIT_MS
  );

  // Start restoring the base map as soon as the card begins collapsing.
  const isSpotlightOpen = spotlight !== null && !exiting;

  return (
    <div className="relative w-full h-135 bg-gradient-to-b from-slate-50 to-white overflow-hidden flex items-center justify-center">
      <ComposableMap
        projection="geoMercator"
        projectionConfig={{ scale: 950, center: [82.8, 22.5] }}
        className={`w-full h-full transition-all duration-[600ms] ease-out ${
          isSpotlightOpen ? "opacity-35 blur-[1.5px] scale-[0.97]" : ""
        }`}
      >
        <Geographies geography="/india-states.topo.json">
          {({ geographies }) => (
            <>
              {/* Selected state renders last so its stroke is not overdrawn by neighbours */}
              {[...geographies]
                .sort(
                  (a, b) =>
                    Number(isoOf(a) === selectedStateCode) -
                    Number(isoOf(b) === selectedStateCode)
                )
                .map((geo) => {
                  const rawName = nameOf(geo);
                  const isoCode = isoOf(geo);
                  const metric = stateMetrics.get(isoCode);
                  const units = metric?.total_units ?? 0;
                  const orders = metric?.order_count ?? 0;
                  const isSelected = isoCode !== "" && isoCode === selectedStateCode;
                  const isHovered = isoCode !== "" && isoCode === hoveredIso;

                  const fillColor = isSelected
                    ? FILL_SELECTED
                    : isHovered
                      ? units > 0
                        ? FILL_HOVER
                        : "#e2e8f0"
                      : units > 0
                        ? FILL_WITH_DATA
                        : FILL_NO_DATA;

                  return (
                    <Geography
                      key={geo.rsmKey}
                      geography={geo}
                      fill={fillColor}
                      stroke={isSelected ? "#111111" : "#64748b"}
                      strokeWidth={1.3}
                      style={{
                        outline: "none",
                        cursor: isoCode ? "pointer" : "default",
                      }}
                      onMouseEnter={(e) => {
                        setHoveredIso(isoCode || null);
                        if (!rawName) return;
                        setTooltip({
                          name: metric?.state_name || rawName,
                          units,
                          orders,
                          x: e.clientX,
                          y: e.clientY,
                        });
                      }}
                      onMouseMove={(e) => {
                        if (tooltip) {
                          setTooltip((prev) =>
                            prev ? { ...prev, x: e.clientX, y: e.clientY } : null
                          );
                        }
                      }}
                      onMouseLeave={() => {
                        setHoveredIso((prev) => (prev === isoCode ? null : prev));
                        setTooltip(null);
                      }}
                      onClick={() => {
                        if (isoCode) {
                          onSelectState(isoCode, metric?.state_name || rawName);
                        }
                      }}
                    />
                  );
                })}

              {/* Numeric labels, drawn above every polygon so no neighbour covers them */}
              {geographies.map((geo) => {
                const isoCode = isoOf(geo);
                const metric = stateMetrics.get(isoCode);
                const units = metric?.total_units ?? 0;
                if (units <= 0) return null;

                const anchor = LABEL_ANCHOR[isoCode] ?? centroidOf(geo);
                if (
                  !anchor ||
                  !Number.isFinite(anchor[0]) ||
                  !Number.isFinite(anchor[1])
                ) {
                  return null;
                }

                const isSelected = isoCode === selectedStateCode;
                const label = units.toLocaleString("en-IN");
                const [dx, dy] = LABEL_OFFSET[isoCode] ?? [0, 0];
                const boxWidth = Math.max(20, label.length * 6.6 + 10);

                return (
                  <Marker
                    key={`label-${geo.rsmKey}`}
                    coordinates={anchor}
                    style={{ pointerEvents: "none" }}
                  >
                    {Math.hypot(dx, dy) > LEADER_MIN && (
                      <line
                        x1={0}
                        y1={0}
                        x2={dx}
                        y2={dy}
                        stroke="#94a3b8"
                        strokeWidth={0.6}
                      />
                    )}
                    <rect
                      x={dx - boxWidth / 2}
                      y={dy - 8}
                      width={boxWidth}
                      height={16}
                      rx={8}
                      fill="#ffffff"
                      fillOpacity={0.92}
                      stroke={isSelected ? "#111111" : "#d97706"}
                      strokeWidth={isSelected ? 1 : 0.7}
                    />
                    <text
                      x={dx}
                      y={dy}
                      textAnchor="middle"
                      dominantBaseline="central"
                      style={{
                        fontFamily: "inherit",
                        fontSize: 10,
                        fontWeight: 700,
                        fill: "#78350f",
                      }}
                    >
                      {label}
                    </text>
                  </Marker>
                );
              })}
            </>
          )}
        </Geographies>
      </ComposableMap>

      {/* Selected state lifted out of the map */}
      {spotlight && onClearState && (
        <StateSpotlight
          // Remount on a different state so the entry animation replays.
          key={spotlight.code}
          feature={spotlight.feature}
          stateCode={spotlight.code}
          stateName={spotlight.name}
          units={spotlight.units}
          orders={spotlight.orders}
          districts={spotlight.districts}
          loading={spotlight.loadingDistricts}
          exiting={exiting}
          onClose={onClearState}
        />
      )}

      {/* Legend */}
      <div
        className={`absolute bottom-4 left-4 w-max bg-white/90 backdrop-blur-sm px-3 py-2 rounded-xl border border-slate-200/80 shadow-sm text-xs text-slate-500 transition-opacity duration-[600ms] ${
          isSpotlightOpen ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="font-semibold text-slate-700 mb-1.5">Dryers Installed</div>
        {/* Stacked, not inline: a wide legend here sits on top of Kerala and
            Lakshadweep. Vertical growth is into empty sea. */}
        <div className="flex flex-col items-start gap-1.5">
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="inline-flex items-center justify-center h-4 min-w-7 px-1 rounded-full bg-white border border-amber-600 text-[9px] font-bold text-amber-900">
              123
            </span>
            <span>Units in state</span>
          </span>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-4 h-3 rounded-sm inline-block border border-slate-300 bg-slate-100 shrink-0" />
            <span>No deployments</span>
          </span>
        </div>
      </div>

      {/* Tooltip - portaled to body so `fixed` resolves against the viewport,
          not the transformed animation wrapper in App.tsx */}
      {tooltip &&
        createPortal(
          <div
            style={{
              left: tooltip.x + 180 > window.innerWidth ? tooltip.x - 180 : tooltip.x + 15,
              top: tooltip.y + 80 > window.innerHeight ? tooltip.y - 70 : tooltip.y + 15,
            }}
            className="fixed z-50 pointer-events-none bg-slate-900/95 backdrop-blur-sm text-white px-4 py-3 rounded-xl shadow-xl text-xs"
          >
            <div className="font-bold text-sm">{tooltip.name}</div>
            <div className="flex items-baseline gap-3 mt-1 text-amber-300">
              <span>
                <strong className="text-base">{tooltip.units.toLocaleString()}</strong>{" "}
                dryers
              </span>
              <span className="text-slate-400">{tooltip.orders} orders</span>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
