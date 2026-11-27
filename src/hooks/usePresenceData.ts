import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import type { DistrictRow, SummaryRow } from "../types/presence";

const MAX_CACHED_STATES = 10;

export function usePresenceData() {
  const [summaryRows, setSummaryRows] = useState<SummaryRow[]>([]);
  const [loadingSummary, setLoadingSummary] = useState<boolean>(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [activeDistricts, setActiveDistricts] = useState<DistrictRow[]>([]);
  const [loadingDistricts, setLoadingDistricts] = useState<boolean>(false);

  // Bounded LRU cache (max 10 states, ~30 KB ceiling)
  const districtCacheRef = useRef<Map<string, DistrictRow[]>>(new Map());
  const inFlightRef = useRef<Set<string>>(new Set());

  // 1. Fetch v_presence_summary once on mount (278 rows, < 20 KB)
  useEffect(() => {
    let isMounted = true;

    async function loadSummary() {
      setLoadingSummary(true);
      const { data, error } = await supabase
        .from("v_presence_summary")
        .select("*");

      if (!isMounted) return;

      if (error) {
        setSummaryError(error.message);
      } else {
        setSummaryRows((data as SummaryRow[]) || []);
      }
      setLoadingSummary(false);
    }

    loadSummary();
    return () => {
      isMounted = false;
    };
  }, []);

  // 2. On-demand district fetch with 10-state LRU eviction
  const fetchStateDistricts = useCallback(async (stateCode: string | null) => {
    if (!stateCode) {
      setActiveDistricts([]);
      return;
    }

    const cache = districtCacheRef.current;

    // Cache hit -> refresh LRU position
    if (cache.has(stateCode)) {
      const cached = cache.get(stateCode)!;
      cache.delete(stateCode);
      cache.set(stateCode, cached);
      setActiveDistricts(cached);
      return;
    }

    // Prevent duplicate concurrent fetches
    if (inFlightRef.current.has(stateCode)) return;
    inFlightRef.current.add(stateCode);
    setLoadingDistricts(true);

    const { data, error } = await supabase
      .from("v_district_presence")
      .select("*")
      .eq("state_code", stateCode);

    inFlightRef.current.delete(stateCode);
    setLoadingDistricts(false);

    if (!error && data) {
      const rows = data as DistrictRow[];
      if (cache.size >= MAX_CACHED_STATES) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey) cache.delete(oldestKey);
      }
      cache.set(stateCode, rows);
      setActiveDistricts(rows);
    }
  }, []);

  return {
    summaryRows,
    loadingSummary,
    summaryError,
    activeDistricts,
    loadingDistricts,
    fetchStateDistricts,
  };
}