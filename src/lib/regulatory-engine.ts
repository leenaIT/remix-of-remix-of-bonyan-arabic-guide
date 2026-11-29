import frameworkData from '@/data/regulatory-framework.json';
import { computeEnvelope, parcelFrame, projectParcel, type Envelope, type Setbacks } from './geometry';
import { computeSpatialIntersections, type SpatialAnalysisSummary, type SpatialIntersection } from './gis-spatial';
import type { MapLocation } from './map-locations';
import { parcel as narjisParcel, regulations as narjisRegulations, type SourceReference } from './workspace-data';
import { DEFAULT_LAND_USE, DEFAULT_PROJECT_TYPE, OFFICIAL_PARCEL_CLASSIFICATION, type LandUse } from './land-use';

export type RegulatoryRelationStatus =
  | 'اشتراطات متكاملة'
  | 'اشتراطات متوافقة'
  | 'أولوية تنظيمية موثقة'
  | 'تعارض محتمل'
  | 'حل تصميمي مشروط'
  | 'غير منطبق';

export type DecisionBasis =
  | 'النطاق الجغرافي'
  | 'نطاق تطبيق الاشتراط'
  | 'استثناء تنظيمي موثق'
  | 'أولوية تنظيمية صريحة'
  | 'إلزامية الاشتراط'
  | 'تحقيق الاشتراطات المشتركة';

export type VerificationCategory = 'موثق من مصدر رسمي' | 'بيانات تجريبية لأغراض العرض' | 'توصية مبدئية مشروطة';

export type RegulatoryDocumentEntry = {
  id: string;
  sourceDocumentId: string | null;
  mixedSourceDocumentId?: string;
  name: string;
  authority: string;
  classification: string;
  gisLayerId: string | null;
  applicableLandUses: string[];
  applicableProjectTypes: string[];
  status: 'إلزامي' | 'استرشادي' | 'استثناء موثق';
  officialSourceUrl: string;
  version: string;
  effectiveDate: string;
  verificationStatus: VerificationCategory;
  precedenceProvision?: {
    page: number;
    clause: string;
    excerpt: string;
    overridesPriorConflicting?: boolean;
    preservesSbcAndSafety?: boolean;
    explicitSpecialCodeExclusion?: string[];
    independentlyMandatory?: boolean;
  };
};

export type ApplicableReference = {
  id: string;
  documentId: string | null;
  gisLayerId: string | null;
  name: string;
  authority: string;
  classification: string;
  applicabilityStatus: 'منطبق إلزاميًا' | 'منطبق استرشاديًا' | 'مستثنى بنص تنظيمي موثق';
  mandatory: boolean;
  overlapPercent: number | null;
  officialSourceUrl: string;
  version: string;
  effectiveDate: string;
  page: number;
  clause: string;
  excerpt: string;
  verificationStatus: VerificationCategory;
};

export type ConditionalAlternative = {
  id: string;
  label: string;
  summary: string;
  coverageRatio: number;
  maxHeight: number;
  floors: number;
  setbacks: Setbacks;
  assumption: string;
};

export type AnalyzedRequirement = {
  id: string;
  name: string;
  referenceIds: string[];
  sportsBoulevardReq: string;
  wadiHanifaReq: string;
  otherReq: string;
  relationship: RegulatoryRelationStatus;
  finalRequirement: string;
  explanation: string;
  decisionBases: DecisionBasis[];
  primarySource: SourceReference | null;
  secondarySource?: SourceReference | null;
  officialUrl: string;
  clauseLabel: string;
  verificationStatus: VerificationCategory;
  isConflict: boolean;
  unresolvedAssumption?: string;
};

export type WorkflowStageRecord = {
  step: 1 | 2 | 3 | 4;
  title: string;
  detail: string;
  completed: boolean;
};

export type ProposedUrbanSolution = {
  available: boolean;
  scenarioTitle: string;
  activeAlternativeId: string;
  alternatives: ConditionalAlternative[];
  recommendedHeightM: number | null;
  permittedFloors: number;
  floorsLabel: string;
  floorHeightM: number;
  setbacks: Setbacks | null;
  setbacksLabel: string;
  maxCoverageRatio: number;
  maxCoverageLabel: string;
  far: number | null;
  buildableFootprintArea: number | null;
  maxGfaArea: number | null;
  courtyardMinArea: number | null;
  parkingSpaces: number | null;
  architecturalRequirements: string[];
  sustainabilityRequirements: string[];
  envelope: Envelope | null;
  altHeightM: number | null;
  classificationBuckets: {
    verifiedCompatible: string[];
    evidenceBasedPrecedence: string[];
    preliminaryRecommendations: string[];
    conditionalAlternatives: string[];
  };
  unresolvedAssumptions: string[];
  satisfactionExplanation: string;
};

export type RegulatoryEngineResult = {
  parcel: {
    id: string;
    number: string;
    district: string;
    area: number;
    landUse: LandUse;
    projectType: string;
    verifiedGeometry: boolean;
    demoNotice: string | null;
  };
  spatial: SpatialAnalysisSummary;
  applicableReferences: ApplicableReference[];
  stages: WorkflowStageRecord[];
  requirements: AnalyzedRequirement[];
  solution: ProposedUrbanSolution;
  summaryCounts: {
    referencesCount: number;
    complementaryCount: number;
    compatibleCount: number;
    precedenceCount: number;
    conflictCount: number;
    conditionalCount: number;
    excludedCount: number;
  };
};

export type NumericBound = { source: string; min?: number; max?: number; unit: string };

/** Deterministic range-intersection solver: never arbitrarily picks one code over another. */
export function solveNumericalRange(bounds: readonly NumericBound[]) {
  const mins = bounds.filter((b): b is NumericBound & { min: number } => typeof b.min === 'number');
  const maxs = bounds.filter((b): b is NumericBound & { max: number } => typeof b.max === 'number');
  const effectiveMin = mins.length ? Math.max(...mins.map(b => b.min)) : null;
  const effectiveMax = maxs.length ? Math.min(...maxs.map(b => b.max)) : null;
  const compatible = effectiveMin === null || effectiveMax === null || effectiveMin <= effectiveMax + 1e-9;
  return {
    effectiveMin,
    effectiveMax,
    compatible,
    governingMinSource: mins.find(b => b.min === effectiveMin)?.source ?? null,
    governingMaxSource: maxs.find(b => b.max === effectiveMax)?.source ?? null,
  };
}

const allDocs = frameworkData.documents as unknown as RegulatoryDocumentEntry[];

function buildApplicableReferences(
  spatial: SpatialAnalysisSummary,
  landUse: LandUse,
  projectType: string,
  location: MapLocation,
): ApplicableReference[] {
  const hitMap = new Map<string, SpatialIntersection>();
  for (const hit of spatial.intersections) hitMap.set(hit.layer.id, hit);
  const activeLayerIds = new Set(spatial.intersections.map(i => i.layer.id));
  const isMixedOrCommercial = landUse !== 'سكني';

  const refs: ApplicableReference[] = [];

  if (location.regulatoryScenario === 'narjis-725') {
    refs.push({
      id: 'reg-narjis-parcel-725',
      documentId: 'parcel',
      gisLayerId: 'riyadh-municipal-zone',
      name: 'نظام البناء للقطعة 725 (س 111) — أولي',
      authority: 'أمانة منطقة الرياض',
      classification: 'نظام بناء خاص بالقطعة',
      applicabilityStatus: 'منطبق إلزاميًا',
      mandatory: true,
      overlapPercent: 100,
      officialSourceUrl: 'https://maps.alriyadh.gov.sa/geoportal/geomap',
      version: 'نظام أولي موثق',
      effectiveDate: '2024-01-01',
      page: 1,
      clause: 'الاستخدامات والارتفاعات ونسبة البناء',
      excerpt: 'سكني فقط (فلل سكنية)، أرضي + أول، معامل البناء 1.2، نسبة تغطية الدور الأرضي 70% كحد أقصى.',
      verificationStatus: 'موثق من مصدر رسمي',
    });
  }

  for (const doc of allDocs) {
    const layerHit = doc.gisLayerId ? hitMap.get(doc.gisLayerId) : null;
    if (doc.gisLayerId && !layerHit) continue;

    const excludedBySpecial = doc.precedenceProvision?.explicitSpecialCodeExclusion?.some(id => activeLayerIds.has(id)) ?? false;
    const landUseMatch = doc.applicableLandUses.includes(landUse) || doc.applicableProjectTypes.includes(projectType);
    if (!landUseMatch && !excludedBySpecial && doc.gisLayerId) continue;

    const resolvedDocId = isMixedOrCommercial && doc.mixedSourceDocumentId ? doc.mixedSourceDocumentId : doc.sourceDocumentId;
    const applicabilityStatus: ApplicableReference['applicabilityStatus'] = excludedBySpecial
      ? 'مستثنى بنص تنظيمي موثق'
      : doc.status === 'إلزامي'
        ? 'منطبق إلزاميًا'
        : 'منطبق استرشاديًا';

    refs.push({
      id: doc.id,
      documentId: resolvedDocId,
      gisLayerId: doc.gisLayerId,
      name: isMixedOrCommercial && doc.id === 'reg-sports-boulevard'
        ? 'الكود العمراني للمسار الرياضي — الدليل التطبيقي T5.1 (متعدد الاستخدامات)'
        : doc.name,
      authority: doc.authority,
      classification: doc.classification,
      applicabilityStatus,
      mandatory: doc.status === 'إلزامي' && !excludedBySpecial,
      overlapPercent: layerHit ? layerHit.overlapPercent : null,
      officialSourceUrl: doc.officialSourceUrl,
      version: doc.version,
      effectiveDate: doc.effectiveDate,
      page: doc.precedenceProvision?.page ?? 1,
      clause: doc.precedenceProvision?.clause ?? 'نطاق التطبيق',
      excerpt: doc.precedenceProvision?.excerpt ?? doc.name,
      verificationStatus: doc.verificationStatus,
    });
  }
  return refs;
}

function buildSbWhAnalysis(
  location: MapLocation,
  landUse: LandUse,
  projectType: string,
  spatial: SpatialAnalysisSummary,
  refs: ApplicableReference[],
  selectedAlternativeId?: string,
): { requirements: AnalyzedRequirement[]; solution: ProposedUrbanSolution } {
  const isMixedOrCommercial = landUse !== 'سكني';
  const sbDocId = isMixedOrCommercial ? 'sb-t51' : 'sb-t31';
  const dims = location.dimensions ?? (() => {
    const frame = parcelFrame(projectParcel(location.coordinates, location.center));
    return { width: Math.round(frame.width), depth: Math.round(frame.depth) };
  })();

  // Deterministic numerical constraint calculations using verified PDF clauses
  const coverageSolve = solveNumericalRange([
    { source: 'كود المسار الرياضي T3.1 (ص 7)', max: isMixedOrCommercial ? 75 : 70, unit: '%' },
    { source: 'كود وادي حنيفة T4.1 (ص 67)', max: 75, unit: '%' },
    { source: 'اشتراطات المباني السكنية (ص 18)', max: 75, unit: '%' },
  ]);
  const heightSolve = solveNumericalRange([
    { source: 'كود المسار الرياضي T3.1 (ص 6)', min: 8, max: isMixedOrCommercial ? 17.4 : 12, unit: 'م' },
    { source: 'كود وادي حنيفة T4.1 (ص 71)', min: 8, max: 12, unit: 'م' },
  ]);
  const floorSolve = solveNumericalRange([
    { source: 'كود المسار الرياضي (ص 6)', min: 2, max: isMixedOrCommercial ? 4 : 2.5, unit: 'أدوار' },
    { source: 'كود وادي حنيفة T4.1 (ص 67)', min: 2, max: 3, unit: 'أدوار' },
  ]);
  const sideSetbackSolve = solveNumericalRange([
    { source: 'كود المسار الرياضي T3.1 (ص 7)', min: isMixedOrCommercial ? 3 : 2, unit: 'م' },
    { source: 'كود وادي حنيفة T4.1 (ص 67)', min: 2, unit: 'م' },
  ]);
  const rearSetbackSolve = solveNumericalRange([
    { source: 'كود المسار الرياضي (ص 7)', min: isMixedOrCommercial ? 4 : 2, unit: 'م' },
    { source: 'كود وادي حنيفة T4.1 (ص 67)', min: 2, unit: 'م' },
  ]);
  const openingSolve = solveNumericalRange([
    { source: 'كود المسار الرياضي T3.1 (ص 14)', min: 30, max: 40, unit: '%' },
    { source: 'كود وادي حنيفة T4.1 (ص 77)', min: 20, unit: '%' },
  ]);
  const parkingSolve = solveNumericalRange([
    { source: 'كود المسار الرياضي T3.1 (ص 8 — أرض > 400 م²)', min: location.area > 400 ? 2 : 1, unit: 'موقف' },
    { source: 'كود وادي حنيفة T4.1 (ص 77 — أرض ≤ 550 م²)', min: location.area > 550 ? 2 : 1, unit: 'موقف' },
  ]);

  const sharedCoveragePct = coverageSolve.effectiveMax ?? 70;
  const sharedMaxHeight = heightSolve.effectiveMax ?? 12;
  const sharedFloors = floorSolve.effectiveMax ?? 2.5;
  const sharedSide = sideSetbackSolve.effectiveMin ?? 2;
  const sharedRear = rearSetbackSolve.effectiveMin ?? 2;
  const sharedFront = isMixedOrCommercial ? 4 : 2;
  const sharedParking = parkingSolve.effectiveMin ?? 2;
  const courtyardMinArea = Math.max(25, Math.round(location.area * 0.06 * 10) / 10);

  const alternatives: ConditionalAlternative[] = [
    {
      id: 'courtyard-villa',
      label: 'البديل أ — فيلا بفناء داخلي (يستفيد من استثناء 75% في المسار الرياضي)',
      summary: 'تصميم فيلا بفناء داخلي (≥ 6% = 28.8 م²، ضلع ≥ 5 م) مع واجهة أمامية متقدمة عند 0 م (لـ 60–65% من الواجهة)، مما يحقق كلا الكودين ويرفع الحد الأقصى للتغطية لـ 75% وفق ملاحظة (1) ص 7 في المسار الرياضي.',
      coverageRatio: 0.75,
      maxHeight: sharedMaxHeight,
      floors: Math.ceil(sharedFloors),
      setbacks: { front: isMixedOrCommercial ? sharedFront : 0, rear: sharedRear, side: sharedSide },
      assumption: 'تطبيق الملاحظة (1) لـ Courtyard House مع تأكيد استوديو التصميم المشترك للتغطية 75% وارتفاع السور الجانبي 3 م.',
    },
    {
      id: 'conservative-shared',
      label: 'البديل ب — التقاطع المشترك المحافظ (تغطية 70% + سور أمامي ≤ 1–2 م)',
      summary: 'التزام كامل بالتقاطع العددي المباشر بين الكودين (تغطية ≤ 70%، ارتفاع ≤ 12 م، دورين + 50% دور ثانٍ، ارتداد أمامي منتظم 2 م وجانبي/خلفي 2 م) دون الحاجة لأي استثناء.',
      coverageRatio: sharedCoveragePct / 100,
      maxHeight: sharedMaxHeight,
      floors: Math.ceil(sharedFloors),
      setbacks: { front: sharedFront, rear: sharedRear, side: sharedSide },
      assumption: 'يبقى بند سور الجار (3 م إلزامي في وادي حنيفة مقابل 2 م حد سور الحديقة في المسار الرياضي) مشروطًا بتأكيد نطاق تطبيق السور الخلفي والجانبي.',
    },
  ];

  const chosenAlt = alternatives.find(a => a.id === selectedAlternativeId) ?? alternatives[0]!;
  const floorHeight = 4;
  const env = computeEnvelope(dims, chosenAlt.setbacks, chosenAlt.maxHeight, floorHeight, chosenAlt.coverageRatio, isMixedOrCommercial ? 2.4 : 1.75);

  const requirements: AnalyzedRequirement[] = [
    {
      id: 'req-height-floors',
      name: 'الارتفاع وعدد الأدوار',
      referenceIds: ['reg-sports-boulevard', 'reg-wadi-hanifa'],
      sportsBoulevardReq: isMixedOrCommercial
        ? '2 إلى 4 أدوار (أرضي 5.4 م + أدوار علوية 4 م = 17.4 م) — دليل T5.1 ص 6'
        : '2 إلى 2.5 دور (أرضي 4 م + أول 4 م + 50% دور ثانٍ 4 م = 12 م كحد أقصى) — دليل T3.1 ص 6–7',
      wadiHanifaReq: 'دورين كحد أدنى إلى 3 أدوار + 10% ملحق خدمات غير سكني (ارتفاع كل دور ≤ 4 م = 12 م + دروة 1.8 م) — دليل T4.1 ص 67 و71',
      otherReq: 'متوافق مع ارتفاعات السلامة الإنشائية بكود البناء السعودي SBC 1101',
      relationship: 'اشتراطات متوافقة',
      finalRequirement: `ارتفاع أقصى ${sharedMaxHeight} م (${sharedFloors === 2.5 ? 'دورين + 50% دور ثانٍ' : `حتى ${sharedFloors} أدوار`}، ارتفاع الدور ≤ 4 م)`,
      explanation: `تتقاطع حدود الارتفاع المسموح بها رياضيًا عند [${heightSolve.effectiveMin} م – ${heightSolve.effectiveMax} م] وعدد الأدوار عند [${floorSolve.effectiveMin} – ${floorSolve.effectiveMax} أدوار]، مما يحقق كلا الكودين معًا دون ترجيح كود على آخر.`,
      decisionBases: ['النطاق الجغرافي', 'نطاق تطبيق الاشتراط', 'تحقيق الاشتراطات المشتركة'],
      primarySource: { documentId: sbDocId, page: 6, clause: 'Form Standards — Building Heights', excerpt: 'Max Height 2.5 Stories (GF 4m + 1F 4m + 2F 4m, 50% footprint).' },
      secondarySource: { documentId: 'wh-t41', page: 71, clause: 'الارتفاعات (الفلل المنفصلة)', excerpt: 'ارتفاع الدور الأرضي 4 م كحد أقصى، الأدوار العلوية 4 م كحد أقصى، دروة السطح 1.8 م.' },
      officialUrl: 'https://sportsboulevard.sa/uploads/2022/05/SB-T3.1-1.pdf',
      clauseLabel: 'SB T3.1 ص 6 ↔ WH T4.1 ص 67، 71',
      verificationStatus: 'موثق من مصدر رسمي',
      isConflict: false,
    },
    {
      id: 'req-coverage',
      name: 'نسبة تغطية الأرض (نسبة البناء)',
      referenceIds: ['reg-sports-boulevard', 'reg-wadi-hanifa', 'reg-municipal-residential'],
      sportsBoulevardReq: isMixedOrCommercial
        ? '50% إلى 75% تغطية — دليل T5.1 ص 7'
        : '70% كحد أقصى للفيلا، وترتفع إلى 75% لمنزل الفناء (Courtyard House — ملاحظة 1) — دليل T3.1 ص 7',
      wadiHanifaReq: '75% كحد أقصى لنسبة تغطية الأرض مع فناء داخلي إلزامي ≥ 6% — دليل T4.1 ص 67',
      otherReq: '75% كحد أقصى للدور الأرضي شامل الملاحق — اشتراطات المباني السكنية ص 18',
      relationship: 'اشتراطات متوافقة',
      finalRequirement: chosenAlt.id === 'courtyard-villa'
        ? '75% كحد أقصى (360 م²) عند اعتماد نمط منزل الفناء الداخلي (Courtyard House) أو 70% (336 م²) للفيلا التقليدية'
        : `≤ ${sharedCoveragePct}% (${Math.round(location.area * (sharedCoveragePct / 100))} م²) ضمن التقاطع المشترك المباشر`,
      explanation: 'التقاطع الرياضي للحد الأقصى للفيلا التقليدية هو 70%؛ كما يتيح نمط «منزل الفناء الداخلي» الاستفادة من الملاحظة (1) ص 7 في كود المسار الرياضي (75%) بالتكامل مع الفناء الإلزامي (≥ 6%) في وادي حنيفة.',
      decisionBases: ['تحقيق الاشتراطات المشتركة', 'نطاق تطبيق الاشتراط'],
      primarySource: { documentId: sbDocId, page: 7, clause: 'Lot Coverage & Note 1', excerpt: '70% Max. Note 1: For Courtyard House, maximum lot coverage is increased to 75%.' },
      secondarySource: { documentId: 'wh-t41', page: 67, clause: 'ضوابط نسبة تغطية الأرض', excerpt: 'نسبة تغطية الأرض 75% كحد أقصى.' },
      officialUrl: 'https://www.rcrc.gov.sa/static/app/uploads/2025/04/T4.1-2.pdf',
      clauseLabel: 'SB T3.1 ص 7 ↔ WH T4.1 ص 67 ↔ بلدي ص 18',
      verificationStatus: 'موثق من مصدر رسمي',
      isConflict: false,
    },
    {
      id: 'req-setbacks',
      name: 'الارتدادات والواجهة الأمامية المتقدمة',
      referenceIds: ['reg-sports-boulevard', 'reg-wadi-hanifa'],
      sportsBoulevardReq: isMixedOrCommercial
        ? 'أمامي 5.5–7.5 م (65% من الواجهة)، جانبي 3 م، خلفي 4 م — دليل T5.1 ص 7'
        : 'أمامي 0 م لـ 35–65% من الواجهة و2 م للباقي؛ جانبي 2 م؛ خلفي 2 م — دليل T3.1 ص 7',
      wadiHanifaReq: 'أمامي: ≥ 60% من الواجهة الرئيسية بارتداد 0–2 م (والباقي 40% دون شروط)؛ جانبي 2 م؛ خلفي 2 م — دليل T4.1 ص 67',
      otherReq: 'لا يُحتسب الارتداد ضمن الحد الأدنى للفناء الداخلي (وادي حنيفة ص 67)',
      relationship: 'اشتراطات متوافقة',
      finalRequirement: isMixedOrCommercial
        ? `أمامي ${sharedFront} م، جانبي ${sharedSide} م، خلفي ${sharedRear} م`
        : `واجهة أمامية متقدمة بنسبة 60%–65% عند ارتداد 0 م والباقي 2 م؛ جانبي ${sharedSide} م؛ خلفي ${sharedRear} م`,
      explanation: 'يتقاطع شرط الواجهة المتقدمة بين 35%–65% (المسار الرياضي) و≥ 60% ضمن 0–2 م (وادي حنيفة) في النطاق المشترك 60%–65%، وتتطابق الارتدادات الجانبية والخلفية عند 2 م كحد أدنى.',
      decisionBases: ['تحقيق الاشتراطات المشتركة', 'النطاق الجغرافي'],
      primarySource: { documentId: sbDocId, page: 7, clause: 'Building Setbacks', excerpt: 'Primary Street: 0m (35-65% Facade Length), 2m remaining; Side 2m; Rear 2m.' },
      secondarySource: { documentId: 'wh-t41', page: 67, clause: 'الارتدادات (الفلل المنفصلة)', excerpt: 'ما لا يقل عن 60% من الواجهة الرئيسية بارتداد 0 إلى 2 م؛ الخلفي والجانبي 2 م كحد أدنى.' },
      officialUrl: 'https://www.rcrc.gov.sa/static/app/uploads/2025/04/T4.1-2.pdf',
      clauseLabel: 'SB T3.1 ص 7 ↔ WH T4.1 ص 67',
      verificationStatus: 'موثق من مصدر رسمي',
      isConflict: false,
    },
    {
      id: 'req-courtyard-openspace',
      name: 'الفناء الداخلي والفراغات المفتوحة والتشجير',
      referenceIds: ['reg-wadi-hanifa', 'reg-sports-boulevard'],
      sportsBoulevardReq: 'فراغ مفتوح ≥ 40% (تشمل الأسطح)، تشجير/مساحات خضراء ≥ 40%، تظليل ≥ 40% بنباتات محلية — T3.1 ص 7 و20',
      wadiHanifaReq: `فناء داخلي إلزامي ≥ 6% من الأرض (${courtyardMinArea} م²) بضلع لا يقل عن 5 م + رصيف 2.2 م وشجرة لكل 10 م واجهة — T4.1 ص 67، 69، 88`,
      otherReq: 'دليل نباتات الرياض للهيئة الملكية',
      relationship: 'اشتراطات متكاملة',
      finalRequirement: `فناء داخلي ≥ ${courtyardMinArea} م² (ضلع ≥ 5 م) + فراغات مفتوحة ومظللة ≥ 40% + رصيف مستمر 2.2 م وشجرة لكل 10 م`,
      explanation: 'الاشتراطان متكاملان دون تعارض: فالفناء الداخلي المفتوح في وادي حنيفة يساهم في منظومة الفراغات المفتوحة والتشجير المحلي المطلوبة في المسار الرياضي، مع عدم احتساب الارتدادات ضمن نسبة الـ 6%.',
      decisionBases: ['إلزامية الاشتراط', 'تحقيق الاشتراطات المشتركة'],
      primarySource: { documentId: 'wh-t41', page: 67, clause: 'الفراغ الخارجي والفناء الداخلي', excerpt: 'لا تقل مساحة الفناء الداخلي عن 6% من مساحة الأرض ولا يقل طول الضلع عن 5 متر.' },
      secondarySource: { documentId: 'sb-t31', page: 20, clause: 'Open Space Standards', excerpt: 'Softscape Min. 40%, Hardscape Max. 60%, Shaded area Min. 40%, native drought-tolerant species.' },
      officialUrl: 'https://www.rcrc.gov.sa/static/app/uploads/2025/04/T4.1-2.pdf',
      clauseLabel: 'WH T4.1 ص 67، 88 + SB T3.1 ص 20',
      verificationStatus: 'موثق من مصدر رسمي',
      isConflict: false,
    },
    {
      id: 'req-facades-materials',
      name: 'الواجهات ونسبة الفتحات والمواد المعمارية',
      referenceIds: ['reg-sports-boulevard', 'reg-wadi-hanifa', 'reg-local-architecture'],
      sportsBoulevardReq: 'نسبة المصمت للمفتوح 60:40 إلى 70:30 (فتحات 30%–40%)، ارتداد الزجاج ≥ 0.3 م، حجر جيري/طيني/رملي محلي، منع الزجاج العاكس والكلادينج المعدني — T3.1 ص 14 و16',
      wadiHanifaReq: 'نسبة نوافذ ≥ 20% لكل دور على الشارع (≥ 10% على الواجهة المتقدمة)، مواد وألوان طبيعية منسجمة مع البيئة المحلية — T4.1 ص 77',
      otherReq: 'موجهات العمارة المحلية والسلمانية بالرياض (استرشادية/داعمة)',
      relationship: 'اشتراطات متوافقة',
      finalRequirement: `نسبة فتحات ونوافذ ${openingSolve.effectiveMin}%–${openingSolve.effectiveMax}% بارتداد زجاج ≥ 0.3 م، وحجر طبيعي بألوان ترابية دافئة دون زجاج عاكس أو كلادينج معدني`,
      explanation: `تحقق النسبة [30%–40%] شرط المسار الرياضي (30–40%) وتتجاوز الحد الأدنى لوادي حنيفة (≥ 20%) في آنٍ واحد، مع تطابق تام في حظر المواد العاكسة وتبني الهوية المحلية.`,
      decisionBases: ['تحقيق الاشتراطات المشتركة', 'نطاق تطبيق الاشتراط'],
      primarySource: { documentId: 'sb-t31', page: 14, clause: 'Facades — Solid to Open Ratio & Materials', excerpt: 'Solid to Open Ratio 60:40 to 70:30; Glazing Setback 0.3m min; Limestone/Sandstone/Mud Stone allowed; no reflective glass or metal cladding.' },
      secondarySource: { documentId: 'wh-t41', page: 77, clause: 'نسبة النوافذ وتصميم الواجهات', excerpt: 'يجب فتح نوافذ بنسبة 20% كحد أدنى من مساحة واجهة كل دور للواجهات المطلة على الشوارع.' },
      officialUrl: 'https://sportsboulevard.sa/uploads/2022/05/SB-T3.1-1.pdf',
      clauseLabel: 'SB T3.1 ص 14، 16 ↔ WH T4.1 ص 77',
      verificationStatus: 'موثق من مصدر رسمي',
      isConflict: false,
    },
    {
      id: 'req-parking',
      name: 'مواقف السيارات ومداخل الكراج',
      referenceIds: ['reg-sports-boulevard', 'reg-wadi-hanifa'],
      sportsBoulevardReq: 'أرض > 400 م²: موقفان للوحدة (1 للأقل)؛ عرض المدخل ≤ 3.5 م وبنسبة ≤ 30% من الواجهة ويبعد ≥ 15 م عن التقاطع — T3.1 ص 8',
      wadiHanifaReq: 'أرض ≤ 550 م²: موقف واحد على الأقل (موقفان لما زاد عن 550 م²)؛ عرض المدخل ≤ 3 م وبنسبة ≤ 30% من الواجهة — T4.1 ص 61 و77',
      otherReq: 'الكراج المغلق يُحتسب ضمن نسبة التغطية (وادي حنيفة ص 77)',
      relationship: 'اشتراطات متوافقة',
      finalRequirement: `توفير ${sharedParking} موقف سيارة داخل حد الملكية بعرض مدخل ≤ 3 م (≤ 30% من عرض الواجهة)`,
      explanation: `توفير موقفين يحقق الحد الأدنى للمسار الرياضي (≥ 2 لأرض 480 م²) ويتجاوز الحد الأدنى لوادي حنيفة (≥ 1)، وبعرض مدخل ≤ 3 م يحقق الحدين الأقصى (3 م و3.5 م).`,
      decisionBases: ['تحقيق الاشتراطات المشتركة', 'نطاق تطبيق الاشتراط'],
      primarySource: { documentId: 'sb-t31', page: 8, clause: 'Parking — Minimum Spaces Required', excerpt: 'Lots <= 400m²: 1 Space/Unit; Lots > 400m²: 2 Spaces/Unit; Driveway max 30% of facade.' },
      secondarySource: { documentId: 'wh-t41', page: 77, clause: 'مواقف السيارات', excerpt: 'موقف واحد للفلل ≤ 550 م² وموقفان لما زاد عن 550 م² داخل حد الملكية.' },
      officialUrl: 'https://sportsboulevard.sa/uploads/2022/05/SB-T3.1-1.pdf',
      clauseLabel: 'SB T3.1 ص 8 ↔ WH T4.1 ص 61، 77',
      verificationStatus: 'موثق من مصدر رسمي',
      isConflict: false,
    },
    {
      id: 'req-sustainability',
      name: 'الاستدامة والشهادات الخضراء وتبريد المناطق',
      referenceIds: ['reg-sb-sustainability', 'reg-sports-boulevard'],
      sportsBoulevardReq: isMixedOrCommercial
        ? 'إلزامي: شهادة مستدام ذهبي (D+C) أو LEED Gold v4/4.1 + الربط بتبريد المناطق عند توفره (سارٍ منذ 4 يناير 2025) — دليل الاستدامة ص 8–10'
        : 'إلزامي: شهادة مستدام أخضر (Mostadam Green D+C) أو ما يعادلها لمقاطع T3/T4 (سارٍ منذ 4 يناير 2025) + تهيئة 50% من السطح للطاقة الشمسية — ص 8–9',
      wadiHanifaReq: 'لا يفرض شهادة خضراء متعارضة؛ يعزز التكييف المناخي عبر الفناء الداخلي والتشجير المحلي',
      otherReq: 'متطلبات كفاءة الطاقة في كود البناء السعودي SBC 602 (إلزامية مستقلة)',
      relationship: 'اشتراطات متكاملة',
      finalRequirement: isMixedOrCommercial
        ? 'شهادة Mostadam Gold أو LEED Gold + تجهيز ربط تبريد المناطق + SBC 602'
        : 'شهادة Mostadam Green (D+C) أو ما يعادلها + استثمار 50% من السطح للطاقة الشمسية + SBC 602',
      explanation: 'دليل الاستدامة للمسار الرياضي سارٍ رسميًا منذ 4 يناير 2025 ويكمّل المتطلبات المناخية لوادي حنيفة وكود الطاقة السعودي دون أي تعارض.',
      decisionBases: ['إلزامية الاشتراط', 'النطاق الجغرافي'],
      primarySource: { documentId: 'sb-sustainability', page: 9, clause: 'Design Code Plots Requirements', excerpt: 'T3.1/T3.2/T4.1/T4.2: Mostadam Green (D+C) Equivalent; T5/T6: Mostadam Gold or LEED Gold + District Cooling if available.' },
      officialUrl: 'https://sportsboulevard.sa/uploads/2024/07/AsIssued_Sustainability-Manual_V11_240703.pdf',
      clauseLabel: 'دليل استدامة المسار الرياضي v1.0 ص 8–10',
      verificationStatus: 'موثق من مصدر رسمي',
      isConflict: false,
    },
    {
      id: 'req-walls-conflict',
      name: 'ارتفاع الأسوار الأمامية وأسوار حدود الجيران',
      referenceIds: ['reg-sports-boulevard', 'reg-wadi-hanifa'],
      sportsBoulevardReq: 'سور الحديقة (Garden Wall / Haram) بارتفاع أقصى 2.0 م (2.5 م للقصور فقط) — دليل T3.1 ص 9',
      wadiHanifaReq: 'الواجهة المتقدمة ≤ 1.0 م؛ الواجهة المتراجعة ≤ 2.2 م مصمت أو 2.6 م مزخرف؛ أسوار المجاورين والخلفي إلزامية بارتفاع 3.0 م — دليل T4.1 ص 73',
      otherReq: 'كلا الكودين ينص في البند (1) من الشروط والأحكام على أنه المرجع الأساسي مع إلغاء الضوابط السابقة، دون نص صريح يرتّب أولوية أحدهما على الآخر عند التداخل.',
      relationship: 'حل تصميمي مشروط',
      finalRequirement: 'واجهة متقدمة ≤ 1.0 م، واجهة متراجعة ≤ 2.0 م، وأسوار الجيران 3.0 م (خيار مشروط بتأكيد نطاق «سور الحديقة» في المسار الرياضي)',
      explanation: 'الواجهة الأمامية المتقدمة والمتراجعة متوافقتان عند ≤ 1.0 م و≤ 2.0 م. أما سور الجار (3.0 م إلزامي في وادي حنيفة مقابل 2.0 م في المسار الرياضي) فينقصه نص أولوية صريح بين الجهتين؛ لذا يقترح بنيان فصل المعالجة بين السور الأمامي (≤ 1–2 م) وسور الخصوصية الجانبي (3 م أو 2 م مصمت + 1 م حاجب بصري نافذ) كحل تصميمي مشروط دون افتراض تغليب تلقائي.',
      decisionBases: ['نطاق تطبيق الاشتراط', 'تحقيق الاشتراطات المشتركة'],
      primarySource: { documentId: 'wh-t41', page: 73, clause: 'ضوابط الأسوار حسب أنواعها', excerpt: 'الواجهة المتقدمة ≤ 1 م، المتراجعة 2.2 م مصمت / 2.6 م مزخرف، ويلزم بناء أسوار المجاورين والخلفي بارتفاع 3 متر.' },
      secondarySource: { documentId: 'sb-t31', page: 9, clause: 'Garden Wall (Haram)', excerpt: 'Garden Wall Height (h) = 2m Max. (2.5m for Mansion Types).' },
      officialUrl: 'https://www.rcrc.gov.sa/static/app/uploads/2025/04/T4.1-2.pdf',
      clauseLabel: 'WH T4.1 ص 73 ↔ SB T3.1 ص 9 (بند مشروط)',
      verificationStatus: 'توصية مبدئية مشروطة',
      isConflict: true,
      unresolvedAssumption: 'لم يُثبت نص رسمي يفصل الأولوية بين كود المسار الرياضي وكود وادي حنيفة في ارتفاع سور الجيران الجانبي/الخلفي (2.0 م مقابل 3.0 م).',
    },
    {
      id: 'req-subdivision-exclusion',
      name: 'دليل ضوابط وموجهات إعداد مخططات تقسيمات الأراضي (2026)',
      referenceIds: ['reg-rcrc-subdivision'],
      sportsBoulevardReq: 'خاضع لكود عمراني خاص (كود المسار الرياضي)',
      wadiHanifaReq: 'خاضع لكود عمراني خاص (الكود العمراني لوادي حنيفة)',
      otherReq: 'القسم 1.2 ص 8 من دليل تقسيمات الأراضي (نوفمبر 2026) يستثني صراحةً المناطق الخاضعة لكود وادي حنيفة وكود المسار الرياضي.',
      relationship: 'أولوية تنظيمية موثقة',
      finalRequirement: 'استبعاد الدليل العام لتقسيمات الأراضي بنص استثناء صريح وتطبيق الأكواد العمرانية الخاصة',
      explanation: 'ينص القسم (1.2) صفحة 8 من دليل تقسيمات الأراضي الصادر عن الهيئة الملكية لمدينة الرياض (نوفمبر 2026) صراحةً على استثناء المناطق الخاضعة للكود العمراني لوادي حنيفة وكود المسار الرياضي؛ لذا يُستبعد ضمن حدود الاستثناء الموثق.',
      decisionBases: ['استثناء تنظيمي موثق', 'أولوية تنظيمية صريحة', 'النطاق الجغرافي'],
      primarySource: { documentId: 'rcrc-subdivision', page: 8, clause: 'القسم 1.2 — نطاق التطبيق', excerpt: 'يستثنى من نطاق تطبيقه المناطق التي تخضع لأكواد عمرانية خاصة مثل: الكود العمراني لمنطقة وادي حنيفة، كود المسار الرياضي.' },
      officialUrl: 'https://www.rcrc.gov.sa/static/app/uploads/2026/11/Land_Subdivision_Manual-1.pdf',
      clauseLabel: 'دليل تقسيمات الأراضي RCRC — القسم 1.2، ص 8',
      verificationStatus: 'موثق من مصدر رسمي',
      isConflict: false,
    },
    {
      id: 'req-sbc-safety',
      name: 'متطلبات الأمن والسلامة وكود البناء السعودي (SBC)',
      referenceIds: ['reg-sbc-national', 'reg-sports-boulevard', 'reg-wadi-hanifa'],
      sportsBoulevardReq: 'البند (1) ص 3 يؤكد إلزامية الأمن والسلامة وكود البناء السعودي إلى جانب الكود',
      wadiHanifaReq: 'البند (1) ص 3 يؤكد إلزامية الأمن والسلامة وكود البناء السعودي إلى جانب الكود',
      otherReq: 'SBC 1101 (المباني السكنية)، SBC 201 (العام)، SBC 801 (الحماية من الحريق)، SBC 602 (ترشيد الطاقة)',
      relationship: 'اشتراطات متكاملة',
      finalRequirement: 'استمرار إلزامية كود البناء السعودي واشتراطات السلامة الإنشائية والحريق والطاقة بشكل مستقل',
      explanation: 'حفظت نصوص الشروط والأحكام في كلا الكودين (البند 1، صفحة 3) استمرار إلزامية كود البناء السعودي ومتطلبات الأمن والسلامة دون استثناء أو إلغاء.',
      decisionBases: ['إلزامية الاشتراط', 'أولوية تنظيمية صريحة'],
      primarySource: { documentId: 'sb-sustainability', page: 3, clause: 'Terms & Conditions — Clause 1', excerpt: 'The urban code is to be followed in addition to the required security and safety, the Saudi Building Code, and other municipal requirements.' },
      secondarySource: { documentId: 'wh-t41', page: 3, clause: 'الشروط والأحكام — البند 1', excerpt: 'تأكيد الالتزام بالاشتراطات الخاصة بالأمن والسلامة المطلوبة وكود البناء السعودي.' },
      officialUrl: 'https://sbc.gov.sa/',
      clauseLabel: 'البند 1 ص 3 (SB + WH) + SBC 1101/801/602',
      verificationStatus: 'موثق من مصدر رسمي',
      isConflict: false,
    },
  ];

  const solution: ProposedUrbanSolution = {
    available: true,
    scenarioTitle: `الغلاف العمراني الموحد — قطعة ${location.number} (${landUse} · ${projectType})`,
    activeAlternativeId: chosenAlt.id,
    alternatives,
    recommendedHeightM: chosenAlt.maxHeight,
    permittedFloors: chosenAlt.floors,
    floorsLabel: sharedFloors === 2.5 ? 'دورين + 50% دور ثانٍ (2.5 دور)' : `حتى ${sharedFloors} أدوار`,
    floorHeightM: floorHeight,
    setbacks: chosenAlt.setbacks,
    setbacksLabel: `أمامي ${chosenAlt.setbacks.front} م (60–65% متقدمة 0–2 م) · جانبي ${chosenAlt.setbacks.side} م · خلفي ${chosenAlt.setbacks.rear} م`,
    maxCoverageRatio: chosenAlt.coverageRatio,
    maxCoverageLabel: `${Math.round(chosenAlt.coverageRatio * 100)}% (${Math.round(location.area * chosenAlt.coverageRatio)} م²)`,
    far: isMixedOrCommercial ? 2.4 : 1.75,
    buildableFootprintArea: Math.round(env.allowedFootprint * 10) / 10,
    maxGfaArea: Math.round(env.maxGFA * 10) / 10,
    courtyardMinArea,
    parkingSpaces: sharedParking,
    architecturalRequirements: [
      'نسبة فتحات الواجهة الرئيسية 30%–40% مع ارتداد زجاج ≥ 0.3 م',
      'مواد محلية طبيعية (حجر جيري/رملي/طيني) وحظر الزجاج العاكس والكلادينج المعدني',
      `فناء داخلي إلزامي ≥ ${courtyardMinArea} م² (أقل ضلع 5 م) خارج الارتدادات`,
      'رصيف مشاة مستمر بعرض 2.2 م وحوض تشجير ≥ 20% وشجرة محلية لكل 10 م واجهة',
    ],
    sustainabilityRequirements: [
      isMixedOrCommercial ? 'شهادة Mostadam Gold أو LEED Gold + جاهزية تبريد المناطق' : 'شهادة Mostadam Green (D+C) الإلزامية (سارية منذ 4 يناير 2025)',
      'تخصيص 50% من السطح للطاقة الشمسية + فراغات مفتوحة مظللة ≥ 40%',
      'امتثال كامل لكود البناء السعودي SBC 1101 / 801 / 602',
    ],
    envelope: env,
    altHeightM: isMixedOrCommercial ? 17.4 : null,
    classificationBuckets: {
      verifiedCompatible: [
        `الارتفاع المشترك ≤ ${sharedMaxHeight} م (${sharedFloors} أدوار) وارتدادات جانبية/خلفية ${sharedSide} م`,
        `نسبة فتحات الواجهة 30%–40% و${sharedParking} موقف سيارة بمدخل ≤ 3 م`,
        `الفناء الداخلي ≥ ${courtyardMinArea} م² والرصيف المستمر 2.2 م وشهادة الاستدامة الإلزامية`,
      ],
      evidenceBasedPrecedence: [
        'استبعاد دليل تقسيمات الأراضي (2026) بموجب الاستثناء الصريح في القسم 1.2 ص 8',
        'استمرار إلزامية كود البناء السعودي والسلامة بموجب البند (1) ص 3 في كلا الكودين',
      ],
      preliminaryRecommendations: [
        'الحدود الجغرافية للقطعة 104 وتداخل الطبقتين في حي عرقة «بيانات تجريبية لأغراض العرض» لحين ربط طبقة GIS الرسمية من البوابة المكانية.',
      ],
      conditionalAlternatives: [
        'البديل أ (تغطية 75% لنمط منزل الفناء Courtyard House) مقابل البديل ب (تغطية 70% المشتركة المحافظة).',
        'تأكيد فصل ارتفاع السور الأمامي (≤ 1–2 م) عن سور الجيران الجانبي والخلفي (3.0 م) لدى استوديو التصميم المختص.',
      ],
    },
    unresolvedAssumptions: [
      'التداخل الجغرافي للقطعة 104 تمثيل تجريبي للعرض؛ التداخل المكاني الفعلي لا يثبت آليًا انطباق الكودين معًا قانونيًا قبل التحقق من المقطع العمراني المعتمد للقطعة.',
      'ارتفاع أسوار حدود الجيران (2.0 م مقابل 3.0 م) يفتقر لنص أولوية صريح بين المسار الرياضي ووادي حنيفة.',
    ],
    satisfactionExplanation: `يحقق الحل المقترح (مسطح بناء ${Math.round(env.allowedFootprint)} م²، إجمالي مسطحات ${Math.round(env.maxGFA)} م²، ارتفاع ${chosenAlt.maxHeight} م) جميع الاشتراطات المتوافقة والمتكاملة الموثقة في كودي المسار الرياضي ووادي حنيفة وكود البناء السعودي، مع توضيح الافتراضات المشروطة بشفافية.`,
  };

  return { requirements, solution };
}

function buildNarjisAnalysis(
  location: MapLocation,
  landUse: LandUse,
  projectType: string,
  selectedAlternativeId?: string,
): { requirements: AnalyzedRequirement[]; solution: ProposedUrbanSolution } {
  const area = location.area;
  const alternatives: ConditionalAlternative[] = [
    {
      id: 'narjis-70',
      label: 'البديل أ — تغطية 70% (وفق نظام القطعة الأولي س 111)',
      summary: `الالتزام بالحد الأقصى المذكور في نظام القطعة 70% (${(area * 0.7).toFixed(1)} م²) يحقق كلا المصدرين (70% ≤ 75%) دون تعارض مبدئي لحين اعتماد النظام النهائي.`,
      coverageRatio: 0.7,
      maxHeight: 0,
      floors: 2,
      setbacks: { front: 0, rear: 0, side: 0 },
      assumption: 'الارتدادات والارتفاع بالمتر غير متاحة في نظام القطعة الأولي وتعتمد على أبعاد الشوارع.',
    },
    {
      id: 'narjis-75',
      label: 'البديل ب — تغطية 75% (مشروط باعتماد نطاق لائحة المباني السكنية)',
      summary: `استخدام الحد الأقصى 75% (${(area * 0.75).toFixed(1)} م²) مشروط بتأكيد انطباق اشتراطات المباني السكنية (ص 18) على نظام القطعة المعتمد.`,
      coverageRatio: 0.75,
      maxHeight: 0,
      floors: 2,
      setbacks: { front: 0, rear: 0, side: 0 },
      assumption: 'يتطلب التحقق من نظام البناء المعتمد للقطعة 725 لأن الفارق (10.0 م²) لم يُحسم بنص أولوية صريح بين الوثيقتين.',
    },
  ];
  const chosenAlt = alternatives.find(a => a.id === selectedAlternativeId) ?? alternatives[0]!;
  const requirements: AnalyzedRequirement[] = [
    {
      id: 'n-use',
      name: 'الاستخدام الرسمي للقطعة',
      referenceIds: ['reg-narjis-parcel-725'],
      sportsBoulevardReq: 'غير منطبق جغرافيًا (خارج ممر المسار الرياضي)',
      wadiHanifaReq: 'غير منطبق جغرافيًا (خارج نطاق وادي حنيفة)',
      otherReq: `نظام القطعة س 111 (ص 1): ${OFFICIAL_PARCEL_CLASSIFICATION} — اختيار المستخدم: ${landUse} (${projectType})`,
      relationship: landUse === 'سكني' ? 'اشتراطات متكاملة' : 'تعارض محتمل',
      finalRequirement: OFFICIAL_PARCEL_CLASSIFICATION,
      explanation: landUse === 'سكني'
        ? 'يتوافق الاستخدام المختار مع التصنيف الرسمي الموثق للقطعة في نظام البناء الأولي.'
        : `الاستخدام المختار (${landUse}) يختلف عن التصنيف الرسمي (${OFFICIAL_PARCEL_CLASSIFICATION})؛ ولا يغيّر اختيار المشروع النظام المعتمد للقطعة.`,
      decisionBases: ['النطاق الجغرافي', 'نطاق تطبيق الاشتراط'],
      primarySource: { documentId: 'parcel', page: 1, clause: 'الاستخدامات', excerpt: 'سكني فقط (فلل سكنية).' },
      officialUrl: 'https://maps.alriyadh.gov.sa/geoportal/geomap',
      clauseLabel: 'نظام القطعة 725 — صفحة 1',
      verificationStatus: 'موثق من مصدر رسمي',
      isConflict: landUse !== 'سكني',
    },
    {
      id: 'n-coverage',
      name: 'نسبة تغطية الدور الأرضي',
      referenceIds: ['reg-narjis-parcel-725', 'reg-municipal-residential'],
      sportsBoulevardReq: 'غير منطبق جغرافيًا',
      wadiHanifaReq: 'غير منطبق جغرافيًا',
      otherReq: 'نظام القطعة 725 (ص 1): 70% كحد أقصى ↔ اشتراطات المباني السكنية 2024 (ص 18): 75% كحد أقصى',
      relationship: 'حل تصميمي مشروط',
      finalRequirement: `70% (${(area * 0.7).toFixed(1)} م²) كخيار مبدئي آمن يحقق المصدرين معًا، أو 75% (${(area * 0.75).toFixed(1)} م²) مشروطًا بتأكيد نظام البناء المعتمد`,
      explanation: 'اختلاف 70% مقابل 75% (فارق 10 م²) لم يُحسم بنص أولوية صريح لأن نظام القطعة أولي؛ لذا يعرض بنيان التغطية المشتركة 70% كبديل آمن مع الإبقاء على التفاوت موضحًا دون ترجيح قانوني.',
      decisionBases: ['تحقيق الاشتراطات المشتركة', 'نطاق تطبيق الاشتراط'],
      primarySource: { documentId: 'parcel', page: 1, clause: 'نسبة البناء', excerpt: 'الحد الأقصى لنسبة تغطية الدور الأرضي 70% كحد أقصى من مساحة الأرض.' },
      secondarySource: { documentId: 'residential', page: 18, clause: '4-1، البند 1', excerpt: 'نسبة البناء إجمالية للدور الأرضي شامل الملاحق الأرضية لا تزيد عن 75%.' },
      officialUrl: 'https://balady.gov.sa/',
      clauseLabel: 'نظام القطعة ص 1 ↔ لائحة المباني السكنية ص 18',
      verificationStatus: 'موثق من مصدر رسمي',
      isConflict: true,
      unresolvedAssumption: 'نظام القطعة 725 أولي؛ يتطلب إصدار نظام بناء معتمد لحسم نطاق 70% مقابل 75%.',
    },
    {
      id: 'n-floors-far',
      name: 'الأدوار ومعامل البناء والملاحق العلوية',
      referenceIds: ['reg-narjis-parcel-725'],
      sportsBoulevardReq: 'غير منطبق جغرافيًا',
      wadiHanifaReq: 'غير منطبق جغرافيًا',
      otherReq: 'أرضي + أول، معامل البناء FAR 1.2، ملاحق علوية 50% من الدور الأول (نظام القطعة ص 1)',
      relationship: 'اشتراطات متكاملة',
      finalRequirement: 'دوران (أرضي + أول) + ملاحق علوية 50% من الدور الأول، معامل بناء 1.2',
      explanation: 'وردت هذه الضوابط صراحةً في نظام القطعة 725 دون تعارض مع أي طبقة مكانية متقاطعة.',
      decisionBases: ['إلزامية الاشتراط', 'النطاق الجغرافي'],
      primarySource: { documentId: 'parcel', page: 1, clause: 'الارتفاعات ومعامل البناء', excerpt: 'أرضي + أول، معامل البناء 1.2، 50% ملاحق علوية.' },
      officialUrl: 'https://maps.alriyadh.gov.sa/geoportal/geomap',
      clauseLabel: 'نظام القطعة 725 — صفحة 1',
      verificationStatus: 'موثق من مصدر رسمي',
      isConflict: false,
    },
    {
      id: 'n-architecture-sbc',
      name: 'العمارة المحلية والارتدادات وكود البناء السعودي',
      referenceIds: ['reg-local-architecture', 'reg-sbc-national', 'reg-narjis-parcel-725'],
      sportsBoulevardReq: 'غير منطبق جغرافيًا',
      wadiHanifaReq: 'غير منطبق جغرافيًا',
      otherReq: 'الالتزام بالعمارة المحلية (ص 1) + الارتدادات حسب لوائح الوزارة (أبعاد الشوارع غير متاحة) + إلزامية كود البناء السعودي SBC 1101',
      relationship: 'اشتراطات متكاملة',
      finalRequirement: 'تطبيق العمارة المحلية + كود البناء السعودي SBC 1101 (تُستكمل الارتدادات الرقمية بعد توريد أبعاد الشوارع)',
      explanation: 'تتقاطع القطعة مع نطاق الموجهات التصميمية للعمارة المحلية وتخضع لكود البناء السعودي بشكل إلزامي مستقل، بينما تبقى الارتدادات الرقمية والارتفاع بالمتر غير متاحين لعدم توفر أبعاد الشوارع.',
      decisionBases: ['النطاق الجغرافي', 'إلزامية الاشتراط'],
      primarySource: { documentId: 'parcel', page: 1, clause: 'الارتدادات والملاحظات', excerpt: 'الالتزام بتطبيق العمارة المحلية؛ الارتدادات حسب لوائح الوزارة.' },
      officialUrl: 'https://sbc.gov.sa/',
      clauseLabel: 'نظام القطعة ص 1 + SBC 1101',
      verificationStatus: 'موثق من مصدر رسمي',
      isConflict: false,
    },
  ];

  const solution: ProposedUrbanSolution = {
    available: true,
    scenarioTitle: `ملخص الضوابط الموثقة — قطعة ${narjisParcel.number} (حي ${narjisParcel.district})`,
    activeAlternativeId: chosenAlt.id,
    alternatives,
    recommendedHeightM: null,
    permittedFloors: 2,
    floorsLabel: 'أرضي + أول (دوران) + ملحق علوي 50%',
    floorHeightM: 3.2,
    setbacks: null,
    setbacksLabel: 'حسب لوائح الوزارة (أبعاد الشوارع غير متاحة)',
    maxCoverageRatio: chosenAlt.coverageRatio,
    maxCoverageLabel: `${Math.round(chosenAlt.coverageRatio * 100)}% (${(area * chosenAlt.coverageRatio).toFixed(1)} م² — حساب مساحي توضيحي)`,
    far: 1.2,
    buildableFootprintArea: Math.round(area * chosenAlt.coverageRatio * 10) / 10,
    maxGfaArea: Math.round(area * 1.2 * 10) / 10,
    courtyardMinArea: null,
    parkingSpaces: null,
    architecturalRequirements: ['الالتزام بتطبيق العمارة المحلية وفق ملاحظات نظام القطعة [1]'],
    sustainabilityRequirements: ['الالتزام بمتطلبات كود البناء السعودي SBC 1101 وSBC 602 لكفاءة الطاقة'],
    envelope: null, // Parcel 725 has no verified setbacks/height — keeps ParcelIllustration strictly illustrative!
    altHeightM: null,
    classificationBuckets: {
      verifiedCompatible: ['أرضي + أول، معامل بناء 1.2، ملاحق علوية 50% من الدور الأول، العمارة المحلية [1]'],
      evidenceBasedPrecedence: ['استمرار إلزامية كود البناء السعودي SBC 1101 على المباني السكنية'],
      preliminaryRecommendations: [`مسطح تغطية مشترك 70% (${(area * 0.7).toFixed(1)} م²) يحقق كلا المصدرين مبدئيًا`],
      conditionalAlternatives: ['اعتماد تغطية 75% مشروط بصدور نظام البناء المعتمد وتأكيد نطاق لائحة المباني السكنية [2]'],
    },
    unresolvedAssumptions: [
      'أبعاد الشوارع والارتفاع بالمتر غير متاحة في نظام القطعة الأولي؛ لا يُرسم غلاف ارتدادات قانوني.',
      'فرق تغطية 70% مقابل 75% يتطلب تأكيد نظام البناء المعتمد.',
    ],
    satisfactionExplanation: narjisRegulations.verification,
  };

  return { requirements, solution };
}

/** Main deterministic entry point combining GIS spatial intersection + 12-step regulatory reasoning + constraint solver. */
export function analyzeParcelRegulations(input: {
  location: MapLocation;
  landUse?: LandUse;
  projectType?: string;
  selectedAlternativeId?: string;
}): RegulatoryEngineResult {
  const landUse = input.landUse ?? DEFAULT_LAND_USE;
  const projectType = input.projectType ?? DEFAULT_PROJECT_TYPE;
  const spatial = computeSpatialIntersections(input.location.coordinates);
  const applicableReferences = buildApplicableReferences(spatial, landUse, projectType, input.location);

  let requirements: AnalyzedRequirement[] = [];
  let solution: ProposedUrbanSolution;

  if (input.location.regulatoryScenario === 'sb-wh-overlap') {
    ({ requirements, solution } = buildSbWhAnalysis(input.location, landUse, projectType, spatial, applicableReferences, input.selectedAlternativeId));
  } else if (input.location.regulatoryScenario === 'narjis-725') {
    ({ requirements, solution } = buildNarjisAnalysis(input.location, landUse, projectType, input.selectedAlternativeId));
  } else {
    requirements = applicableReferences.map(ref => ({
      id: `gen-${ref.id}`,
      name: ref.name,
      referenceIds: [ref.id],
      sportsBoulevardReq: ref.gisLayerId === 'sports-boulevard-corridor' ? ref.excerpt : 'غير منطبق',
      wadiHanifaReq: ref.gisLayerId === 'wadi-hanifa-zone' ? ref.excerpt : 'غير منطبق',
      otherReq: ref.excerpt,
      relationship: ref.applicabilityStatus === 'مستثنى بنص تنظيمي موثق' ? 'غير منطبق' : 'اشتراطات متكاملة',
      finalRequirement: ref.applicabilityStatus,
      explanation: `رُصد تقاطع مكاني تجريبي مع طبقة ${ref.name}؛ لا تتوفر بيانات نظام بناء تفصيلية لهذه القطعة التجريبية.`,
      decisionBases: ['النطاق الجغرافي'],
      primarySource: ref.documentId ? { documentId: ref.documentId, page: ref.page, clause: ref.clause, excerpt: ref.excerpt } : null,
      officialUrl: ref.officialSourceUrl,
      clauseLabel: ref.clause,
      verificationStatus: 'بيانات تجريبية لأغراض العرض',
      isConflict: false,
    }));
    solution = {
      available: false,
      scenarioTitle: `معاينة مكانية تجريبية — قطعة ${input.location.number}`,
      activeAlternativeId: '',
      alternatives: [],
      recommendedHeightM: null,
      permittedFloors: 0,
      floorsLabel: 'غير متاح لهذه القطعة التجريبية',
      floorHeightM: 3.5,
      setbacks: null,
      setbacksLabel: 'غير متاح',
      maxCoverageRatio: 0,
      maxCoverageLabel: 'غير متاح',
      far: null,
      buildableFootprintArea: null,
      maxGfaArea: null,
      courtyardMinArea: null,
      parkingSpaces: null,
      architecturalRequirements: [],
      sustainabilityRequirements: [],
      envelope: null,
      altHeightM: null,
      classificationBuckets: { verifiedCompatible: [], evidenceBasedPrecedence: [], preliminaryRecommendations: [], conditionalAlternatives: [] },
      unresolvedAssumptions: ['لا تتوفر وثيقة نظام بناء معتمدة لهذه القطعة التجريبية؛ اختر القطعة 725 أو قطعة تقاطع المسار الرياضي × وادي حنيفة (104) لتشغيل التحليل الكامل.'],
      satisfactionExplanation: 'رُصدت الطبقات التنظيمية المتقاطعة مكانيًا، ولا تتوفر اشتراطات تفصيلية لهذه القطعة التجريبية.',
    };
  }

  const count = (status: RegulatoryRelationStatus) => requirements.filter(r => r.relationship === status).length;
  const summaryCounts = {
    referencesCount: applicableReferences.length,
    complementaryCount: count('اشتراطات متكاملة'),
    compatibleCount: count('اشتراطات متوافقة'),
    precedenceCount: count('أولوية تنظيمية موثقة'),
    conflictCount: count('تعارض محتمل'),
    conditionalCount: count('حل تصميمي مشروط'),
    excludedCount: count('غير منطبق'),
  };

  const stages: WorkflowStageRecord[] = [
    {
      step: 1,
      title: 'تحديد الاشتراطات المنطبقة',
      detail: `رُصد ${spatial.geographicalLayerCount} طبقات مكانية متقاطعة و${applicableReferences.length} مراجع تنظيمية منطبقة.`,
      completed: true,
    },
    {
      step: 2,
      title: 'تحليل التداخلات والتعارضات',
      detail: `${summaryCounts.compatibleCount} متوافقة · ${summaryCounts.complementaryCount} متكاملة · ${summaryCounts.conflictCount + summaryCounts.conditionalCount} تتطلب معالجة مشروطة.`,
      completed: true,
    },
    {
      step: 3,
      title: 'تحديد الأولوية التنظيمية',
      detail: summaryCounts.precedenceCount > 0
        ? `تطبيق ${summaryCounts.precedenceCount} قاعدة أولوية/استثناء موثق بنص رسمي مع حفظ إلزامية كود البناء السعودي.`
        : 'التحقق من نطاق التطبيق واستمرارية كود البناء السعودي دون ترجيح غير موثق.',
      completed: true,
    },
    {
      step: 4,
      title: 'توليد الحل العمراني',
      detail: solution.available && solution.buildableFootprintArea
        ? `مسطح مقترح ${solution.buildableFootprintArea} م² · ${solution.floorsLabel}${solution.recommendedHeightM ? ` · ارتفاع ${solution.recommendedHeightM} م` : ''}.`
        : 'عرض التداخلات المكانية؛ التحليل الكامل متاح للقطعتين 104 و725.',
      completed: true,
    },
  ];

  return {
    parcel: {
      id: input.location.id,
      number: input.location.number,
      district: input.location.district,
      area: input.location.area,
      landUse,
      projectType,
      verifiedGeometry: input.location.verified,
      demoNotice: input.location.demoLabel ?? (input.location.verified ? null : 'بيانات تجريبية لأغراض العرض'),
    },
    spatial,
    applicableReferences,
    stages,
    requirements,
    solution,
    summaryCounts,
  };
}