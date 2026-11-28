/**
 * Minimal declaration for the one topojson-client function we use.
 *
 * topojson-client ships no types of its own and `@types/topojson-client` is not
 * installed; this avoids adding a dependency for a single call signature.
 */
declare module "topojson-client" {
  import type { FeatureCollection, Geometry, GeoJsonProperties } from "geojson";
  import type { Topology, GeometryObject } from "topojson-specification";

  export function feature(
    topology: Topology,
    object: GeometryObject
  ): FeatureCollection<Geometry, GeoJsonProperties>;
}
