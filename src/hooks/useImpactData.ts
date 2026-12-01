/**
 * Loads the impact snapshot from the Apps Script web app.
 *
 * ── Three copies, in order of preference ──
 *
 *   live      just fetched from the endpoint — always the goal
 *   cache     the last successful fetch, kept in localStorage
 *   snapshot  the copy bundled in `src/data/impactData.ts`, last resort
 *
 * ── Why a cache does not weaken "always live" ──
 *
 * The brief was that every client request shows live data, and that stale
 * figures must never pass for current ones. A plain cache would break both.
 * This is stale-while-revalidate instead: a cached copy renders immediately so
 * nobody waits on an Apps Script cold start, *and* the live fetch still goes
 * out on every single load. When it returns, the fresh data replaces what is
 * on screen. The cache removes the wait, not the request.
 *
 * Honesty is preserved by labelling: while revalidating, the UI says it is
 * showing a saved copy and updating. Only if the revalidation fails does the
 * copy's age get promoted to a warning. There is no state in which cached
 * numbers are presented as live ones.
 *
 * ── Endpoint quirks this works around ──
 *
 *  - Apps Script answers simple GETs with `Access-Control-Allow-Origin: *`,
 *    but any custom request header triggers a CORS preflight it handles
 *    badly. So the request carries no headers at all.
 *  - When `getImpactData()` throws (a malformed sheet row), Apps Script
 *    returns an HTML error page with status 200 — not JSON. Parsing blind
 *    would surface "Unexpected token <" to the user, so the body is read as
 *    text first and the real message dug out of the page.
 */

import { useCallback, useEffect, useState } from "react";
import { impactData as bundledSnapshot } from "../data/impactData";
import type { ImpactData } from "../data/impactData";

const ENDPOINT = import.meta.env.VITE_IMPACT_API_URL;

/** Apps Script cold starts can take several seconds; give it room, not forever. */
const TIMEOUT_MS = 20_000;

/** Bump the version when the cached shape changes; older entries are ignored. */
const CACHE_KEY = "rsfp:impact:v1";

/**
 * A copy older than this is discarded rather than shown, even briefly. The
 * report's data moves on a monthly cadence, so a week is generous; the point
 * is only to stop a laptop reopened after a long break flashing stale figures
 * before the fetch lands.
 */
const CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export type ImpactSource = "live" | "cache" | "snapshot";

export interface ImpactDataState {
  data: ImpactData;
  /** Which of the three copies `data` is. Drives the status pill and banner. */
  source: ImpactSource;
  /** True while a live fetch is in flight, including a background revalidate. */
  loading: boolean;
  /** Why live data is unavailable. Null whenever `source` is "live". */
  error: string | null;
  /**
   * When this copy came off the endpoint — the original fetch time for a
   * cached copy, so the UI can say how old it is. Null for the bundled
   * snapshot, which has no fetch time.
   */
  fetchedAt: Date | null;
  /**
   * Whether an endpoint URL exists in this build at all. Without one there is
   * nothing for `reload()` to call, so the UI must offer configuration
   * instructions rather than a Retry button that cannot do anything.
   */
  configured: boolean;
  reload: () => void;
}

/** The four tables every calculation needs; `sdg` may legitimately be absent. */
const REQUIRED = ["config", "master", "sales", "social"] as const;

/**
 * Accepts the payload only if it carries the tables the report reads. Column
 * counts are deliberately not checked: the live endpoint returns `config` with
 * 2 columns and `sales` with 4, narrower than the bundled snapshot, and no
 * calculation touches the extra ones.
 */
function validate(payload: unknown): ImpactData {
  if (payload == null || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("The endpoint did not return a data object.");
  }
  const tables = payload as Record<string, unknown>;

  for (const key of REQUIRED) {
    if (!Array.isArray(tables[key])) {
      throw new Error(`The response is missing its "${key}" table.`);
    }
    if ((tables[key] as unknown[]).length === 0) {
      throw new Error(`The "${key}" table came back empty.`);
    }
  }
  if (tables.sdg != null && !Array.isArray(tables.sdg)) {
    throw new Error(`The "sdg" table is not a list.`);
  }

  return payload as ImpactData;
}

// ── Cache ──

interface CacheEntry {
  savedAt: number;
  data: ImpactData;
}

/**
 * Every failure mode here — storage disabled in private mode, blocked by
 * policy, corrupt JSON, an entry written by an older build — means the same
 * thing: there is no usable cache. The report works without one.
 */
function readCache(): { data: ImpactData; savedAt: Date } | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;

    const entry = JSON.parse(raw) as CacheEntry;
    if (typeof entry?.savedAt !== "number") return null;

    const age = Date.now() - entry.savedAt;
    // A negative age means the clock moved; treat it as unusable.
    if (!(age >= 0) || age > CACHE_MAX_AGE_MS) return null;

    // The same gate a live response passes. A cached copy from an older
    // schema, or one edited by hand in devtools, must not reach the report.
    return { data: validate(entry.data), savedAt: new Date(entry.savedAt) };
  } catch {
    return null;
  }
}

function writeCache(data: ImpactData): void {
  try {
    const entry: CacheEntry = { savedAt: Date.now(), data };
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Private mode, blocked storage, or quota. Nothing to do: the next load
    // simply pays the fetch wait again.
  }
}

// ── Error messages ──

const NOT_CONFIGURED =
  "VITE_IMPACT_API_URL is not set in this build. Add it to .env, then restart the " +
  "dev server — Vite only reads .env at startup, so editing it while the server " +
  "is running has no effect.";

/**
 * Pulls something human-readable out of an Apps Script HTML error page, which
 * normally carries the thrown message (e.g. "Invalid sales record").
 */
function describeNonJson(body: string): string {
  const text = body
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

  const thrown = text.match(/(?:Exception|Error|Invalid)[^.]{0,160}/i);
  if (thrown) return `The sheet rejected the request — ${thrown[0].trim()}`;
  if (/sign in|authoriz|permission/i.test(text)) {
    return "The endpoint asked for a Google sign-in. Re-deploy it with access set to “Anyone”.";
  }
  return text
    ? `The endpoint returned a web page instead of data: ${text.slice(0, 140)}…`
    : "The endpoint returned something that is not JSON.";
}

function describeFailure(cause: unknown): string {
  if (cause instanceof DOMException && cause.name === "AbortError") {
    return `The report endpoint did not respond within ${TIMEOUT_MS / 1000} seconds.`;
  }
  if (cause instanceof TypeError) {
    // fetch() rejects with TypeError for offline, DNS and CORS failures alike.
    return navigator.onLine
      ? "Could not reach the report endpoint. It may be offline, or blocked by the network."
      : "No internet connection.";
  }
  return cause instanceof Error ? cause.message : String(cause);
}

// ── Hook ──

interface Loaded {
  data: ImpactData;
  source: ImpactSource;
  fetchedAt: Date | null;
  error: string | null;
}

/**
 * Resolved once, during the first render, so a cache hit paints immediately
 * with no spinner and no flash of the bundled snapshot.
 */
function initialState(): Loaded {
  const cached = readCache();
  if (cached) {
    return { data: cached.data, source: "cache", fetchedAt: cached.savedAt, error: null };
  }
  return {
    data: bundledSnapshot,
    source: "snapshot",
    fetchedAt: null,
    error: ENDPOINT ? null : NOT_CONFIGURED,
  };
}

export function useImpactData(): ImpactDataState {
  // One object rather than four pieces of state: the four always change
  // together, and a partial update would briefly describe a copy that is not
  // the one on screen.
  const [loaded, setLoaded] = useState<Loaded>(initialState);
  const [loading, setLoading] = useState(Boolean(ENDPOINT));

  /** Bumped by reload(); re-runs the effect below. */
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => {
    if (!ENDPOINT) return;
    setLoading(true);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!ENDPOINT) return;

    // `cancelled` covers StrictMode's double mount and any reload that
    // supersedes a request still in flight.
    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    (async () => {
      try {
        // No headers: anything custom would trigger a CORS preflight.
        const response = await fetch(ENDPOINT, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`The report endpoint returned HTTP ${response.status}.`);
        }

        const body = await response.text();
        let parsed: unknown;
        try {
          parsed = JSON.parse(body);
        } catch {
          throw new Error(describeNonJson(body));
        }
        const validated = validate(parsed);
        if (cancelled) return;

        writeCache(validated);
        setLoaded({ data: validated, source: "live", fetchedAt: new Date(), error: null });
      } catch (cause) {
        if (cancelled) return;
        const message = describeFailure(cause);
        // Keep whatever is already on screen — a cached copy beats falling
        // back to the bundled snapshot, which is older still. Only its label
        // changes, from "updating" to a warning carrying its age.
        setLoaded((current) =>
          current.source === "cache"
            ? { ...current, error: message }
            : {
                data: bundledSnapshot,
                source: "snapshot",
                fetchedAt: null,
                error: message,
              }
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  return { ...loaded, loading, configured: Boolean(ENDPOINT), reload };
}
