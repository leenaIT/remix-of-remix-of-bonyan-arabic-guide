import { describe, expect, it } from 'vitest';
import { confirmationIdentity, credentialSchema, newestProjects, projectPayloadSchema, type SavedProject } from './saved-projects';
import { verifiedLocation } from './map-locations';

const payload = { land: verifiedLocation, landDetails: [['المدينة', 'الرياض'], ['المساحة', '450 م²']], project: { name: 'مشروع لوجين', type: 'فيلا سكنية' } };
describe('saved project rules', () => {
  it('deduplicates repeated confirmations of the same project but distinguishes another name', () => {
    const stored = projectPayloadSchema.parse(payload);
    expect(confirmationIdentity(stored)).toBe(confirmationIdentity(projectPayloadSchema.parse({ ...payload, project: { ...payload.project, name: ' مشروع لوجين ' } })));
    expect(confirmationIdentity(stored)).not.toBe(confirmationIdentity({ ...stored, project: { ...stored.project, name: 'مشروع آخر' } }));
  });
  it('retains land identity, location, area, selected data and entered project details', () => {
    const stored = projectPayloadSchema.parse(payload);
    expect(stored.project.name).toBe('مشروع لوجين');
    expect(stored.land).toEqual(verifiedLocation);
    expect(stored.landDetails).toEqual(payload.landDetails);
  });
  it('persists selected land use with adapted project type and rejects mismatched pairs', () => {
    const commercial = projectPayloadSchema.parse({ ...payload, project: { name: 'برج تجاري', type: 'مبنى تجاري', landUse: 'تجاري' } });
    expect(commercial.project.landUse).toBe('تجاري');
    expect(commercial.project.type).toBe('مبنى تجاري');
    expect(confirmationIdentity(commercial)).not.toBe(confirmationIdentity(projectPayloadSchema.parse(payload)));
    expect(projectPayloadSchema.safeParse({ ...payload, project: { name: 'خطأ', type: 'فيلا سكنية', landUse: 'تجاري' } }).success).toBe(false);
  });
  it('orders previous projects newest first and preserves creation timestamps', () => {
    const snapshot = projectPayloadSchema.parse(payload);
    const rows: SavedProject[] = [{ id: 'old', name: 'old', status: 'قيد المراجعة', payload: snapshot, created_at: '2026-11-20T06:23:00Z' }, { id: 'new', name: 'new', status: 'قيد المراجعة', payload: snapshot, created_at: '2026-11-20T06:24:00Z' }];
    expect(newestProjects(rows).map(p => p.id)).toEqual(['new', 'old']);
    expect(newestProjects(rows)[0]?.created_at).toBe('2026-11-20T06:24:00Z');
  });
  it('rejects missing or weak guest ownership credentials', () => {
    expect(credentialSchema.safeParse('').success).toBe(false);
    expect(credentialSchema.safeParse('visitor').success).toBe(false);
    expect(credentialSchema.safeParse('a'.repeat(64)).success).toBe(true);
  });
});