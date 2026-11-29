import gisData from '@/data/regulatory-gis.json';

export type GeoPosition = [number, number]; // [lng, lat]
export type GeoRing = GeoPosition[];
export type GeoPolygonGeometry = { type: 'Polygon'; coordinates: GeoRing[] };
export type GeoMultiPolygonGeometry = { type: 'MultiPolygon'; coordinates: GeoRing[][] };
export type RegulatoryGeometry = GeoPolygonGeometry | GeoMultiPolygonGeometry;

export type GisLabelAnchor = {
  label: string;
  position: [number, number]; // [lat, lng]
  minZoom: number;
};

export type RegulatoryGisLayer = {
  id: string;
  regulationId: string;
  name: string;
  shortName: string;
  codeBadge: string;
  authority: string;
  category: string;
  color: string;
  colorToken: string;
  fillOpacity: number;
  minZoom: number;
  labelMinZoom: number;
  verificationStatus: string;
  requirementsSummary: string[];
  referenceDocumentId: string | null;
  referencePage: number;
  referenceTitle: string;
  officialUrl: string;
  labelAnchors: GisLabelAnchor[];
  geometry: RegulatoryGeometry;
};

export type SpatialIntersection = {
  layer: RegulatoryGisLayer;
  intersects: boolean;
  overlapPercent: number;
  intersectionType: 'full' | 'partial' | 'boundary';
};

export type SpatialAnalysisSummary = {
  intersections: SpatialIntersection[];
  hasGeographicalOverlap: boolean;
  geographicalLayerCount: number;
  demoNotice: string;
};

export const regulatoryGisNotice = gisData.notice;
export const regulatoryGisColorNotice = gisData.colorNotice;
export const regulatoryGisMethodology = gisData.methodology;
export const regulatoryGisLayers = gisData.layers as unknown as RegulatoryGisLayer[];

const layerById = new Map<string, RegulatoryGisLayer>(regulatoryGisLayers.map(layer => [layer.id, layer]));

export function getGisLayerById(id: string | null | undefined): RegulatoryGisLayer | undefined {
  return id ? layerById.get(id) : undefined;
}

export function getGisColorForLayer(gisLayerId: string | null | undefined): string | null {
  return getGisLayerById(gisLayerId)?.color ?? null;
}

/** Finds all visible regulatory layers covering a clicked [lng, lat] point, topmost-first. */
export function findLayersAtPoint(
  point: GeoPosition,
  visibleIds?: readonly string[],
  layers: readonly RegulatoryGisLayer[] = regulatoryGisLayers,
): RegulatoryGisLayer[] {
  const visibleSet = visibleIds ? new Set(visibleIds) : null;
  const hits: RegulatoryGisLayer[] = [];
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i];
    if (!layer) continue;
    if (visibleSet && !visibleSet.has(layer.id)) continue;
    if (pointInGeometry(point, layer.geometry)) hits.push(layer);
  }
  return hits;
}

/** Standard ray-casting test for a point [lng, lat] inside a single linear ring. */
export function pointInRing(point: GeoPosition, ring: readonly number[][]): boolean {
  const [px, py] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i]?.[0] ?? 0, yi = ring[i]?.[1] ?? 0;
    const xj = ring[j]?.[0] ?? 0, yj = ring[j]?.[1] ?? 0;
    const intersects = (yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-12) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** Checks point containment in a Polygon (outer ring minus optional holes). */
export function pointInPolygonRings(point: GeoPosition, rings: readonly (readonly number[][])[]): boolean {
  const outer = rings[0];
  if (!outer || !pointInRing(point, outer)) return false;
  for (let h = 1; h < rings.length; h++) {
    const hole = rings[h];
    if (hole && pointInRing(point, hole)) return false;
  }
  return true;
}

/** Checks whether a [lng, lat] point lies within a Polygon or MultiPolygon geometry. */
export function pointInGeometry(point: GeoPosition, geometry: RegulatoryGeometry): boolean {
  if (geometry.type === 'Polygon') return pointInPolygonRings(point, geometry.coordinates);
  return geometry.coordinates.some(poly => pointInPolygonRings(point, poly));
}

function segmentsIntersect(a: GeoPosition, b: GeoPosition, c: GeoPosition, d: GeoPosition): boolean {
  const ccw = (p1: GeoPosition, p2: GeoPosition, p3: GeoPosition) =>
    (p3[1] - p1[1]) * (p2[0] - p1[0]) > (p2[1] - p1[1]) * (p3[0] - p1[0]);
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

function ringsShareEdge(a: readonly number[][], b: readonly number[][]): boolean {
  for (let i = 0; i < a.length - 1; i++) {
    const a1: GeoPosition = [a[i]?.[0] ?? 0, a[i]?.[1] ?? 0];
    const a2: GeoPosition = [a[i + 1]?.[0] ?? 0, a[i + 1]?.[1] ?? 0];
    for (let j = 0; j < b.length - 1; j++) {
      const b1: GeoPosition = [b[j]?.[0] ?? 0, b[j]?.[1] ?? 0];
      const b2: GeoPosition = [b[j + 1]?.[0] ?? 0, b[j + 1]?.[1] ?? 0];
      if (segmentsIntersect(a1, a2, b1, b2)) return true;
    }
  }
  return false;
}

function geometryOuterRings(geometry: RegulatoryGeometry): GeoRing[] {
  if (geometry.type === 'Polygon') return geometry.coordinates[0] ? [geometry.coordinates[0]] : [];
  return geometry.coordinates.map(poly => poly[0]).filter((ring): ring is GeoRing => Boolean(ring));
}

function boundingBox(ring: readonly number[][]) {
  let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
  for (const pt of ring) {
    const lng = pt[0] ?? 0, lat = pt[1] ?? 0;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return { minLng, maxLng, minLat, maxLat };
}

/**
 * Deterministic spatial intersection and area-percentage calculation between a parcel ring
 * ([lng, lat][]) and any Polygon or MultiPolygon regulatory geometry.
 */
export function calculateParcelOverlapPercent(
  parcelRing: readonly number[][],
  geometry: RegulatoryGeometry,
  gridSteps = 20,
): { intersects: boolean; overlapPercent: number; intersectionType: 'full' | 'partial' | 'boundary' } {
  if (parcelRing.length < 3) return { intersects: false, overlapPercent: 0, intersectionType: 'boundary' };
  const vertices = parcelRing.map(([lng = 0, lat = 0]): GeoPosition => [lng, lat]);
  const verticesInside = vertices.filter(v => pointInGeometry(v, geometry)).length;
  if (verticesInside === vertices.length) {
    // Check whether any hole or concave notch cuts inside the parcel using a deterministic sample grid
    const box = boundingBox(parcelRing);
    let totalInParcel = 0, totalInBoth = 0;
    for (let ix = 0; ix < gridSteps; ix++) {
      const lng = box.minLng + ((ix + 0.5) / gridSteps) * (box.maxLng - box.minLng);
      for (let iy = 0; iy < gridSteps; iy++) {
        const lat = box.minLat + ((iy + 0.5) / gridSteps) * (box.maxLat - box.minLat);
        const pt: GeoPosition = [lng, lat];
        if (pointInRing(pt, parcelRing)) {
          totalInParcel++;
          if (pointInGeometry(pt, geometry)) totalInBoth++;
        }
      }
    }
    const pct = totalInParcel > 0 ? Math.round((totalInBoth / totalInParcel) * 100) : 100;
    return { intersects: true, overlapPercent: pct, intersectionType: pct >= 99 ? 'full' : 'partial' };
  }

  const box = boundingBox(parcelRing);
  let totalInParcel = 0, totalInBoth = 0;
  for (let ix = 0; ix < gridSteps; ix++) {
    const lng = box.minLng + ((ix + 0.5) / gridSteps) * (box.maxLng - box.minLng);
    for (let iy = 0; iy < gridSteps; iy++) {
      const lat = box.minLat + ((iy + 0.5) / gridSteps) * (box.maxLat - box.minLat);
      const pt: GeoPosition = [lng, lat];
      if (pointInRing(pt, parcelRing)) {
        totalInParcel++;
        if (pointInGeometry(pt, geometry)) totalInBoth++;
      }
    }
  }

  if (totalInBoth > 0) {
    const pct = Math.max(1, Math.round((totalInBoth / Math.max(1, totalInParcel)) * 100));
    return { intersects: true, overlapPercent: pct, intersectionType: pct >= 99 ? 'full' : 'partial' };
  }

  const outerRings = geometryOuterRings(geometry);
  const edgeHit = verticesInside > 0 || outerRings.some(ring => ringsShareEdge(parcelRing, ring) || ring.some(pt => pointInRing(pt, parcelRing)));
  if (edgeHit) return { intersects: true, overlapPercent: 1, intersectionType: 'boundary' };
  return { intersects: false, overlapPercent: 0, intersectionType: 'boundary' };
}

/** Evaluates all regulatory GIS layers intersecting the given parcel polygon. */
export function computeSpatialIntersections(
  parcelRing: readonly number[][],
  layers: readonly RegulatoryGisLayer[] = regulatoryGisLayers,
): SpatialAnalysisSummary {
  const intersections: SpatialIntersection[] = [];
  for (const layer of layers) {
    const result = calculateParcelOverlapPercent(parcelRing, layer.geometry);
    if (result.intersects) {
      intersections.push({ layer, ...result });
    }
  }
  return {
    intersections,
    hasGeographicalOverlap: intersections.length >= 2,
    geographicalLayerCount: intersections.length,
    demoNotice: regulatoryGisNotice,
  };
}

/** Converts GeoJSON Polygon/MultiPolygon rings ([lng, lat]) to Leaflet [lat, lng] arrays. */
export function toLeafletLatLngs(geometry: RegulatoryGeometry): [number, number][][][] {
  if (geometry.type === 'Polygon') {
    return [geometry.coordinates.map(ring => ring.map(([lng = 0, lat = 0]): [number, number] => [lat, lng]))];
  }
  return geometry.coordinates.map(poly =>
    poly.map(ring => ring.map(([lng = 0, lat = 0]): [number, number] => [lat, lng])),
  );
}