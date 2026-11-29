import { createFileRoute, Link, ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, useState, useEffect, useRef } from "react";
import { Maximize2, MapPin, Home, Info, ChevronUp, ChevronDown, RotateCcw, Plus, Minus } from "lucide-react";
import { Scene3D } from "@/components/Scene3D";
import type { View } from "@/components/Envelope3D";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand";
import { Assistant } from "@/components/workspace/Assistant";
import { UploadPanel } from "@/components/workspace/UploadPanel";
import { RegulatoryResultCard, ResultReferenceButton } from '@/components/workspace/RegulatoryResultCard';
import { PdfViewer } from "@/components/workspace/PdfViewer";
import { parcel, regulations, canActivateWorkspace, type SourceReference } from "@/lib/workspace-data";
import { projectParcel } from "@/lib/geometry";
import { cn } from "@/lib/utils";
import { COMPARISON_MODE, elementDetail, type ParcelElement } from '@/lib/illustration-details';
import { sources } from '@/lib/workspace-data';
import { LocationSearch } from '@/components/workspace/LocationSearch';
import { PreviousProjects } from '@/components/workspace/PreviousProjects';
import { isAnalyzableLocation, verifiedLocation, type MapLocation } from '@/lib/map-locations';
import { blueprintSample, type BlueprintScene } from '@/lib/blueprint-sample';
import { regulatoryGisLayers, type RegulatoryGisLayer } from '@/lib/gis-spatial';
import { analyzeParcelRegulations } from '@/lib/regulatory-engine';
import { saveActiveReportSnapshot } from '@/lib/active-report';
import { MapLayerControl } from '@/components/workspace/MapLayerControl';
import { ApplicableRegulationsPanel } from '@/components/workspace/ApplicableRegulationsPanel';
import { RegulatoryAreaInspector } from '@/components/workspace/RegulatoryAreaInspector';
import { RegulatoryReasoningModal, RegulatoryWorkflowSummary } from '@/components/workspace/RegulatoryReasoningModal';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { saveProject } from '@/lib/saved-projects.functions';
import { projectCredential, type SavedProject } from '@/lib/saved-projects';
import { DEFAULT_LAND_USE, changeLandUse, SELECTABLE_LAND_USES, OFFICIAL_PARCEL_CLASSIFICATION, OFFICIAL_PARCEL_LAND_USE, projectTypesForLandUse, type LandUse, type LandUseSelection } from '@/lib/land-use';
import { useSavedProjects } from '@/lib/use-saved-projects';
import { useRegulationUpdateNotice } from '@/lib/use-regulation-update-notice';
import { regulationUpdate, REGULATION_UPDATE_REVIEW } from '@/lib/regulation-update';
import { readDeletedDemoProjects } from '@/lib/project-dropdown';
import { previousProjects } from '@/lib/map-locations';
const ParcelMap = lazy(() => import("@/components/workspace/ParcelMap"));
export const Route = createFileRoute("/workspace")({
  validateSearch: (search: Record<string, unknown>): { project?: string; review?: typeof REGULATION_UPDATE_REVIEW } => ({
    ...(typeof search['project'] === 'string' ? { project: search['project'] } : {}),
    ...(search['review'] === REGULATION_UPDATE_REVIEW ? { review: REGULATION_UPDATE_REVIEW } : {}),
  }),
  head: () => ({
    meta: [
      { title: "بنيان | مساحة العمل الخرائطية — اشتراطات أرضك في خريطة ونموذج ثلاثي الأبعاد" },
      { name: "description", content: "عرض تجريبي لاختيار أرض في حي النرجس ومراجعة المصادر التنظيمية مع محادثة موثقة وتصور فيلا توضيحي." },
      { property: "og:title", content: "بنيان | BUNYAN — مساحة العمل الخرائطية" },
      { property: "og:description", content: "اختيار الأرض، مصادر الاشتراطات وتصور معماري توضيحي في مساحة عمل خرائطية واحدة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Workspace,
});


const polygon = projectParcel(parcel.coordinates, parcel.center);
const xs = polygon.map(p => p[0]), zs = polygon.map(p => p[1]);
const bounds = { width: Math.max(...xs) - Math.min(...xs), depth: Math.max(...zs) - Math.min(...zs) };
const samplePlot = blueprintSample.plot;
const samplePolygon: [number, number][] = [[-samplePlot.width / 2, -samplePlot.depth / 2], [samplePlot.width / 2, -samplePlot.depth / 2], [samplePlot.width / 2, samplePlot.depth / 2], [-samplePlot.width / 2, samplePlot.depth / 2]];
const views: [View, string][] = [["perspective", "منظور ثلاثي الأبعاد"], ["top", "عرض علوي"]];
function Workspace() {
  const navigate = Route.useNavigate();
  const { project: requestedProject, review } = Route.useSearch();
  const saved = useSavedProjects();
  const save = useServerFn(saveProject);
  const [projectName, setProjectName] = useState('');
  const [landUse, setLandUse] = useState<LandUseSelection>('');
  const [projectType, setProjectType] = useState<string>('');
  const [parcelSelections, setParcelSelections] = useState<Record<string, { landUse: LandUseSelection; projectType: string }>>({});
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const confirmationId = useRef<string | null>(null);
  const restoredId = useRef<string | null>(null);
  const [currentProject, setCurrentProject] = useState<SavedProject | null>(null);
  const [location, setLocation] = useState<MapLocation>(verifiedLocation);
  const [mapTarget, setMapTarget] = useState<{ location: MapLocation; id: number } | null>(null);
  const [stage, setStage] = useState<"map" | "land" | "project" | "active">("map");
  const [retrieved, setRetrieved] = useState(false), [open, setOpen] = useState(false), [view, setView] = useState<View>("perspective");
  const [source, setSource] = useState<SourceReference | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [selectedElement, setSelectedElement] = useState<ParcelElement | null>(null);
  const detail = selectedElement ? elementDetail(selectedElement) : null;
  const [planEvent, setPlanEvent] = useState<{ id: number; supported: boolean } | null>(null);
  const [cameraCommand, setCameraCommand] = useState<{ id: number; kind: 'reset' | 'in' | 'out' }>({ id: 0, kind: 'reset' });
  const [notice, setNotice] = useState<string | null>(null);
  const [blueprint, setBlueprint] = useState<BlueprintScene | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewRetry, setReviewRetry] = useState(0);
  const [visibleLayerIds, setVisibleLayerIds] = useState<string[]>(() => regulatoryGisLayers.map(l => l.id));
  const [focusedLayerId, setFocusedLayerId] = useState<string | null>(null);
  const [inspectedAreaLayers, setInspectedAreaLayers] = useState<RegulatoryGisLayer[]>([]);
  const [selectedRefId, setSelectedRefId] = useState<string | null>(null);
  const [selectedAlternativeId, setSelectedAlternativeId] = useState<string | undefined>(undefined);
  const [reasoningOpen, setReasoningOpen] = useState(false);
  const [cityViewCommand, setCityViewCommand] = useState(0);
  const active = stage === "active";
  const analyzable = isAnalyzableLocation(location);
  useRegulationUpdateNotice(stage === "map");
  const selectLocation = (next: MapLocation, move = true) => {
    setNotice(null);
    setInspectedAreaLayers([]);
    if (next.id !== location.id) {
      const remembered = parcelSelections[next.id];
      confirmationId.current = null; setCurrentProject(null); setProjectName('');
      setLandUse(remembered?.landUse ?? '');
      setProjectType(remembered?.projectType ?? '');
      setSelectedRefId(null); setFocusedLayerId(null); setSelectedAlternativeId(undefined); setReasoningOpen(false);
    }
    if (next.id !== location.id) { setRetrieved(false); setSelectedElement(null); setSource(null); setPlanEvent(null); setBlueprint(null); setOpen(false); setStage('land'); }
    else setStage(current => current === 'map' ? 'land' : current);
    setLocation(next);
    if (move) setMapTarget(current => ({ location: next, id: (current?.id ?? 0) + 1 }));
  };
  const updateLandUse = (next: LandUse) => {
    const selection = changeLandUse(next);
    setLandUse(selection.landUse); setProjectType(selection.projectType);
    setParcelSelections(prev => ({ ...prev, [location.id]: selection }));
  };
  const updateProjectType = (nextType: string) => {
    setProjectType(nextType);
    setParcelSelections(prev => ({ ...prev, [location.id]: { landUse, projectType: nextType } }));
  };
  const restoreProject = (project: SavedProject, updateReview = false) => {
    restoredId.current = project.id;
    const reviewable = updateReview && isAnalyzableLocation(project.payload.land);
    void navigate({ search: { project: project.id, ...(reviewable ? { review: REGULATION_UPDATE_REVIEW } : {}) }, replace: true });
    setNotice(updateReview && !reviewable ? regulationUpdate.unverifiedNote : null);
    const next = project.payload.land;
    const restoredLandUse = project.payload.project.landUse ?? DEFAULT_LAND_USE;
    const restoredType = project.payload.project.type;
    setLocation(next); setMapTarget(current => ({ location: next, id: (current?.id ?? 0) + 1 }));
    setProjectName(project.payload.project.name); setLandUse(restoredLandUse); setProjectType(restoredType);
    setParcelSelections(prev => ({ ...prev, [next.id]: { landUse: restoredLandUse, projectType: restoredType } }));
    setCurrentProject(project); confirmationId.current = project.id;
    setSelectedRefId(null); setFocusedLayerId(null); setSelectedAlternativeId(undefined); setReasoningOpen(false);
    setRetrieved(false); setReviewError(null); setReviewRetry(value => value + 1); setSource(null); setSelectedElement(null); setBlueprint(null); setPlanEvent(null); setOpen(false); setStage('active');
  };
  useEffect(() => {
    if (!requestedProject || restoredId.current === requestedProject || !saved.data) return;
    const project = saved.data.find(p => p.id === requestedProject);
    restoredId.current = requestedProject;
    const wantsReview = review === REGULATION_UPDATE_REVIEW;
    const demo = wantsReview ? previousProjects.find(land => land.id === requestedProject && !readDeletedDemoProjects().includes(land.id)) : undefined;
    if (project) restoreProject(project, wantsReview);
    else if (demo) { restoredId.current = null; selectLocation(demo); setNotice(regulationUpdate.unverifiedNote); void navigate({ search: {}, replace: true }); }
    else setNotice('المشروع غير موجود أو تم حذفه.');
  }, [requestedProject, saved.data]);
  const selectedLand: [string, string][] = [
    ['المدينة', parcel.city], ['الحي', location.district], ['رقم المخطط', location.planNumber],
    ['رقم البلوك', location.verified ? parcel.blockNumber : location.regulatoryScenario === 'sb-wh-overlap' ? '12 (تجريبي)' : 'غير متاح'], ['رقم القطعة', location.number],
    ['المساحة', `${location.area} م²`], ['نظام البناء', location.verified ? parcel.buildingSystem : location.regulatoryScenario === 'sb-wh-overlap' ? 'تداخل T3.1 / T4.1' : 'غير متاح'], ['حالة القطعة', location.status],
  ];
  const land = currentProject?.payload.landDetails ?? selectedLand;
  const confirmProject = async () => {
    if (savingRef.current || !landUse || !canActivateWorkspace(stage, projectType, landUse)) return;
    savingRef.current = true; setSaving(true);
    try {
      confirmationId.current ??= crypto.randomUUID();
      const project = await save({ data: { credential: projectCredential(), id: confirmationId.current, payload: {
        land: location, landDetails: selectedLand, project: { name: projectName.trim() || `${projectType} — قطعة ${location.number}`, type: projectType, landUse },
      } } });
      setCurrentProject(project); setProjectName(project.name); setStage('active');
      restoredId.current = project.id;
      await navigate({ search: { project: project.id }, replace: true });
      await saved.refresh(); toast.success('تم حفظ المشروع بنجاح');
    } catch { toast.error('تعذر حفظ المشروع، حاول مرة أخرى'); }
    finally { savingRef.current = false; setSaving(false); }
  };
  const [firstCoverage, secondCoverage] = regulations.verifiedDisplayParameters.coverageScenarios;
  const activeLandUse = currentProject?.payload.project.landUse ?? (landUse || DEFAULT_LAND_USE);
  const activeProjectType = currentProject?.payload.project.type ?? projectType;
  const projectTypes = projectTypesForLandUse(landUse);
  const engineResult = analyzeParcelRegulations({
    location,
    landUse: activeLandUse,
    ...(activeProjectType ? { projectType: activeProjectType } : {}),
    ...(selectedAlternativeId ? { selectedAlternativeId } : {}),
  });
  useEffect(() => {
    if (active && retrieved && analyzable) {
      saveActiveReportSnapshot(projectName || activeProjectType || `مشروع قطعة ${location.number}`, engineResult);
    }
  }, [active, retrieved, analyzable, projectName, activeProjectType, location.id, activeLandUse, selectedAlternativeId]);
  const intersectingLayerIds = stage === 'map' ? [] : engineResult.spatial.intersections.map(i => i.layer.id);
  const toggleLayer = (id: string) => setVisibleLayerIds(prev => (prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]));
  const handleInspectArea = (layers: RegulatoryGisLayer[]) => {
    setInspectedAreaLayers(layers);
    setFocusedLayerId(layers[0]?.id ?? null);
    if (layers.length > 0) setNotice(null);
  };
  const isDynamicEnvelope = location.regulatoryScenario === 'sb-wh-overlap' && Boolean(engineResult.solution.envelope && engineResult.solution.setbacks && engineResult.solution.recommendedHeightM);
  const dynamicDims = location.dimensions ?? { width: 20, depth: 24 };
  const dynamicEnv = engineResult.solution.envelope;
  const dynamicSetbacks = engineResult.solution.setbacks ?? { front: 2, rear: 2, side: 2 };
  const dynamicBuilding = dynamicEnv ? {
    width: Math.max(6, Math.round(dynamicEnv.buildWidth * 0.92 * 10) / 10),
    depth: Math.max(6, Math.round(Math.min(dynamicEnv.buildDepth, dynamicEnv.allowedFootprint / Math.max(1, dynamicEnv.buildWidth)) * 10) / 10),
    floors: Math.max(1, Math.min(4, engineResult.solution.permittedFloors)),
    floorHeight: engineResult.solution.floorHeightM,
    frontGap: dynamicSetbacks.front,
    sideGap: dynamicSetbacks.side,
    annex: engineResult.solution.permittedFloors <= 3,
    tone: 'ok' as const,
  } : null;
  const props = { parcel: bounds, parcelPolygon: polygon, setbacks: { front: 0, rear: 0, side: 0 }, maxHeight: 0, layers: { envelope: false, restricted: false, unresolved: retrieved, building: retrieved, context: false, dims: false }, view, building: null,
    illustration: { coverage: [firstCoverage?.ratio ?? 0, secondCoverage?.ratio ?? 0] as [number, number], floors: regulations.verifiedDisplayParameters.floors.count, comparison: COMPARISON_MODE, footprint: retrieved, floorsVisible: retrieved, references: false } };
  const dynamicSceneProps = {
    parcel: dynamicDims,
    setbacks: dynamicSetbacks,
    maxHeight: engineResult.solution.recommendedHeightM ?? 12,
    altHeight: engineResult.solution.altHeightM ?? undefined,
    layers: { envelope: true, restricted: true, unresolved: Boolean(engineResult.solution.altHeightM), building: true, context: true, dims: false },
    view,
    building: dynamicBuilding,
    illustration: undefined,
  };
  const sceneProps = blueprint
    ? { ...props, parcel: { width: samplePlot.width, depth: samplePlot.depth }, parcelPolygon: samplePolygon, blueprint, illustration: undefined }
    : isDynamicEnvelope
      ? dynamicSceneProps
      : props;
  const sampleCaption = blueprint ? blueprintSample.versions[blueprint.version].rev : null;
  const completeReview = () => { setReviewError(null); setRetrieved(true); };
  const command = (kind: 'reset' | 'in' | 'out') => setCameraCommand(c => ({ id: c.id + 1, kind }));
  const sourceCaption = regulations.verifiedDisplayParameters.coverageScenarios.map(scenario => `${sources.find(s => s.id === scenario.source.documentId)?.title} ${scenario.ratio * 100}% · صفحة ${scenario.source.page}`).join(' ↔ ');
  return <div dir="rtl" className="workspace relative h-dvh w-full overflow-hidden bg-forest text-ivory">
    <ClientOnly fallback={<div className="blueprint absolute inset-0" />}><Suspense fallback={<div className="blueprint absolute inset-0" />}><ParcelMap target={mapTarget} visibleLayerIds={visibleLayerIds} intersectingLayerIds={intersectingLayerIds} focusedLayerId={focusedLayerId} hasSelection={stage !== 'map'} cityViewCommand={cityViewCommand} onInspectArea={handleInspectArea} onSelect={next => selectLocation(next, false)} onUnsupported={() => setNotice("اختر أي نطاق ملون لمعاينة اشتراطاته، أو اختر قطعة 725 (حي النرجس) أو قطعة 104 (تقاطع المسار الرياضي × وادي حنيفة).")} /></Suspense></ClientOnly>
    <RegulatoryAreaInspector
      layers={inspectedAreaLayers}
      activeLayerId={focusedLayerId}
      onSelectLayer={setFocusedLayerId}
      onOpenSource={setSource}
      onClose={() => { setInspectedAreaLayers([]); setFocusedLayerId(null); }}
    />
    <MapLayerControl
      visibleLayerIds={visibleLayerIds}
      onToggleLayer={toggleLayer}
      onSetAllLayers={setVisibleLayerIds}
      spatial={stage === 'map' ? null : engineResult.spatial}
      focusedLayerId={focusedLayerId}
      onFocusLayer={setFocusedLayerId}
      onInspectLayer={layer => { setInspectedAreaLayers([layer]); setFocusedLayerId(layer.id); }}
      onSelectLocation={next => selectLocation(next)}
      onResetCityView={() => setCityViewCommand(c => c + 1)}
    />
    <div className="glass pointer-events-auto absolute inset-x-4 top-4 z-10 flex items-center gap-4 rounded-full px-5 py-2 text-sm">
      <Logo light /><span data-location-label className="whitespace-nowrap text-ivory/70 max-sm:absolute max-sm:right-2 max-sm:top-full max-sm:mt-2 max-sm:rounded-md max-sm:bg-forest/90 max-sm:px-3 max-sm:py-1 max-sm:text-[10px]"><MapPin className="ml-1 inline h-3.5 w-3.5" />الرياض — حي {location.district}</span>
      <span className="whitespace-nowrap rounded-full bg-warn/25 px-2 py-0.5 text-[11px] text-warn">عرض تجريبي</span>
      <span className="flex-1" />
      <Link to="/about" className="hidden text-ivory/70 hover:text-sand sm:inline" title="عن بنيان"><Info className="h-4 w-4" /></Link><LocationSearch onSelect={selectLocation} /><Link to="/" className="text-ivory/70 hover:text-sand" title="الرئيسية" aria-label="الرئيسية"><Home className="h-4 w-4" /></Link>
    </div>
    <section className={cn("glass absolute bottom-4 left-4 top-20 z-10 flex w-64 flex-col overflow-hidden rounded-2xl lg:w-80", "max-[699px]:bottom-auto max-[699px]:top-[34%] max-[699px]:max-h-[30%] max-[699px]:w-[calc(100%-2rem)]")}>
      <div className="border-b border-ivory/10 p-4"><div className="flex flex-wrap items-center justify-between gap-1"><span className="text-[11px] text-olive">بيانات الأرض</span><PreviousProjects onSelect={project => restoreProject(project)} onSelectLand={next => { restoredId.current = null; void navigate({ search: {}, replace: true }); selectLocation(next); }} /></div><h2 className="text-lg font-semibold">{stage === "map" ? "اختيار الأرض" : `قطعة ${location.number} — حي ${location.district}`}</h2></div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {stage === "map" ? <div className="space-y-3 text-sm leading-relaxed text-ivory/65">
          <p>حدد موقع أرضك على الخريطة أو من البحث لاستعراض الطبقات التنظيمية المتقاطعة وتشغيل محرك القرار العمراني.</p>
          <p className="rounded-lg bg-ivory/5 p-2.5 text-xs text-sand">يمكنك تجربة سيناريو تقاطع كود المسار الرياضي × وادي حنيفة (قطعة 104 — حي عرقة) أو القطعة الموثقة 725 (حي النرجس).</p>
        </div> : <>
          <dl className="grid grid-cols-2 gap-2">{land.map(([label, value]) => <div key={label} className="min-w-0 rounded-lg bg-ivory/5 px-3 py-2"><dt className="text-[11px] text-ivory/55">{label}</dt><dd className="break-words text-sm font-semibold">{value}</dd></div>)}</dl>
          <div className="mt-3 text-xs leading-relaxed text-ivory/60">{location.verified ? `المصدر: ${parcel.source}` : location.regulatoryScenario === 'sb-wh-overlap' ? 'بيانات تجريبية لأغراض العرض — حدود القطعة والتداخل المكاني تمثيلية بينما الاشتراطات مستندة للوثائق الرسمية المنشورة.' : 'بيانات مشروع تجريبي — الموقع والحدود توضيحية وليست بيانات مساحية موثقة.'}</div>
          {!analyzable && <p role="status" className="mt-3 text-xs leading-relaxed text-sand">الاشتراطات التفصيلية غير متاحة لهذه القطعة التجريبية؛ يمكنك معاينة الطبقات المتقاطعة أدناه أو اختيار قطعة 104 أو 725.</p>}
          {stage === "land" && analyzable && <Button className="mt-4 w-full bg-olive hover:bg-olive/80" onClick={() => setStage("project")}>اختيار هذه الأرض</Button>}
          {stage === "project" && <div className="mt-4 space-y-3 border-t border-ivory/10 pt-3">
            <label className="block text-sm" htmlFor="project-name">اسم المشروع</label>
            <Input id="project-name" maxLength={120} value={projectName} onChange={e => setProjectName(e.target.value)} placeholder={`${projectType} — قطعة ${location.number}`} className="bg-ivory/5 text-ivory" />
            <label className="block text-sm font-semibold" htmlFor="land-use-trigger">استخدام الأرض</label>
            <Select dir="rtl" value={landUse} onValueChange={value => updateLandUse(value as LandUse)}>
              <SelectTrigger id="land-use-trigger" aria-label="استخدام الأرض" className="border-ivory/15 bg-ivory/5 text-ivory focus:ring-olive"><SelectValue placeholder="اختر استخدام الأرض" /></SelectTrigger>
              <SelectContent dir="rtl" className="glass border-ivory/15 bg-forest/95 text-ivory">{SELECTABLE_LAND_USES.map(option => <SelectItem key={option} value={option} className="text-ivory focus:bg-ivory/10 focus:text-ivory">{option}</SelectItem>)}</SelectContent>
            </Select>
            <label className="block text-sm font-semibold" htmlFor="project-type-trigger">نوع المشروع</label>
            <Select dir="rtl" value={projectType} onValueChange={updateProjectType} disabled={!landUse}>
              <SelectTrigger id="project-type-trigger" aria-label="نوع المشروع" className="border-ivory/15 bg-ivory/5 text-ivory focus:ring-olive"><SelectValue placeholder="اختر نوع المشروع" /></SelectTrigger>
              <SelectContent dir="rtl" className="glass border-ivory/15 bg-forest/95 text-ivory">{projectTypes.map(type => <SelectItem key={type} value={type} className="text-ivory focus:bg-ivory/10 focus:text-ivory">{type}</SelectItem>)}</SelectContent>
            </Select>
            <Button className="w-full bg-olive hover:bg-olive/80" disabled={saving || !canActivateWorkspace(stage, projectType, landUse)} onClick={confirmProject}>{saving ? "جاري الحفظ…" : "تأكيد المشروع"}</Button>
          </div>}
          {active && <>
            <div className="mt-4 space-y-1 text-xs text-sand"><div>المشروع: {projectName || activeProjectType}</div><div className="text-ivory/70">استخدام الأرض: {activeLandUse} · {activeProjectType}</div></div>
            {location.verified && <div className="mt-5 border-t border-ivory/10 pt-3"><h3 className="mb-3 text-sm font-semibold text-olive">الاشتراطات المطبقة</h3>{retrieved ? <>{activeLandUse !== OFFICIAL_PARCEL_LAND_USE && <p role="note" className="mb-3 text-xs leading-relaxed text-warn">الاستخدام المختار ({activeLandUse}) لا يغيّر التصنيف الرسمي للقطعة ({OFFICIAL_PARCEL_CLASSIFICATION}).</p>}<dl className="space-y-3">{regulations.requirements.filter(req => ['use', 'floors', 'coverage', 'far', 'setbacks'].includes(req.id)).map(req => <div key={req.id} className="text-xs"><dt className="text-ivory/55">{req.title}</dt><dd className="mt-1 font-semibold">{req.value}</dd></div>)}</dl></> : reviewError ? <div role="alert" className="text-xs text-ivory/60">{reviewError}<Button variant="ghost" size="sm" onClick={() => setReviewRetry(value => value + 1)}>إعادة المحاولة</Button></div> : <p className="text-xs text-ivory/60">جاري مراجعة المصادر التنظيمية…</p>}</div>}
            {retrieved && <RegulatoryWorkflowSummary result={engineResult} onOpenFull={() => setReasoningOpen(true)} />}
          </>}
          <ApplicableRegulationsPanel
            result={engineResult}
            selectedReferenceId={selectedRefId}
            onSelectReference={ref => {
              setSelectedRefId(ref?.id ?? null);
              setFocusedLayerId(ref?.gisLayerId ?? null);
              if (ref?.gisLayerId && !visibleLayerIds.includes(ref.gisLayerId)) {
                setVisibleLayerIds(prev => [...prev, ref.gisLayerId!]);
              }
            }}
            onOpenSource={setSource}
            onOpenReasoning={() => setReasoningOpen(true)}
          />
        </>}
        {notice && <p role="status" className="mt-4 text-xs leading-relaxed text-sand">{notice}</p>}
        <p className="mt-4 text-[10px] text-ivory/45">صور جغرافية وليست بثًا مباشرًا أو ضمانًا لحالة البناء الحالية.</p>
      </div>
    </section>
    <div className="workspace-column absolute bottom-4 right-4 top-20 z-10 flex min-h-0 w-[min(380px,calc(100%-2rem))] flex-col gap-3 max-[699px]:top-[66%]">
      <section data-collapsed={collapsed} className="workspace-preview glass relative min-h-0 overflow-hidden rounded-2xl">
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-1 p-2"><span className="rounded-full bg-forest/70 px-2.5 py-1 text-xs font-semibold">المعاينة ثلاثية الأبعاد</span><div className="flex gap-1">{!collapsed && <Button variant="ghost" disabled={!retrieved} onClick={() => setOpen(true)} title="تكبير النموذج" aria-label="تكبير النموذج" className="h-auto bg-forest/70 p-1.5 hover:bg-olive"><Maximize2 /></Button>}<Button variant="ghost" onClick={() => setCollapsed(v => !v)} title={collapsed ? 'استعادة المعاينة' : 'طي المعاينة'} aria-label={collapsed ? 'استعادة المعاينة' : 'طي المعاينة'} className="h-auto bg-forest/70 p-1.5">{collapsed ? <ChevronDown /> : <ChevronUp />}</Button></div></div>
        {!collapsed && <>{active && retrieved ? <Scene3D {...sceneProps} view="perspective" interactive /> : <div className="flex h-full items-center justify-center px-4 text-center text-xs text-ivory/50">بانتظار اختيار الأرض وتأكيد المشروع</div>}{active && <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-forest/85 px-2 py-1 text-center text-[10px]">{sampleCaption ?? (isDynamicEnvelope ? <>غلاف عمراني محسوب حتميًا · ارتفاع {engineResult.solution.recommendedHeightM} م · تغطية {Math.round(engineResult.solution.maxCoverageRatio * 100)}% ({engineResult.solution.buildableFootprintArea} م²)</> : <>تصور معماري توضيحي — غير معتمد هندسيًا{retrieved && <span> · أرضي + أول</span>}</>)}</div>}</>}
      </section>
      <Assistant key={`${currentProject?.id ?? location.id}:${reviewRetry}`} planEvent={planEvent} active={active && analyzable} selectionId={active && analyzable ? `${location.number}:${activeLandUse}:${activeProjectType}` : null} landUse={activeLandUse} projectType={activeProjectType} engineResult={engineResult} alternativeId={engineResult.solution.activeAlternativeId} onOpenReasoning={() => setReasoningOpen(true)} onOpen3D={() => setOpen(true)} onRetrieve={completeReview} onReviewError={setReviewError} onSource={setSource} regulationUpdate={review === REGULATION_UPDATE_REVIEW && active && location.verified} onRegulationUpdateShown={() => { void navigate({ search: prev => (prev.project ? { project: prev.project } : {}), replace: true }); }} />
      <UploadPanel active={active && retrieved} engineResult={engineResult} onSource={setSource} onBlueprint={setBlueprint} onAnalysis={supported => setPlanEvent(e => ({ id: (e?.id ?? 0) + 1, supported }))} />
    </div>
    <Dialog open={open} onOpenChange={value => { setOpen(value); if (!value) setSelectedElement(null); }}><DialogContent dir="rtl" className="glass flex h-[88dvh] max-w-[94vw] flex-col gap-0 overflow-hidden border-ivory/10 bg-transparent p-0 text-ivory sm:max-w-[94vw]">
      <DialogTitle className="sr-only">النموذج ثلاثي الأبعاد للقطعة {location.number}</DialogTitle><DialogDescription className="sr-only">{isDynamicEnvelope ? 'الغلاف البنائي الموحد المحسوب من محرك بنيان' : 'تصور معماري توضيحي — غير معتمد هندسيًا'}</DialogDescription>
      <div className="flex flex-wrap items-center gap-2 border-b border-ivory/10 p-3 pr-12">{views.map(([key, label]) => <Button variant="ghost" size="sm" key={key} onClick={() => setView(key)} className={cn("text-xs", view === key ? "bg-olive text-ivory" : "bg-ivory/10")}>{label}</Button>)}<Button variant="ghost" size="icon" aria-label="إعادة ضبط العرض" title="إعادة ضبط العرض" onClick={() => { setView('perspective'); command('reset'); }}><RotateCcw /></Button><Button variant="ghost" size="icon" aria-label="تكبير" title="تكبير" onClick={() => command('in')}><Plus /></Button><Button variant="ghost" size="icon" aria-label="تصغير" title="تصغير" onClick={() => command('out')}><Minus /></Button></div>
      <div className="flex min-h-0 w-full flex-1 flex-col md:flex-row">
        {detail && !blueprint && !isDynamicEnvelope && <aside aria-label="تفاصيل الجزء المحدد" className="glass z-10 max-h-[34%] shrink-0 overflow-y-auto border-b border-ivory/10 p-4 md:max-h-none md:w-64 md:border-b-0 md:border-l">
          <RegulatoryResultCard title={detail.name} status={detail.status} tone={detail.unresolved ? 'warn' : 'ok'} references={<><p>المصدر</p>{detail.sources.length ? detail.sources.map(ref => <ResultReferenceButton key={`${ref.documentId}:${ref.page}`} onClick={() => setSource(ref)}>{sources.find(s => s.id === ref.documentId)?.title} · صفحة {ref.page}</ResultReferenceButton>) : <p>مرجع الحدود غير متاح في ملف الاشتراطات</p>}</>}>
            <dl className="space-y-2"><div><dt className="text-ivory/60">القيمة الموثقة</dt><dd>{detail.value}</dd></div><div><dt className="text-ivory/60">المساحة بالمتر المربع</dt><dd>غير متاحة في ملف الاشتراطات</dd></div></dl>
          </RegulatoryResultCard>
        </aside>}
        <div className="relative min-h-0 min-w-0 flex-1">{!blueprint && !isDynamicEnvelope && <p className="glass pointer-events-none absolute inset-x-3 top-3 z-10 rounded-md px-3 py-2 text-center text-xs">اضغط على أي جزء لعرض تفاصيله</p>}<Scene3D {...sceneProps} selectedElement={selectedElement} onElementSelect={setSelectedElement} layers={{ ...(isDynamicEnvelope ? dynamicSceneProps.layers : props.layers), dims: true }} cameraCommand={cameraCommand} /></div>
      </div>
      <div className="shrink-0 border-t border-ivory/10 p-2 text-center text-xs text-warn">{sampleCaption ?? (isDynamicEnvelope ? <>الغلاف البنائي المقترح (قطعة {location.number}) · {engineResult.solution.floorsLabel} · ارتفاع {engineResult.solution.recommendedHeightM} م · تغطية {engineResult.solution.maxCoverageLabel}</> : <>تصور معماري توضيحي — غير معتمد هندسيًا · أرضي + أول{retrieved && <p className="text-sand">{sourceCaption}</p>}</>)}</div>
    </DialogContent></Dialog>
    <RegulatoryReasoningModal
      open={reasoningOpen}
      onOpenChange={setReasoningOpen}
      result={engineResult}
      onSelectAlternative={setSelectedAlternativeId}
      onOpenSource={setSource}
    />
    <PdfViewer reference={source} onClose={() => setSource(null)} />
  </div>;
}
