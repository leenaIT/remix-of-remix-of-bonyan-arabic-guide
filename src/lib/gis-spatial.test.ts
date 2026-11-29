import { describe, expect, it } from 'vitest';
import { calculateParcelOverlapPercent, computeSpatialIntersections, pointInGeometry, type RegulatoryGeometry } from './gis-spatial';
import { sportsBoulevardWadiHanifaParcel, verifiedLocation } from './map-locations';

describe('GIS spatial intersection engine', () => {
  it('supports both Polygon and MultiPolygon containment accurately', () => {
    const multi: RegulatoryGeometry = {
      type: 'MultiPolygon',
      coordinates: [
        [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]],
        [[[10, 10], [12, 10], [12, 12], [10, 12], [10, 10]]],
      ],
    };
    expect(pointInGeometry([1, 1], multi)).toBe(true);
    expect(pointInGeometry([11, 11], multi)).toBe(true);
    expect(pointInGeometry([5, 5], multi)).toBe(false);
  });

  it('computes partial intersection percentage deterministically', () => {
    const parcel = [[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]];
    const halfZone: RegulatoryGeometry = {
      type: 'Polygon',
      coordinates: [[[-1, -1], [1, -1], [1, 3], [-1, 3], [-1, -1]]],
    };
    const hit = calculateParcelOverlapPercent(parcel, halfZone, 20);
    expect(hit.intersects).toBe(true);
    expect(hit.intersectionType).toBe('partial');
    expect(hit.overlapPercent).toBeGreaterThanOrEqual(45);
    expect(hit.overlapPercent).toBeLessThanOrEqual(55);
  });

  it('detects overlapping Sports Boulevard and Wadi Hanifa layers on parcel 104', () => {
    const summary = computeSpatialIntersections(sportsBoulevardWadiHanifaParcel.coordinates);
    const ids = summary.intersections.map(i => i.layer.id);
    expect(ids).toContain('sports-boulevard-corridor');
    expect(ids).toContain('wadi-hanifa-zone');
    expect(ids).toContain('riyadh-municipal-zone');
    expect(ids).toContain('local-architecture-zone');
    expect(summary.hasGeographicalOverlap).toBe(true);
    expect(summary.intersections.every(i => i.overlapPercent === 100)).toBe(true);
  });

  it('keeps parcel 725 outside Sports Boulevard and Wadi Hanifa corridors', () => {
    const summary = computeSpatialIntersections(verifiedLocation.coordinates);
    const ids = summary.intersections.map(i => i.layer.id);
    expect(ids).toContain('riyadh-municipal-zone');
    expect(ids).toContain('local-architecture-zone');
    expect(ids).not.toContain('sports-boulevard-corridor');
    expect(ids).not.toContain('wadi-hanifa-zone');
  });
});