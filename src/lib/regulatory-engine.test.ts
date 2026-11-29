import { describe, expect, it } from 'vitest';
import { analyzeParcelRegulations, solveNumericalRange } from './regulatory-engine';
import { sportsBoulevardWadiHanifaParcel, verifiedLocation } from './map-locations';
import { groundingPrompt } from './ai/grounding';

describe('Autonomous Regulatory Reasoning & Constraint Solver', () => {
  it('calculates mathematical intersections for compatible numerical bounds', () => {
    const height = solveNumericalRange([
      { source: 'A', max: 15, unit: 'م' },
      { source: 'B', max: 12, unit: 'م' },
    ]);
    expect(height.compatible).toBe(true);
    expect(height.effectiveMax).toBe(12);

    const setback = solveNumericalRange([
      { source: 'A', min: 3, unit: 'م' },
      { source: 'B', min: 4, unit: 'م' },
    ]);
    expect(setback.compatible).toBe(true);
    expect(setback.effectiveMin).toBe(4);

    const impossible = solveNumericalRange([
      { source: 'A', min: 10, unit: 'م' },
      { source: 'B', max: 6, unit: 'م' },
    ]);
    expect(impossible.compatible).toBe(false);
  });

  it('evaluates parcel 104 with 4+ references, RCRC §1.2 exclusion, SBC preservation, and conditional alternatives', () => {
    const result = analyzeParcelRegulations({
      location: sportsBoulevardWadiHanifaParcel,
      landUse: 'سكني',
      projectType: 'فيلا سكنية',
    });

    expect(result.applicableReferences.length).toBeGreaterThanOrEqual(6);
    expect(result.parcel.demoNotice).toBe('بيانات تجريبية لأغراض العرض');

    const exclusion = result.requirements.find(r => r.id === 'req-subdivision-exclusion');
    expect(exclusion?.relationship).toBe('أولوية تنظيمية موثقة');
    expect(exclusion?.decisionBases).toContain('استثناء تنظيمي موثق');

    const sbc = result.requirements.find(r => r.id === 'req-sbc-safety');
    expect(sbc?.relationship).toBe('اشتراطات متكاملة');

    const walls = result.requirements.find(r => r.id === 'req-walls-conflict');
    expect(walls?.relationship).toBe('حل تصميمي مشروط');
    expect(walls?.isConflict).toBe(true);

    // Courtyard House alternative yields 75% coverage, conservative yields 70%
    expect(result.solution.available).toBe(true);
    expect(result.solution.recommendedHeightM).toBe(12);
    expect(result.solution.maxCoverageRatio).toBe(0.75);
    expect(result.solution.envelope).not.toBeNull();

    const conservative = analyzeParcelRegulations({
      location: sportsBoulevardWadiHanifaParcel,
      landUse: 'سكني',
      projectType: 'فيلا سكنية',
      selectedAlternativeId: 'conservative-shared',
    });
    expect(conservative.solution.maxCoverageRatio).toBe(0.7);
    expect(conservative.solution.buildableFootprintArea).toBeLessThan(result.solution.buildableFootprintArea ?? 999);
  });

  it('preserves parcel 725 verified behavior without fabricating spatial envelopes', () => {
    const result = analyzeParcelRegulations({
      location: verifiedLocation,
      landUse: 'سكني',
      projectType: 'فيلا سكنية',
    });
    expect(result.solution.envelope).toBeNull();
    expect(result.applicableReferences.length).toBeGreaterThanOrEqual(4);
    expect(result.requirements.some(r => r.id === 'n-coverage' && r.isConflict)).toBe(true);
  });

  it('grounds Claude on Sports Boulevard x Wadi Hanifa deterministic results for parcel 104', () => {
    const prompt = groundingPrompt({ parcelNumber: '104', landUse: 'سكني', projectType: 'فيلا سكنية' });
    expect(prompt).toContain('وادي حنيفة');
    expect(prompt).toContain('المسار الرياضي');
    expect(prompt).toContain('بيانات تجريبية لأغراض العرض');
    expect(prompt).toContain('تواصل مع مختص');
  });
});