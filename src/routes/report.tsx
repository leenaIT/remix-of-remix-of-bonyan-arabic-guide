import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Logo, Pill, statusMeta } from "@/components/brand";
import { Scene3D } from "@/components/Scene3D";
import { Button } from "@/components/ui/button";
import { demoProject as P, requirements, conflicts, violations, DEMO_NOTICE } from "@/lib/mock-data";
import { computeEnvelope } from "@/lib/geometry";
import { readActiveReportSnapshot, type StoredReportSnapshot } from "@/lib/active-report";
import { analyzeParcelRegulations } from "@/lib/regulatory-engine";
import { getGisColorForLayer } from "@/lib/gis-spatial";
import { sportsBoulevardWadiHanifaParcel } from "@/lib/map-locations";
import { seo } from "@/lib/seo";
import { Download } from "lucide-react";

export const Route = createFileRoute("/report")({ head: () => seo("تقرير المشروع", "تقرير شامل للاشتراطات والتعارضات والامتثال قابل للتصدير PDF."), component: Report });

function Report() {
  const [snapshot, setSnapshot] = useState<StoredReportSnapshot | null>(null);
  useEffect(() => {
    setSnapshot(readActiveReportSnapshot());
  }, []);

  const activeResult = snapshot?.result ?? analyzeParcelRegulations({
    location: sportsBoulevardWadiHanifaParcel,
    landUse: "سكني",
    projectType: "فيلا سكنية",
  });
  const sol = activeResult.solution;
  const fallbackEnvelope = computeEnvelope(P.parcel, P.setbacks, 12, P.floorHeight, P.coverage, P.far);
  const e = sol.envelope ?? fallbackEnvelope;
  const sceneDims = activeResult.parcel.number === "104" ? { width: 20, depth: 24 } : P.parcel;
  const sceneSetbacks = sol.setbacks ?? P.setbacks;
  const sceneHeight = sol.recommendedHeightM ?? 12;
  const reportDate = snapshot ? snapshot.savedAt.slice(0, 10) : "2026-11-29";
  const projectLabel = snapshot?.projectName ?? `سيناريو تقاطع المسار الرياضي × وادي حنيفة — قطعة ${activeResult.parcel.number}`;

  return (
    <AppShell>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-primary">التقرير التنظيمي الموحّد</h1>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline"><Link to="/workspace">العودة لمساحة العمل</Link></Button>
          <Button onClick={() => window.print()}><Download className="h-4 w-4" /> تصدير PDF</Button>
        </div>
      </div>
      <article className="mx-auto max-w-4xl space-y-8 bg-card p-10 shadow-[var(--shadow-lift)] print:shadow-none">
        <header className="flex items-start justify-between border-b pb-6">
          <Logo />
          <div className="text-left text-xs text-muted-foreground">
            <div>تقرير رقم BNY-{activeResult.parcel.number}-R2</div>
            <div>{reportDate}</div>
            <Pill tone={activeResult.parcel.verifiedGeometry ? "ok" : "warn"} className="mt-1">
              {activeResult.parcel.demoNotice ?? "بيانات قطعة موثقة"}
            </Pill>
          </div>
        </header>

        <Sec t="1. بيانات الأرض والمشروع وحالة التحقق">
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            {[
              ["المشروع", projectLabel],
              ["المدينة والحي", `الرياض · ${activeResult.parcel.district}`],
              ["رقم القطعة", activeResult.parcel.number],
              ["المساحة", `${activeResult.parcel.area} م²`],
              ["استخدام الأرض ونوع المشروع", `${activeResult.parcel.landUse} · ${activeResult.parcel.projectType}`],
              ["حالة التحقق المكاني", activeResult.parcel.verifiedGeometry ? "حدود مساحية موثقة" : "بيانات تجريبية لأغراض العرض (GIS)"],
            ].map(([k, v]) => (
              <div key={k}><div className="text-xs text-muted-foreground">{k}</div><div className="font-medium">{v}</div></div>
            ))}
          </div>
        </Sec>

        <Sec t="2. النطاقات التنظيمية الجغرافية المتقاطعة (GIS)">
          <p className="mb-3 text-xs text-muted-foreground">
            رُصد {activeResult.spatial.geographicalLayerCount} طبقات تنظيمية جغرافية متقاطعة مع القطعة ({activeResult.spatial.hasGeographicalOverlap ? "تداخل جغرافي — لا يُعد تعارضًا تنظيميًا تلقائيًا" : "طبقة جغرافية واحدة"}).
          </p>
          <table className="w-full text-sm">
            <thead><tr className="border-b text-xs text-muted-foreground"><th className="py-2 text-right">الطبقة التنظيمية</th><th className="text-right">الجهة</th><th className="text-right">نسبة التقاطع</th><th className="text-right">حالة البيانات</th></tr></thead>
            <tbody>
              {activeResult.spatial.intersections.map(hit => (
                <tr key={hit.layer.id} className="border-b">
                  <td className="py-2 font-medium">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 shrink-0 rounded-[3px] border-2" style={{ backgroundColor: `${hit.layer.color}66`, borderColor: hit.layer.color }} aria-hidden="true" />
                      <span>{hit.layer.name}</span>
                    </span>
                  </td>
                  <td className="text-xs">{hit.layer.authority}</td>
                  <td className="font-semibold">{hit.overlapPercent}%</td>
                  <td className="text-xs text-muted-foreground">{hit.layer.verificationStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Sec>

        <Sec t="3. الأدلة والمراجع التنظيمية المنطبقة على الأرض">
          <table className="w-full text-sm">
            <thead><tr className="border-b text-xs text-muted-foreground"><th className="py-2 text-right">المرجع التنظيمي</th><th className="text-right">الجهة المصدرة</th><th className="text-right">الإصدار والفقرة</th><th className="text-right">حالة الانطباق</th></tr></thead>
            <tbody>
              {activeResult.applicableReferences.map(ref => {
                const layerColor = getGisColorForLayer(ref.gisLayerId);
                return (
                <tr key={ref.id} className="border-b">
                  <td className="py-2 font-medium">
                    <span className="inline-flex items-center gap-2">
                      {layerColor && <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] border-2" style={{ backgroundColor: `${layerColor}66`, borderColor: layerColor }} aria-hidden="true" />}
                      <span>{ref.name}</span>
                    </span>
                  </td>
                  <td className="text-xs">{ref.authority}</td>
                  <td className="text-xs">{ref.version} · {ref.clause} (ص {ref.page})</td>
                  <td><Pill tone={ref.applicabilityStatus === "مستثنى بنص تنظيمي موثق" ? "warn" : "ok"}>{ref.applicabilityStatus}</Pill></td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </Sec>

        <Sec t="4. المعالجة الذكية للاشتراطات، الأولويات التنظيمية والتبريرات">
          <div className="space-y-3">
            {activeResult.requirements.map(req => (
              <div key={req.id} className="rounded-lg border p-3.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <b>{req.name}</b>
                  <Pill tone={req.isConflict ? "warn" : "ok"}>{req.relationship}</Pill>
                </div>
                <p className="mt-1.5 font-medium text-primary">القرار المقترح: {req.finalRequirement}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground"><b>لماذا اختار بُنيان هذا الاشتراط؟</b> {req.explanation}</p>
                <div className="mt-1.5 text-xs text-muted-foreground">
                  الأسس: {req.decisionBases.join(" · ")} — المصدر: {req.clauseLabel} ({req.verificationStatus})
                </div>
                {req.unresolvedAssumption && (
                  <p className="mt-1 text-xs text-warn">افتراض غير محسوم: {req.unresolvedAssumption}</p>
                )}
              </div>
            ))}
          </div>
        </Sec>

        <Sec t="5. الحل العمراني المقترح والغلاف البنائي ثلاثي الأبعاد">
          <div className="grid gap-4 md:grid-cols-[1fr_240px]">
            <div className="h-64 overflow-hidden rounded border">
              <Scene3D parcel={sceneDims} setbacks={sceneSetbacks} maxHeight={sceneHeight} altHeight={sol.altHeightM ?? undefined} interactive={false} />
            </div>
            <div className="space-y-2 text-sm">
              <div>الارتفاع المقترح: <b>{sol.recommendedHeightM ? `${sol.recommendedHeightM} م` : "غير متاح بالمتر"}</b></div>
              <div>عدد الأدوار: <b>{sol.floorsLabel}</b></div>
              <div>التغطية القصوى: <b>{sol.maxCoverageLabel}</b></div>
              <div>المسطح القابل للبناء: <b>{sol.buildableFootprintArea ?? e.allowedFootprint} م²</b></div>
              <div>إجمالي المسطحات (GFA): <b>{sol.maxGfaArea ?? e.maxGFA} م²</b></div>
              {sol.courtyardMinArea && <div>أقل مساحة للفناء الداخلي: <b>{sol.courtyardMinArea} م²</b></div>}
              {sol.parkingSpaces && <div>مواقف السيارات: <b>{sol.parkingSpaces} موقف</b></div>}
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{sol.satisfactionExplanation}</p>
        </Sec>

        <Sec t="6. الافتراضات غير المحسومة وحالة التحقق">
          <ul className="list-disc space-y-1.5 ps-5 text-sm">
            {sol.unresolvedAssumptions.map(item => <li key={item}>{item}</li>)}
          </ul>
          <div className="mt-4 border-t pt-3 text-xs text-muted-foreground">
            <div className="mb-1 font-semibold">ملخص المرجعية الاحتياطية للمطابقة الهندسية:</div>
            {violations.slice(0, 2).map((v) => <div key={v.id}>{v.title}: {v.current} مقابل {v.required} — {v.fix}</div>)}
            <div className="mt-1">{requirements.length} بند مرجعي · {conflicts.length} تعارض مرجعي ({statusMeta["verified-demo"].label})</div>
          </div>
        </Sec>

        <footer className="border-t pt-4 text-xs text-muted-foreground">{DEMO_NOTICE} بنيان لا يصدر رخص بناء رسمية، والمقترحات الآلية ليست مستندات هندسية معتمدة.</footer>
      </article>
    </AppShell>
  );
}
function Sec({ t, children }: { t: string; children: React.ReactNode }) { return <section><h2 className="mb-3 text-lg font-bold text-primary">{t}</h2>{children}</section>; }
