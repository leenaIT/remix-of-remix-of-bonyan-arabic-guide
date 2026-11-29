import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LAND_USE,
  DEFAULT_PROJECT_TYPE,
  LAND_USES,
  OFFICIAL_PARCEL_CLASSIFICATION,
  defaultProjectTypeForLandUse,
  isProjectTypeForLandUse,
  landUseNotice,
  projectTypesForLandUse,
} from './land-use';
import { canActivateWorkspace } from './workspace-data';

describe('land use selection rules', () => {
  it('lists all 10 requested land uses in order', () => {
    expect(LAND_USES).toEqual([
      'سكني',
      'تجاري',
      'سكني تجاري (استخدام مختلط)',
      'مكتبي / إداري',
      'صناعي',
      'زراعي',
      'خدمي',
      'ترفيهي',
      'مرافق عامة',
      'استخدامات أخرى',
    ]);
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