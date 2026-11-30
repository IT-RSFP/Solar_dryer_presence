/**
 * The app's two pages, addressable by URL.
 *
 *   /                 the solar dryer presence dashboard
 *   /impact-report    the impact report
 *
 * Hand-rolled on the History API rather than pulling in a router: there are
 * two routes, no nesting, no params and no data loading per route, so a
 * dependency would be more surface than the problem. If the app grows past a
 * handful of pages, swapping this for react-router is a contained change —
 * everything outside this file speaks in `Route` values, not URLs.
 *
 * ── Deployment note ──
 * These are real paths, not hash fragments, so the host must serve index.html
 * for unknown paths or a refresh on /impact-report will 404. `vite dev` and
 * `vite preview` both do this already; a static host needs a rewrite rule.
 */

import { useCallback, useEffect, useState } from "react";

export type Route = "dashboard" | "impact";

/** Vite's base with no trailing slash: "" for "/", "/app" for "/app/". */
const BASE = import.meta.env.BASE_URL.replace(/\/+$/, "");

const PATH_FOR: Record<Route, string> = {
  dashboard: `${BASE}/`,
  impact: `${BASE}/impact-report`,
};

const TITLE_FOR: Record<Route, string> = {
  dashboard: "RSFP | Solar Dryer Presence",
  impact: "RSFP | Impact Report",
};

/** Anything unrecognised resolves to the dashboard. */
function routeFor(pathname: string): Route {
  const trimmed = pathname.replace(/\/+$/, "") || "/";
  const relative =
    BASE && trimmed.startsWith(BASE) ? trimmed.slice(BASE.length) || "/" : trimmed;
  return relative === "/impact-report" ? "impact" : "dashboard";
}

export function useRoute(): { route: Route; navigate: (next: Route) => void } {
  const [route, setRoute] = useState<Route>(() => routeFor(window.location.pathname));

  // Browser back/forward buttons.
  useEffect(() => {
    const onPopState = () => setRoute(routeFor(window.location.pathname));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Keep the address bar and tab title honest. Both are external systems, so
  // this is effect work rather than something to compute during render.
  useEffect(() => {
    document.title = TITLE_FOR[route];
    // A URL that resolved to this route but isn't its canonical path (a typo,
    // or a trailing slash) is tidied without adding a history entry.
    if (window.location.pathname !== PATH_FOR[route]) {
      window.history.replaceState(null, "", PATH_FOR[route] + window.location.search);
    }
  }, [route]);

  const navigate = useCallback((next: Route) => {
    if (window.location.pathname !== PATH_FOR[next]) {
      window.history.pushState(null, "", PATH_FOR[next]);
    }
    setRoute(next);
    window.scrollTo({ top: 0 });
  }, []);

  return { route, navigate };
}
