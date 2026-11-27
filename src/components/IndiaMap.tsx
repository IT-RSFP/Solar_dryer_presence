import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ComposableMap, Geographies, Geography } from "react-simple-maps";
import { scaleQuantile } from "d3-scale";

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

const COLOR_RANGE = ["#fef3c7", "#fcd34d", "#f59e0b", "#d97706", "#92400e"];

export const IndiaMap: React.FC<IndiaMapProps> = ({
  stateMetrics,
  selectedStateCode,
  onSelectState,
}) => {
  const [tooltip, setTooltip] = useState<{
    name: string;
    units: number;
    orders: number;
    x: number;
    y: number;
  } | null>(null);

  const colorScale = useMemo(() => {
    const values = Array.from(stateMetrics.values())
      .map((m) => m.total_units)
      .filter((v) => v > 0);
    if (values.length === 0) return () => "#f1f5f9";
    return scaleQuantile<string>().domain(values).range(COLOR_RANGE);
  }, [stateMetrics]);

  return (
    <div className="relative w-full h-135 bg-gradient-to-b from-slate-50 to-white overflow-hidden flex items-center justify-center">
      <ComposableMap
        projection="geoMercator"
        projectionConfig={{ scale: 950, center: [82.8, 22.5] }}
        className="w-full h-full"
      >
        <Geographies geography="/india-states.topo.json">
          {({ geographies }) =>
            // Selected state renders last so its stroke isn't overdrawn by neighbours
            [...geographies]
              .sort((a, b) => {
                const iso = (g: (typeof geographies)[number]) => {
                  const p = g.properties || {};
                  const n = String(p.ST_NM || p.st_nm || p.NAME_1 || p.name || "").trim();
                  return p.state_code || NAME_TO_ISO[n.toLowerCase()] || "";
                };
                return (
                  Number(iso(a) === selectedStateCode) -
                  Number(iso(b) === selectedStateCode)
                );
              })
              .map((geo) => {
              const props = geo.properties || {};
              const rawName = String(
                props.ST_NM || props.st_nm || props.NAME_1 || props.name || ""
              ).trim();
              const isoCode =
                props.state_code || NAME_TO_ISO[rawName.toLowerCase()] || "";
              const metric = stateMetrics.get(isoCode);
              const units = metric?.total_units ?? 0;
              const orders = metric?.order_count ?? 0;
              const isSelected = isoCode !== "" && isoCode === selectedStateCode;

              const fillColor = units > 0 ? colorScale(units) : "#f1f5f9";

              return (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  fill={fillColor}
                  stroke={isSelected ? "#111111" : "#64748b"}
                  strokeWidth={isSelected ? 1.3 : 1.3}
                  style={{
                    default: { outline: "none", cursor: isoCode ? "pointer" : "default" },
                    hover: {
                      fill: units > 0 ? "#b45309" : "#e2e8f0",
                      outline: "none",
                      cursor: isoCode ? "pointer" : "default",
                    },
                    pressed: { outline: "none" },
                  } as any}
                  onMouseEnter={(e) => {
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
                  onMouseLeave={() => setTooltip(null)}
                  onClick={() => {
                    if (isoCode) {
                      onSelectState(isoCode, metric?.state_name || rawName);
                    }
                  }}
                />
              );
            })
          }
        </Geographies>
      </ComposableMap>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm px-4 py-2.5 rounded-xl border border-slate-200/80 shadow-sm text-xs text-slate-500">
        <div className="font-semibold text-slate-700 mb-1.5">Dryers Installed</div>
        <div className="flex items-center gap-1">
          <span className="text-[10px]">0</span>
          <span className="w-5 h-3 rounded-sm bg-slate-100 inline-block" />
          {COLOR_RANGE.map((c) => (
            <span
              key={c}
              style={{ backgroundColor: c }}
              className="w-5 h-3 rounded-sm inline-block"
            />
          ))}
          <span className="text-[10px]">High</span>
        </div>
      </div>

      {/* Tooltip — portaled to body so `fixed` resolves against the viewport,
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
