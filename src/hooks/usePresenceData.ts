import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { DistrictRow, SummaryRow } from "../types/presence";

/**
 * PostgREST caps a response at 1000 rows, so district rows are paged in.
 *
 * v_district_presence is ~600 rows (~70 KB) today, which is one page. If the
 * view ever grows past a few thousand rows, serve the national dot layer from
 * a pre-aggregated view instead of raising the page count here.
 */
const DISTRICT_PAGE_SIZE = 1000;

export function usePresenceData() {
  const [summaryRows, setSummaryRows] = useState<SummaryRow[]>([]);
  const [loadingSummary, setLoadingSummary] = useState<boolean>(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [districtRows, setDistrictRows] = useState<DistrictRow[]>([]);
  const [loadingDistricts, setLoadingDistricts] = useState<boolean>(true);
  const [districtError, setDistrictError] = useState<string | null>(null);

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

  /*
   * 2. Fetch every district row once, for the whole country.
   *
   * This used to be an on-demand per-state query behind an LRU cache. The map
   * now plots a dot for every district nationally, so the full set is needed
   * up front regardless — one request beats one per state, and it guarantees
   * the dots, the spotlight card and the side panel all read the same numbers.
   */
  useEffect(() => {
    let isMounted = true;

    async function loadDistricts() {
      setLoadingDistricts(true);
      const all: DistrictRow[] = [];

      for (let from = 0; ; from += DISTRICT_PAGE_SIZE) {
        const { data, error } = await supabase
          .from("v_district_presence")
          .select("*")
          // Paging without a deterministic order can repeat or skip rows
          // between pages, so sort on a key that is unique per row group.
          .order("state_code", { ascending: true })
          .order("district_or_city", { ascending: true })
          .order("fiscal_year", { ascending: true })
          .range(from, from + DISTRICT_PAGE_SIZE - 1);

        if (error) {
          if (isMounted) setDistrictError(error.message);
          break;
        }

        const page = (data as DistrictRow[]) ?? [];
        all.push(...page);
        if (page.length < DISTRICT_PAGE_SIZE) break;
      }

      if (!isMounted) return;
      setDistrictRows(all);
      setLoadingDistricts(false);
    }

    loadDistricts();
    return () => {
      isMounted = false;
    };
  }, []);

  return {
    summaryRows,
    loadingSummary,
    summaryError,
    districtRows,
    loadingDistricts,
    districtError,
  };
}
