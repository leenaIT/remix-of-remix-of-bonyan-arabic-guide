import { BookOpen, Layers, CheckCircle2, AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getGisColorForLayer } from '@/lib/gis-spatial';
import type { ApplicableReference, RegulatoryEngineResult } from '@/lib/regulatory-engine';
import type { SourceReference } from '@/lib/workspace-data';

export function ApplicableRegulationsPanel({
  result,
  selectedReferenceId,
  onSelectReference,
  onOpenSource,
  onOpenReasoning,
}: {
  result: RegulatoryEngineResult;
  selectedReferenceId: string | null;
  onSelectReference: (ref: ApplicableReference | null) => void;
  onOpenSource: (source: SourceReference) => void;
  onOpenReasoning: () => void;
}) {
  const inspected = result.applicableReferences.find(r => r.id === selectedReferenceId) ?? null;
  const focusedRequirements = inspected
    ? result.requirements.filter(req => req.referenceIds.includes(inspected.id))
    : [];
  const conflictTotal = result.summaryCounts.conflictCount + result.summaryCounts.conditionalCount;

  return (
    <section className="mt-4 space-y-3 border-t border-ivory/10 pt-3" aria-label="الأدلة والاشتراطات المنطبقة على الأرض">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-olive">الأدلة والاشتراطات المنطبقة على الأرض</h3>
        <span className="rounded-full bg-ivory/10 px-2 py-0.5 text-[10px] text-sand">
          {result.summaryCounts.referencesCount} مراجع
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
        <div className="rounded-lg bg-ivory/5 px-2.5 py-1.5">
          <span className="block text-[10px] text-ivory/55">القطعة · الحي</span>
          <span className="font-semibold">قطعة {result.parcel.number} — {result.parcel.district}</span>
        </div>
        <div className="rounded-lg bg-ivory/5 px-2.5 py-1.5">
          <span className="block text-[10px] text-ivory/55">المساحة · الاستخدام</span>
          <span className="font-semibold">{result.parcel.area} م² · {result.parcel.landUse}</span>
        </div>
      </div>

      {result.spatial.hasGeographicalOverlap && (
        <div className="flex items-start gap-2 rounded-lg border border-olive/35 bg-olive/10 px-2.5 py-2 text-[11px] leading-relaxed text-ivory/85">
          <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sand" />
          <span>
            <strong>تداخل جغرافي ({result.spatial.geographicalLayerCount} طبقات)</strong> — التداخل المكاني لا يُعد تعارضًا تنظيميًا تلقائيًا؛ يقيّم بُنيان كل اشتراط على حدة.
          </span>
        </div>
      )}

      {conflictTotal > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-warn/35 bg-warn/10 px-2.5 py-1.5 text-[11px] text-warn">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>رُصد {conflictTotal} بند يتطلب معالجة أو بدائل تصميمية مشروطة.</span>
        </div>
      )}

      {inspected && (
        <div className="space-y-2 rounded-xl border border-sand/40 bg-ivory/10 p-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-sand">معاينة مرجع محدد</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onSelectReference(null)}
              className="h-6 px-2 text-[11px] text-ivory hover:bg-ivory/10"
            >
              <RotateCcw className="h-3 w-3" />عرض جميع الاشتراطات
            </Button>
          </div>
          <div className="font-semibold">{inspected.name}</div>
          <div className="text-[11px] text-ivory/65">
            {inspected.authority} · {inspected.clause} · ص {inspected.page}
          </div>
          <p className="text-[11px] leading-relaxed text-ivory/80">{inspected.excerpt}</p>
          {focusedRequirements.length > 0 && (
            <ul className="space-y-1 border-t border-ivory/10 pt-2 text-[11px]">
              {focusedRequirements.map(req => (
                <li key={req.id} className="rounded bg-forest/60 px-2 py-1">
                  <span className="font-semibold text-sand">{req.name}: </span>
                  <span>{req.finalRequirement}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {inspected.documentId ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 bg-olive/25 px-2 text-[11px] text-ivory hover:bg-olive/45"
                onClick={() => onOpenSource({ documentId: inspected.documentId!, page: inspected.page, clause: inspected.clause, excerpt: inspected.excerpt })}
              >
                <BookOpen className="h-3 w-3" />فتح الوثيقة الرسمية (ص {inspected.page})
              </Button>
            ) : (
              <a href={inspected.officialSourceUrl} target="_blank" rel="noreferrer" className="text-[11px] text-sand underline">
                المصدر الرسمي للجهة
              </a>
            )}
            <span className="text-[10px] text-ivory/55">تغيير المعاينة لا يستبعد بقية الاشتراطات الإلزامية من التحليل.</span>
          </div>
        </div>
      )}

      <ul className="space-y-1.5">
        {result.applicableReferences.map(ref => {
          const active = ref.id === selectedReferenceId;
          const isExcluded = ref.applicabilityStatus === 'مستثنى بنص تنظيمي موثق';
          const layerColor = getGisColorForLayer(ref.gisLayerId);
          return (
            <li key={ref.id}>
              <button
                type="button"
                onClick={() => onSelectReference(active ? null : ref)}
                className={cn(
                  'w-full rounded-xl border p-2.5 text-right text-xs transition-colors',
                  active
                    ? 'border-sand/60 bg-ivory/15'
                    : 'border-ivory/10 bg-ivory/5 hover:border-ivory/25 hover:bg-ivory/10',
                )}
                style={layerColor ? { borderInlineStartWidth: '3px', borderInlineStartColor: layerColor } : undefined}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex items-start gap-1.5 font-semibold leading-snug">
                    {layerColor && (
                      <span
                        className="mt-1 h-2.5 w-2.5 shrink-0 rounded-[3px] border"
                        style={{ backgroundColor: `${layerColor}66`, borderColor: layerColor }}
                        aria-hidden="true"
                      />
                    )}
                    <span>{ref.name}</span>
                  </span>
                  <span className={cn(
                    'shrink-0 rounded-full px-1.5 py-0.5 text-[10px]',
                    isExcluded ? 'bg-ivory/10 text-ivory/65' : ref.mandatory ? 'bg-olive/25 text-sand' : 'bg-ivory/10 text-ivory/80',
                  )}>
                    {ref.applicabilityStatus}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-ivory/60">
                  <span>{ref.authority}</span>
                  <span>· {ref.classification}</span>
                  {ref.overlapPercent !== null && <span className="text-sand">· تقاطع {ref.overlapPercent}%</span>}
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-ivory/50">
                  <span>{ref.version} · ص {ref.page}</span>
                  <span className="inline-flex items-center gap-1 text-ok">
                    <CheckCircle2 className="h-3 w-3" />{ref.verificationStatus}
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      {result.solution.available && (
        <Button
          type="button"
          onClick={onOpenReasoning}
          className="w-full bg-olive text-xs hover:bg-olive/80"
        >
          فتح المعالجة الذكية والحل العمراني المقترح
        </Button>
      )}
    </section>
  );
}