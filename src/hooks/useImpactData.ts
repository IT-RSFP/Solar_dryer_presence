/**
 * Loads the impact snapshot from the Apps Script web app.
 *
 * Live data is the source of truth. The snapshot bundled in
 * `src/data/impactData.ts` is a fallback used *only* when the fetch fails, and
 * the hook always reports which of the two you are looking at so the UI can say
 * so out loud — a stale figure that looks live is worse than no figure.
 *
 * The endpoint is `<web app>/exec?format=json`. Two things about it shape the
 * code below:
 *
 *  - Apps Script answers simple GETs with `Access-Control-Allow-Origin: *`, but
 *    any custom request header triggers a CORS preflight it handles badly. So
 *    the request carries no headers at all.
 *  - When `getImpactData()` throws (a malformed sheet row), Apps Script returns
 *    an HTML error page with status 200 — not JSON. Parsing blind would surface
 *    "Unexpected token <" to the user, so the body is read as text first and the
 *    real message dug out of the page.
 */

import { useCallback, useEffect, useState } from "react";
import { impactData as bundledSnapshot } from "../data/impactData";
import type { ImpactData } from "../data/impactData";

const ENDPOINT = import.meta.env.VITE_IMPACT_API_URL;

/** Apps Script cold starts can take several seconds; give it room, not forever. */
const TIMEOUT_MS = 20_000;

export type ImpactSource = "live" | "snapshot";

export interface ImpactDataState {
  data: ImpactData;
  /** Which copy `data` is — drives the stale-data warning. */
  source: ImpactSource;
  loading: boolean;
  /** Why live data is unavailable. Non-null only when `source` is "snapshot". */
  error: string | null;
  /** When the live payload arrived. Null while on the snapshot. */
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

const NOT_CONFIGURED =
  "VITE_IMPACT_API_URL is not set in this build. Add it to .env, then restart the " +
  "dev server — Vite only reads .env at startup, so editing it while the server " +
  "is running has no effect.";

export function useImpactData(): ImpactDataState {
  // Starting on the snapshot is the correct resting state when no endpoint is
  // configured, so it is an initial value rather than something an effect
  // assigns — no cascading render, and nothing to clean up.
  const [data, setData] = useState<ImpactData>(bundledSnapshot);
  const [source, setSource] = useState<ImpactSource>("snapshot");
  const [error, setError] = useState<string | null>(ENDPOINT ? null : NOT_CONFIGURED);
  const [fetchedAt, setFetchedAt] = useState<Date | null>(null);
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

        setData(validated);
        setSource("live");
        setFetchedAt(new Date());
        setError(null);
      } catch (cause) {
        if (cancelled) return;
        setData(bundledSnapshot);
        setSource("snapshot");
        setFetchedAt(null);
        setError(describeFailure(cause));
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

  return { data, source, loading, error, fetchedAt, configured: Boolean(ENDPOINT), reload };
}
