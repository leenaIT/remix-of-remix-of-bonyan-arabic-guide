export const LAND_USES = [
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
] as const;

export type LandUse = (typeof LAND_USES)[number];
// Retain legacy values for saved snapshots; only these uses are offered for new projects.
export const SELECTABLE_LAND_USES = ['سكني', 'تجاري', 'سكني تجاري (استخدام مختلط)'] as const;
export type LandUseSelection = LandUse | '';
export function changeLandUse(landUse: LandUse): { landUse: LandUse; projectType: string } {
  return { landUse, projectType: '' };
}
export const DEFAULT_LAND_USE: LandUse = 'سكني';
export const DEFAULT_PROJECT_TYPE = 'فيلا سكنية';
export const OFFICIAL_PARCEL_LAND_USE: LandUse = 'سكني';
export const OFFICIAL_PARCEL_CLASSIFICATION = 'سكني فقط (فلل سكنية)';

export const PROJECT_TYPES_BY_LAND_USE: Record<LandUse, readonly [string, ...string[]]> = {
  'سكني': ['فيلا سكنية', 'دوبلكس', 'عمارة سكنية'],
  'تجاري': ['مبنى تجاري', 'محلات تجارية', 'مكاتب إدارية'],
  'سكني تجاري (استخدام مختلط)': ['مبنى سكني تجاري', 'عمارة سكنية مع محلات تجارية'],
  'مكتبي / إداري': ['مبنى إداري / مكتبي', 'مقر شركة'],
  'صناعي': ['مستودع / مخزن', 'مصنع / ورشة صناعية'],
  'زراعي': ['منشأة زراعية', 'استراحة زراعية'],
  'خدمي': ['مبنى خدمي', 'مركز خدمات'],
  'ترفيهي': ['مركز ترفيهي', 'نادٍ رياضي / اجتماعي'],
  'مرافق عامة': ['مرفق تعليمي / صحي', 'مسجد / مرفق عام'],
  'استخدامات أخرى': ['مشروع خاص'],
};

export function projectTypesForLandUse(landUse: LandUseSelection): readonly string[] {
  return landUse ? PROJECT_TYPES_BY_LAND_USE[landUse] : [];
}

export function defaultProjectTypeForLandUse(landUse: LandUse): string {
  return PROJECT_TYPES_BY_LAND_USE[landUse][0];
}

export function isProjectTypeForLandUse(landUse: LandUse, projectType: string): boolean {
  const legacyTypes = landUse === 'تجاري' ? ['معرض تجاري', 'مجمع تجاري']
    : landUse === 'سكني تجاري (استخدام مختلط)' ? ['عمارة سكنية تجارية', 'مجمع متعدد الاستخدامات'] : [];
  return PROJECT_TYPES_BY_LAND_USE[landUse].includes(projectType) || legacyTypes.includes(projectType);
}

export function landUseNotice(landUse: LandUse, projectType: string): string | null {
  if (landUse === OFFICIAL_PARCEL_LAND_USE && projectType === DEFAULT_PROJECT_TYPE) return null;
  if (landUse === OFFICIAL_PARCEL_LAND_USE) {
    return `ملاحظة تنظيمية: اخترت استخدام الأرض **${landUse}** ونوع المشروع **${projectType}**، بينما يحدّد نظام البناء الأولي للقطعة 725 (س 111) الاستخدام بـ **${OFFICIAL_PARCEL_CLASSIFICATION}** [1]. لا يُغيّر اختيار نوع المشروع التصنيف الرسمي المعتمد، وتبقى الاشتراطات أدناه مرتبطة بالتصنيف الرسمي للقطعة ويلزم التحقق مع الأمانة أو المختص.`;
  }
  return `تنبيه تنظيمي: اخترت استخدام الأرض **${landUse}** (نوع المشروع: **${projectType}**)، غير أن التصنيف التنظيمي الرسمي المعتمد للقطعة 725 وفق نظام البناء الأولي (س 111) هو **${OFFICIAL_PARCEL_CLASSIFICATION}** [1]. لا يُعدّ اختيار الاستخدام تغييراً للتصنيف الرسمي المعتمد، وتبقى الاشتراطات المطبقة أدناه مرتبطة بتصنيف القطعة الفعلي؛ ولا تتوفر ضوابط موثقة للاستخدام المختار لهذه القطعة دون مراجعة الأمانة والمختص.`;
}