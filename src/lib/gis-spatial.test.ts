import { describe, expect, it } from 'vitest';
import {
  calculateParcelOverlapPercent,
  computeSpatialIntersections,
  findLayersAtPoint,
  pointInGeometry,
  regulatoryGisLayers,
  type RegulatoryGeometry,
} from './gis-spatial';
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

  it('assigns six distinct colors with 25-40% fill opacity and demo boundary labels', () => {
    expect(regulatoryGisLayers).toHaveLength(6);
    const colorById = new Map(regulatoryGisLayers.map(layer => [layer.id, layer.color]));
    expect(new Set(colorById.values()).size).toBe(6);
    expect(colorById.get('sports-boulevard-corridor')).toBe('#f97316');
    expect(colorById.get('wadi-hanifa-zone')).toBe('#22c55e');
    expect(colorById.get('commercial-corridors-zone')).toBe('#a855f7');
    expect(colorById.get('local-architecture-zone')).toBe('#3b82f6');
    expect(colorById.get('riyadh-municipal-zone')).toBe('#eab308');
    expect(colorById.get('diriyah-heritage-buffer')).toBe('#9a5b25');
    for (const layer of regulatoryGisLayers) {
      expect(layer.fillOpacity).toBeGreaterThanOrEqual(0.25);
      expect(layer.fillOpacity).toBeLessThanOrEqual(0.4);
      expect(layer.verificationStatus).toBe('بيانات تجريبية لأغراض العرض');
      expect(layer.labelAnchors.length).toBeGreaterThan(0);
    }
  });

  it('identifies overlapping regulatory layers when clicking a colored map point', () => {
    const overlapHits = findLayersAtPoint([46.578, 24.7165]).map(l => l.id);
    expect(overlapHits).toContain('sports-boulevard-corridor');
    expect(overlapHits).toContain('wadi-hanifa-zone');
    expect(overlapHits).toContain('local-architecture-zone');
    expect(overlapHits).toContain('riyadh-municipal-zone');
    expect(overlapHits[0]).toBe('sports-boulevard-corridor');

    const commercialHits = findLayersAtPoint([46.666, 24.742]).map(l => l.id);
    expect(commercialHits).toContain('commercial-corridors-zone');

    const heritageHits = findLayersAtPoint([46.564, 24.752]).map(l => l.id);
    expect(heritageHits).toContain('diriyah-heritage-buffer');
  });
});