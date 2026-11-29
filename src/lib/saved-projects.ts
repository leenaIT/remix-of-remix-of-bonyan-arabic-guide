import { z } from 'zod';
import { DEFAULT_LAND_USE, isProjectTypeForLandUse, LAND_USES } from './land-use';

export const landSchema = z.object({
  id: z.string(), district: z.string(), number: z.string(), planNumber: z.string(),
  area: z.number().nonnegative(), status: z.string(), center: z.tuple([z.number(), z.number()]),
  coordinates: z.array(z.array(z.number())), verified: z.boolean(),
  regulatoryScenario: z.enum(['narjis-725', 'sb-wh-overlap']).optional(),
  demoLabel: z.string().optional(),
  dimensions: z.object({ width: z.number().positive(), depth: z.number().positive() }).optional(),
  keywords: z.string().optional(),
});
export const landUseSchema = z.enum(LAND_USES);
export const projectPayloadSchema = z.object({
  land: landSchema,
  landDetails: z.array(z.tuple([z.string(), z.string()])),
  project: z.object({
    name: z.string().trim().min(1).max(120),
    type: z.string().trim().min(1).max(80),
    landUse: landUseSchema.optional(),
  }).refine(project => isProjectTypeForLandUse(project.landUse ?? DEFAULT_LAND_USE, project.type), {
    message: 'نوع المشروع لا يطابق استخدام الأرض المختار',
  }),
});
export type ProjectPayload = z.infer<typeof projectPayloadSchema>;
export type SavedProject = { id: string; name: string; status: string; created_at: string; payload: ProjectPayload };
export const credentialSchema = z.string().regex(/^[a-f0-9]{64}$/);
export function confirmationIdentity(payload: ProjectPayload) {
  const landUse = payload.project.landUse ?? DEFAULT_LAND_USE;
  return landUse === DEFAULT_LAND_USE
    ? JSON.stringify([payload.land.id, payload.project.name.trim(), payload.project.type])
    : JSON.stringify([payload.land.id, payload.project.name.trim(), payload.project.type, landUse]);
}
export function newestProjects(projects: SavedProject[]) {
  return [...projects].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}
export function projectDate(value: string) {
  return new Date(value).toLocaleString('ar-SA', { dateStyle: 'medium', timeStyle: 'short' });
}
// A browser-held capability authenticates guest projects without introducing account signup.
export function projectCredential() {
  const key = 'bunyan-project-credential';
  const existing = localStorage.getItem(key);
  if (existing && credentialSchema.safeParse(existing).success) return existing;
  const credential = Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
  localStorage.setItem(key, credential);
  return credential;
}