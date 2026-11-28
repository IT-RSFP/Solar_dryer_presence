import { useEffect, useState } from "react";
import { feature } from "topojson-client";
import type { Feature, Geometry, GeoJsonProperties } from "geojson";
import type { Topology, GeometryObject } from "topojson-specification";

export type StateFeature = Feature<Geometry, GeoJsonProperties>;

/**
 * The state outlines, parsed once per page load.
 *
 * `<Geographies>` fetches this same file for the base map, but keeps the parsed
 * features to itself. The spotlight needs one state's geometry outside that
 * render prop, so we parse it here too — the second request is served from the
 * browser's HTTP cache, and the module-level cache below means every consumer
 * after the first gets the features with no work at all.
 *
 * Deliberately not passed to `<Geographies geography={...}>` as an object:
 * react-simple-maps JSON.stringify's a non-string `geography` prop on every
 * render to build its effect key, which would re-serialise 528 KB on each
 * mouse move.
 */
const TOPO_URL = "/india-states.topo.json";

let cached: StateFeature[] | null = null;
let inFlight: Promise<StateFeature[]> | null = null;

function loadFeatures(): Promise<StateFeature[]> {
  if (cached) return Promise.resolve(cached);
  if (!inFlight) {
    inFlight = fetch(TOPO_URL)
      .then((res) => {
        if (!res.ok) throw new Error(res.statusText);
        return res.json() as Promise<Topology>;
      })
      .then((topology) => {
        const key = Object.keys(topology.objects)[0];
        const collection = feature(topology, topology.objects[key] as GeometryObject);
        cached = collection.features;
        return cached;
      })
      .catch((err) => {
        inFlight = null; // allow a retry on the next mount
        throw err;
      });
  }
  return inFlight;
}

export function useIndiaFeatures(): StateFeature[] {
  const [features, setFeatures] = useState<StateFeature[]>(cached ?? []);

  useEffect(() => {
    if (cached) return;
    let active = true;
    loadFeatures()
      .then((loaded) => {
        if (active) setFeatures(loaded);
      })
      .catch(() => {
        /* base map still renders; the spotlight just stays empty */
      });
    return () => {
      active = false;
    };
  }, []);

  return features;
}
