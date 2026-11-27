import React, { useMemo, useState } from "react";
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

// Normalizes TopoJSON state names to canonical ISO codes in Supabase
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

const COLOR_RANGE = ["#d1fae5", "#6ee7b7", "#34d399", "#10b981", "#047857"];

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
    <div className="relative w-full h-135 bg-slate-50 rounded-xl border border-slate-200 overflow-hidden flex items-center justify-center">
      <ComposableMap
        projection="geoMercator"
        projectionConfig={{ scale: 950, center: [82.8, 22.5] }}
        className="w-full h-full"
      >
        <Geographies geography="/india-states.topo.json">
          {({ geographies }) =>
            geographies.map((geo) => {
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

              const fillColor =
                units > 0 ? colorScale(units) : "#e2e8f0";

              return (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  fill={fillColor}
                  stroke={isSelected ? "#0f172a" : "#ffffff"}
                  strokeWidth={isSelected ? 1.8 : 0.7}
                  style={{
                    default: { outline: "none", cursor: isoCode ? "pointer" : "default" },
                    hover: {
                      fill: units > 0 ? "#059669" : "#cbd5e1",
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
      <div className="absolute bottom-4 left-4 bg-white/95 backdrop-blur px-3 py-2 rounded-lg border border-slate-200 shadow-sm text-xs text-slate-600">
        <div className="font-medium text-slate-800 mb-1">Solar Dryers Installed</div>
        <div className="flex items-center gap-1.5">
          <span>0</span>
          <span className="w-4 h-3 rounded-xs bg-slate-200 inline-block" />
          {COLOR_RANGE.map((c) => (
            <span
              key={c}
              style={{ backgroundColor: c }}
              className="w-4 h-3 rounded-xs inline-block"
            />
          ))}
          <span>High</span>
        </div>
      </div>

      {/* Floating Tooltip */}
      {tooltip && (
        <div
          style={{ left: tooltip.x + 14, top: tooltip.y + 14 }}
          className="fixed z-50 pointer-events-none bg-slate-900 text-white px-3 py-2 rounded-lg shadow-lg text-xs"
        >
          <div className="font-semibold text-sm">{tooltip.name}</div>
          <div className="text-emerald-300 mt-0.5">
            {tooltip.units.toLocaleString()} Dryers ({tooltip.orders} Orders)
          </div>
        </div>
      )}
    </div>
  );
};