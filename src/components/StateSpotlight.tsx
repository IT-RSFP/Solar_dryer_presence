import React, { useMemo, useState } from "react";
import { geoMercator, geoPath, geoContains } from "d3-geo";
import { X } from "lucide-react";
import type { StateFeature } from "../hooks/useIndiaFeatures";
import type { DistrictAggregate } from "../lib/districtNames";
import { lookupDistrictCoords } from "../data/districtCoords";

interface StateSpotlightProps {
  feature: StateFeature;
  stateCode: string;
  stateName: string;
  units: number;
  orders: number;
  districts: DistrictAggregate[];
  loading: boolean;
  onClose: () => void;
}

/** Card drawing surface. The card itself is sized with CSS; this is the viewBox. */
const CARD_W = 380;
const CARD_H = 330;
const PAD = 26;
/** Room under the outline for the "n not mapped" note. */
const BOTTOM_GUTTER = 18;

interface PlottedDistrict extends DistrictAggregate {
  x: number;
  y: number;
  r: number;
}

export const StateSpotlight: React.FC<StateSpotlightProps> = ({
  feature,
  stateCode,
  stateName,
  units,
  orders,
  districts,
  loading,
  onClose,
}) => {
  const [hovered, setHovered] = useState<PlottedDistrict | null>(null);

  const { outlinePath, plotted, unmapped } = useMemo(() => {
    // Fit this one state to the card, whatever its shape or size.
    const projection = geoMercator().fitExtent(
      [
        [PAD, PAD],
        [CARD_W - PAD, CARD_H - PAD - BOTTOM_GUTTER],
      ],
      feature
    );
    const path = geoPath(projection);

    const named = districts.filter((d) => !d.unspecified && d.units > 0);
    const maxUnits = named.reduce((m, d) => Math.max(m, d.units), 0) || 1;

    const placed: PlottedDistrict[] = [];
    const missing: DistrictAggregate[] = [];

    for (const district of named) {
      const coords = lookupDistrictCoords(stateCode, [
        district.district,
        ...district.variants,
      ]);

      // No coordinate yet, or the row is filed under the wrong state — either
      // way, never draw a dot outside this state's border.
      if (!coords || !geoContains(feature, coords)) {
        missing.push(district);
        continue;
      }

      const point = projection(coords);
      if (!point || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) {
        missing.push(district);
        continue;
      }

      // Area-proportional: radius scales with the square root of the count.
      const r = 3.5 + Math.sqrt(district.units / maxUnits) * 9;
      placed.push({ ...district, x: point[0], y: point[1], r });
    }

    // Biggest first in the DOM so small dots sit on top and stay hoverable.
    placed.sort((a, b) => b.r - a.r);

    return {
      outlinePath: path(feature) ?? "",
      plotted: placed,
      unmapped: missing,
    };
  }, [feature, districts, stateCode]);

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center p-4 pointer-events-none">
      <div className="animate-spotlight-in pointer-events-auto w-full max-w-[420px] bg-white rounded-2xl shadow-2xl ring-1 ring-slate-900/10 overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 bg-gradient-to-r from-amber-50 to-transparent border-b border-slate-100">
          <div className="min-w-0">
            <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-amber-700 bg-amber-100 px-2 py-0.5 rounded-md">
              {stateCode}
            </span>
            <h3 className="text-lg font-bold text-slate-900 mt-1.5 truncate">
              {stateName}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              <span className="font-semibold text-slate-700">
                {units.toLocaleString("en-IN")}
              </span>{" "}
              dryers &bull;{" "}
              <span className="font-semibold text-slate-700">
                {orders.toLocaleString("en-IN")}
              </span>{" "}
              orders
            </p>
          </div>
          <button
            onClick={onClose}
            title="Back to all of India"
            className="shrink-0 p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Enlarged state with district dots */}
        <div className="relative bg-gradient-to-b from-slate-50/60 to-white">
          <svg
            viewBox={`0 0 ${CARD_W} ${CARD_H}`}
            className="w-full h-auto block"
            role="img"
            aria-label={`${stateName} district deployment map`}
          >
            <path
              d={outlinePath}
              fill="#fffbeb"
              stroke="#b45309"
              strokeWidth={1.4}
              strokeLinejoin="round"
            />

            {plotted.map((d) => {
              const isHovered = hovered?.district === d.district;
              return (
                <g key={d.district}>
                  <circle
                    cx={d.x}
                    cy={d.y}
                    r={d.r}
                    fill={isHovered ? "#b45309" : "#f59e0b"}
                    fillOpacity={0.75}
                    stroke="#ffffff"
                    strokeWidth={1.2}
                    style={{ cursor: "pointer", transition: "fill 120ms" }}
                    onMouseEnter={() => setHovered(d)}
                    onMouseLeave={() => setHovered(null)}
                  />
                </g>
              );
            })}

            {/* Label of the hovered dot, drawn last so nothing covers it */}
            {hovered && (
              <g pointerEvents="none">
                <rect
                  x={Math.min(
                    Math.max(hovered.x - 58, 4),
                    CARD_W - 120
                  )}
                  y={hovered.y - hovered.r - 26}
                  width={116}
                  height={21}
                  rx={6}
                  fill="#0f172a"
                  fillOpacity={0.93}
                />
                <text
                  x={Math.min(Math.max(hovered.x - 58, 4), CARD_W - 120) + 58}
                  y={hovered.y - hovered.r - 15.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  style={{ fontFamily: "inherit", fontSize: 9.5, fill: "#ffffff" }}
                >
                  <tspan fontWeight={700}>{hovered.district}</tspan>
                  <tspan fill="#fcd34d"> · {hovered.units.toLocaleString("en-IN")}</tspan>
                </text>
              </g>
            )}
          </svg>

          {loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/70">
              <div className="w-6 h-6 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>
            <strong className="text-slate-700">{plotted.length}</strong>{" "}
            {plotted.length === 1 ? "location" : "locations"} plotted
          </span>
          {unmapped.length > 0 && (
            <span
              className="text-slate-400"
              title={`No coordinates yet: ${unmapped
                .map((d) => d.district)
                .join(", ")}`}
            >
              {unmapped.length} not mapped
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
