import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LAND_USE,
  DEFAULT_PROJECT_TYPE,
  SELECTABLE_LAND_USES,
  changeLandUse,
  OFFICIAL_PARCEL_CLASSIFICATION,
  defaultProjectTypeForLandUse,
  isProjectTypeForLandUse,
  landUseNotice,
  projectTypesForLandUse,
} from './land-use';
import { canActivateWorkspace } from './workspace-data';

describe('land use selection rules', () => {
  it('offers only the three requested land uses in order', () => {
    expect(SELECTABLE_LAND_USES).toEqual([
      'سكني',
      'تجاري',
      'سكني تجاري (استخدام مختلط)',
    ]);
  });

  it('offers the exact residential project types', () => {
    expect(projectTypesForLandUse('سكني')).toEqual(['فيلا سكنية', 'دوبلكس', 'عمارة سكنية']);
  });

  it('offers the exact commercial project types', () => {
    expect(projectTypesForLandUse('تجاري')).toEqual(['مبنى تجاري', 'محلات تجارية', 'مكاتب إدارية']);
  });

  it('offers the exact mixed-use project types', () => {
    expect(projectTypesForLandUse('سكني تجاري (استخدام مختلط)')).toEqual(['مبنى سكني تجاري', 'عمارة سكنية مع محلات تجارية']);
  });

  it('clears project type when land use changes', () => {
    expect(changeLandUse('تجاري')).toEqual({ landUse: 'تجاري', projectType: '' });
  });

  it('requires land use and project type before confirmation', () => {
    expect(projectTypesForLandUse('')).toEqual([]);
    expect(canActivateWorkspace('project', 'فيلا سكنية', '')).toBe(false);
    expect(canActivateWorkspace('project', '', 'سكني')).toBe(false);
    expect(canActivateWorkspace('project', 'مكاتب إدارية', 'تجاري')).toBe(true);
    expect(canActivateWorkspace('project', 'مكاتب إدارية', 'سكني')).toBe(false);
  });

  it('keeps old saved project combinations readable but excludes them from new confirmations', () => {
    expect(isProjectTypeForLandUse('تجاري', 'معرض تجاري')).toBe(true);
    expect(isProjectTypeForLandUse('سكني تجاري (استخدام مختلط)', 'مجمع متعدد الاستخدامات')).toBe(true);
    expect(canActivateWorkspace('project', 'معرض تجاري', 'تجاري')).toBe(false);
  });

  it('adapts project types to the selected land use and validates combinations', () => {
    expect(projectTypesForLandUse('سكني')).toContain('فيلا سكنية');
    expect(defaultProjectTypeForLandUse('سكني')).toBe('فيلا سكنية');
    expect(projectTypesForLandUse('تجاري')).toContain('مبنى تجاري');
    expect(defaultProjectTypeForLandUse('تجاري')).toBe('مبنى تجاري');
    expect(isProjectTypeForLandUse('تجاري', 'مبنى تجاري')).toBe(true);
    expect(isProjectTypeForLandUse('تجاري', 'فيلا سكنية')).toBe(false);
    expect(canActivateWorkspace('project', 'مبنى تجاري', 'تجاري')).toBe(true);
    expect(canActivateWorkspace('project', 'مبنى تجاري', 'سكني')).toBe(false);
  });

  it('keeps regulations anchored to the official parcel classification when land use differs', () => {
    expect(landUseNotice(DEFAULT_LAND_USE, DEFAULT_PROJECT_TYPE)).toBeNull();
    const commercial = landUseNotice('تجاري', 'مبنى تجاري');
    expect(commercial).toContain('تجاري');
    expect(commercial).toContain(OFFICIAL_PARCEL_CLASSIFICATION);
    expect(commercial).toContain('لا يُعدّ اختيار الاستخدام تغييراً للتصنيف الرسمي المعتمد');
  });
});