import { Link } from '@tanstack/react-router';
import { BookOpen, CheckCircle2, FileText, Scale, ShieldCheck, Sparkles, AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getGisColorForLayer } from '@/lib/gis-spatial';
import type { RegulatoryEngineResult, RegulatoryRelationStatus } from '@/lib/regulatory-engine';
import type { SourceReference } from '@/lib/workspace-data';

function statusTone(status: RegulatoryRelationStatus) {
  if (status === 'تعارض محتمل' || status === 'حل تصميمي مشروط') return 'bg-warn/20 text-warn border-warn/40';
  if (status === 'أولوية تنظيمية موثقة') return 'bg-olive/25 text-sand border-olive/45';
  if (status === 'غير منطبق') return 'bg-ivory/10 text-ivory/65 border-ivory/20';
  return 'bg-ok/20 text-ok border-ok/35';
}

export function RegulatoryWorkflowSummary({
  result,
  onOpenFull,
}: {
  result: RegulatoryEngineResult;
  onOpenFull: () => void;
}) {
  const sol = result.solution;
  return (
    <section className="mt-4 space-y-2.5 border-t border-ivory/10 pt-3" aria-label="المعالجة الذكية للاشتراطات">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-olive">
          <Sparkles className="h-3.5 w-3.5" />المعالجة الذكية للاشتراطات
        </h3>
        <Button type="button" variant="ghost" size="sm" onClick={onOpenFull} className="h-6 px-2 text-[11px] text-sand hover:bg-ivory/10">
          التفاصيل الكاملة
        </Button>
      </div>
      <ol className="space-y-1.5 text-[11px]">
        {result.stages.map(st => (
          <li key={st.step} className="flex items-start gap-2 rounded-lg bg-ivory/5 px-2.5 py-1.5">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" />
            <div className="min-w-0">
              <div className="font-semibold">{st.step}. {st.title}</div>
              <div className="text-[10px] leading-relaxed text-ivory/65">{st.detail}</div>
            </div>
          </li>
        ))}
      </ol>
      {sol.available && (
        <div className="rounded-xl border border-olive/35 bg-olive/10 p-2.5 text-xs">
          <div className="mb-1.5 font-semibold text-sand">الحل العمراني المقترح من بُنيان</div>
          <dl className="grid grid-cols-2 gap-1.5 text-[11px]">
            <div><dt className="text-ivory/55">الارتفاع</dt><dd className="font-semibold">{sol.recommendedHeightM ? `${sol.recommendedHeightM} م` : 'غير متاح بالمتر'}</dd></div>
            <div><dt className="text-ivory/55">الأدوار</dt><dd className="font-semibold">{sol.floorsLabel}</dd></div>
            <div><dt className="text-ivory/55">التغطية</dt><dd className="font-semibold">{sol.maxCoverageLabel}</dd></div>
            <div><dt className="text-ivory/55">المسطح القابل للبناء</dt><dd className="font-semibold">{sol.buildableFootprintArea ? `${sol.buildableFootprintArea} م²` : 'غير متاح'}</dd></div>
          </dl>
          <div className="mt-2 flex gap-1.5">
            <Button type="button" size="sm" onClick={onOpenFull} className="h-7 flex-1 bg-olive text-[11px] hover:bg-olive/80">
              <Scale className="h-3 w-3" />مصفوفة القرار والبدائل
            </Button>
            <Button asChild variant="ghost" size="sm" className="h-7 bg-ivory/10 px-2 text-[11px] text-sand hover:bg-ivory/20">
              <Link to="/report"><FileText className="h-3 w-3" />التقرير</Link>
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

export function RegulatoryReasoningModal({
  open,
  onOpenChange,
  result,
  onSelectAlternative,
  onOpenSource,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  result: RegulatoryEngineResult;
  onSelectAlternative: (altId: string) => void;
  onOpenSource: (source: SourceReference) => void;
}) {
  const sol = result.solution;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="glass flex h-[90dvh] max-w-[95vw] flex-col gap-0 overflow-hidden border-ivory/15 bg-forest/95 p-0 text-ivory sm:max-w-5xl">
        <header className="shrink-0 border-b border-ivory/10 px-5 py-4 pr-12">
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="text-base font-bold">المعالجة الذكية للاشتراطات — قطعة {result.parcel.number} ({result.parcel.district})</DialogTitle>
            {result.parcel.demoNotice && (
              <span className="rounded-full bg-warn/20 px-2.5 py-0.5 text-[11px] text-warn">{result.parcel.demoNotice}</span>
            )}
          </div>
          <DialogDescription className="mt-1 text-xs text-ivory/65">
            تحليل حتمي بندًا ببند عبر {result.summaryCounts.referencesCount} مراجع تنظيمية و{result.spatial.geographicalLayerCount} طبقات مكانية متقاطعة ({result.parcel.landUse} · {result.parcel.projectType}).
          </DialogDescription>
          {result.spatial.intersections.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {result.spatial.intersections.map(hit => (
                <span key={hit.layer.id} className="inline-flex items-center gap-1.5 rounded-full border border-ivory/15 bg-ivory/5 px-2 py-0.5 text-[10px] text-ivory/85">
                  <span className="h-2.5 w-2.5 rounded-[3px] border" style={{ backgroundColor: `${hit.layer.color}66`, borderColor: hit.layer.color }} aria-hidden="true" />
                  <span>{hit.layer.shortName} ({hit.overlapPercent}%)</span>
                </span>
              ))}
            </div>
          )}
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          <section aria-label="مراحل عمل الوكيل">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {result.stages.map(st => (
                <div key={st.step} className="rounded-xl border border-ivory/10 bg-ivory/5 p-3">
                  <div className="flex items-center gap-1.5 font-semibold text-sand">
                    <CheckCircle2 className="h-3.5 w-3.5 text-ok" />{st.step}. {st.title}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-ivory/70">{st.detail}</p>
                </div>
              ))}
            </div>
          </section>

          <section aria-label="الحل العمراني المقترح من بُنيان" className="rounded-2xl border border-olive/40 bg-olive/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ivory/10 pb-2.5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-sand">
                <ShieldCheck className="h-4 w-4" />الحل العمراني المقترح من بُنيان
              </h3>
              <Button asChild size="sm" variant="ghost" className="h-7 bg-ivory/10 px-3 text-xs text-ivory hover:bg-ivory/20">
                <Link to="/report"><FileText className="h-3.5 w-3.5" />فتح التقرير التنظيمي الموحّد</Link>
              </Button>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg bg-forest/65 p-2.5"><dt className="text-[10px] text-ivory/55">الارتفاع المقترح</dt><dd className="mt-0.5 font-semibold">{sol.recommendedHeightM ? `${sol.recommendedHeightM} م كحد أقصى` : 'غير متاح بالمتر'}</dd></div>
              <div className="rounded-lg bg-forest/65 p-2.5"><dt className="text-[10px] text-ivory/55">عدد الأدوار</dt><dd className="mt-0.5 font-semibold">{sol.floorsLabel}</dd></div>
              <div className="rounded-lg bg-forest/65 p-2.5"><dt className="text-[10px] text-ivory/55">نسبة التغطية القصوى</dt><dd className="mt-0.5 font-semibold">{sol.maxCoverageLabel}</dd></div>
              <div className="rounded-lg bg-forest/65 p-2.5"><dt className="text-[10px] text-ivory/55">المسطح القابل للبناء / GFA</dt><dd className="mt-0.5 font-semibold">{sol.buildableFootprintArea ? `${sol.buildableFootprintArea} م²` : '—'}{sol.maxGfaArea ? ` · إجمالي ${sol.maxGfaArea} م²` : ''}</dd></div>
            </dl>
            <p className="mt-2.5 text-[11px] leading-relaxed text-ivory/85"><strong>الارتدادات:</strong> {sol.setbacksLabel}</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-ivory/80">{sol.satisfactionExplanation}</p>

            {sol.alternatives.length > 1 && (
              <div className="mt-3 space-y-2 border-t border-ivory/10 pt-3">
                <div className="font-semibold text-sand">البدائل التصميمية المشروطة (اختيار بديل يُحدّث النموذج ثلاثي الأبعاد فورًا):</div>
                <div className="grid gap-2 md:grid-cols-2">
                  {sol.alternatives.map(alt => {
                    const active = alt.id === sol.activeAlternativeId;
                    return (
                      <button
                        key={alt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectAlternative(alt.id)}
                        className={cn(
                          'rounded-xl border p-3 text-right transition-colors',
                          active ? 'border-sand bg-ivory/15' : 'border-ivory/15 bg-forest/55 hover:bg-ivory/10',
                        )}
                      >
                        <div className="font-semibold text-ivory">{alt.label}</div>
                        <p className="mt-1 text-[11px] leading-relaxed text-ivory/75">{alt.summary}</p>
                        <p className="mt-1 text-[10px] text-warn">الافتراض: {alt.assumption}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-3 grid gap-2.5 border-t border-ivory/10 pt-3 md:grid-cols-2">
              <div>
                <div className="mb-1 font-semibold text-ok">الضوابط المتوافقة والأولويات الموثقة</div>
                <ul className="list-disc space-y-1 ps-4 text-[11px] text-ivory/80">
                  {[...sol.classificationBuckets.verifiedCompatible, ...sol.classificationBuckets.evidenceBasedPrecedence].map(item => <li key={item}>{item}</li>)}
                </ul>
              </div>
              <div>
                <div className="mb-1 font-semibold text-warn">التوصيات المبدئية والافتراضات غير المحسومة</div>
                <ul className="list-disc space-y-1 ps-4 text-[11px] text-ivory/80">
                  {[...sol.classificationBuckets.preliminaryRecommendations, ...sol.unresolvedAssumptions].map(item => <li key={item}>{item}</li>)}
                </ul>
              </div>
            </div>
          </section>

          <section aria-label="تحليل الاشتراطات بندًا ببند" className="space-y-3">
            <h3 className="text-sm font-bold text-sand">تحليل التداخلات والأولوية التنظيمية لكل اشتراط</h3>
            {result.requirements.map(req => (
              <article key={req.id} className="rounded-xl border border-ivory/10 bg-ivory/5 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold">{req.name}</h4>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-semibold', statusTone(req.relationship))}>
                      {req.relationship}
                    </span>
                    <span className="rounded-full bg-ivory/10 px-2 py-0.5 text-[10px] text-ivory/70">{req.verificationStatus}</span>
                  </div>
                </div>

                <div className="mt-2.5 grid gap-2 md:grid-cols-3">
                  <div className="rounded-lg bg-forest/65 p-2" style={{ borderInlineStartWidth: '3px', borderInlineStartColor: getGisColorForLayer('sports-boulevard-corridor') ?? undefined }}><span className="flex items-center gap-1.5 text-[10px] text-sand"><span className="h-2 w-2 rounded-xs" style={{ backgroundColor: getGisColorForLayer('sports-boulevard-corridor') ?? undefined }} aria-hidden="true" />كود المسار الرياضي</span><p className="mt-0.5 leading-relaxed text-ivory/85">{req.sportsBoulevardReq}</p></div>
                  <div className="rounded-lg bg-forest/65 p-2" style={{ borderInlineStartWidth: '3px', borderInlineStartColor: getGisColorForLayer('wadi-hanifa-zone') ?? undefined }}><span className="flex items-center gap-1.5 text-[10px] text-sand"><span className="h-2 w-2 rounded-xs" style={{ backgroundColor: getGisColorForLayer('wadi-hanifa-zone') ?? undefined }} aria-hidden="true" />كود وادي حنيفة</span><p className="mt-0.5 leading-relaxed text-ivory/85">{req.wadiHanifaReq}</p></div>
                  <div className="rounded-lg bg-forest/65 p-2" style={{ borderInlineStartWidth: '3px', borderInlineStartColor: getGisColorForLayer('riyadh-municipal-zone') ?? undefined }}><span className="flex items-center gap-1.5 text-[10px] text-sand"><span className="h-2 w-2 rounded-xs" style={{ backgroundColor: getGisColorForLayer('riyadh-municipal-zone') ?? undefined }} aria-hidden="true" />اشتراطات أخرى / مرجعية</span><p className="mt-0.5 leading-relaxed text-ivory/85">{req.otherReq}</p></div>
                </div>

                <div className="mt-2.5 rounded-lg border border-olive/30 bg-olive/10 p-2.5">
                  <div className="font-semibold text-ivory">الاشتراط النهائي المقترح: {req.finalRequirement}</div>
                  <div className="mt-1.5 font-semibold text-sand">لماذا اختار بُنيان هذا الاشتراط؟</div>
                  <p className="mt-0.5 leading-relaxed text-ivory/85">{req.explanation}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {req.decisionBases.map(basis => (
                      <span key={basis} className="rounded-full bg-forest/80 px-2 py-0.5 text-[10px] text-sand">{basis}</span>
                    ))}
                  </div>
                </div>

                {req.unresolvedAssumption && (
                  <p className="mt-2 flex items-start gap-1.5 text-[11px] text-warn">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>افتراض غير محسوم: {req.unresolvedAssumption}</span>
                  </p>
                )}

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-ivory/10 pt-2 text-[11px] text-ivory/65">
                  <span>المصدر والفقرة: {req.clauseLabel}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {req.primarySource && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 bg-ivory/10 px-2 text-[11px] text-sand hover:bg-ivory/20"
                        onClick={() => onOpenSource(req.primarySource!)}
                      >
                        <BookOpen className="h-3 w-3" />عرض المصدر الأول (ص {req.primarySource.page})
                      </Button>
                    )}
                    {req.secondarySource && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 bg-ivory/10 px-2 text-[11px] text-sand hover:bg-ivory/20"
                        onClick={() => onOpenSource(req.secondarySource!)}
                      >
                        <BookOpen className="h-3 w-3" />عرض المصدر الثاني (ص {req.secondarySource.page})
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}