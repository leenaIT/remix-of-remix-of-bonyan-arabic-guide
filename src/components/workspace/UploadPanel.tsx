import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ClientOnly } from '@tanstack/react-router';
import { Link } from '@tanstack/react-router';
import { Upload, FileText, Loader2, Eye, CheckCircle2, Wrench, Download, BookOpen } from 'lucide-react';
import { RegulatoryResultCard, ResultReferenceButton } from './RegulatoryResultCard';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { BlueprintPdfDialog } from './BlueprintPdfDialog';
import { cn } from '@/lib/utils';
import type { SourceReference } from '@/lib/workspace-data';
import type { RegulatoryEngineResult } from '@/lib/regulatory-engine';
import { blueprintSample, blueprintDocuments, blueprintReferences, evaluateFinding, formatArea, formatPercent, isPreparedSample, type BlueprintFindingId, type BlueprintScene, type BlueprintVersion } from '@/lib/blueprint-sample';

type Phase = 'idle' | 'checking' | 'ready' | 'analyzing' | 'analyzed' | 'fixing' | 'fixed';
const ANALYSIS_MS = 2200, FIX_MS = 1400;
const PdfCanvas = lazy(() => import('./PdfCanvas'));

export function UploadPanel({ onAnalysis, onSource, onBlueprint, engineResult = null }: { active: boolean; onAnalysis?: (supported: boolean) => void; onSource?: (ref: SourceReference) => void; onBlueprint?: (scene: BlueprintScene | null) => void; engineResult?: RegulatoryEngineResult | null }) {
  const [file, setFile] = useState<File | null>(null), [url, setUrl] = useState<string | null>(null), [name, setName] = useState<string | null>(null);
  const [sample, setSample] = useState(false), [phase, setPhase] = useState<Phase>('idle');
  const [isolate, setIsolate] = useState<number | null>(null), [roof, setRoof] = useState(true);
  const [version, setVersion] = useState<BlueprintVersion>('before'), [highlight, setHighlight] = useState<BlueprintFindingId | null>(null), [viewing, setViewing] = useState(false);
  const input = useRef<HTMLInputElement>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null), token = useRef(0);
  const analysis = useRef(onAnalysis); analysis.current = onAnalysis;
  const blueprint = useRef(onBlueprint); blueprint.current = onBlueprint;
  const clearTimer = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  useEffect(() => () => clearTimer(), []);
  useEffect(() => { if (!file) { setUrl(null); return; } const objectUrl = URL.createObjectURL(file); setUrl(objectUrl); return () => URL.revokeObjectURL(objectUrl); }, [file]);
  const reviewed = sample && (phase === 'analyzed' || phase === 'fixing' || phase === 'fixed');
  const modelled = sample && phase !== 'idle' && phase !== 'checking';
  useEffect(() => { blueprint.current?.(modelled ? { version, highlight, isolate, roof } : null); }, [modelled, version, highlight, isolate, roof]);
  useEffect(() => () => blueprint.current?.(null), []);

  const reset = () => { clearTimer(); token.current++; setFile(null); setName(null); setSample(false); setPhase('idle'); setVersion('before'); setHighlight(null); setIsolate(null); setRoof(true); setViewing(false); if (input.current) input.current.value = ''; };
  const upload = async (selected: File) => {
    reset(); const id = token.current;
    setFile(selected); setName(selected.name); setPhase('checking');
    const recognized = selected.type === 'application/pdf' || selected.name.toLowerCase().endsWith('.pdf') ? await isPreparedSample(selected).catch(() => false) : false;
    if (id !== token.current) return; // the document changed while hashing
    setSample(recognized); setPhase('ready');
    if (recognized) analyze(); else analysis.current?.(false);
  };
  const analyze = () => { clearTimer(); setPhase('analyzing'); timer.current = setTimeout(() => { setPhase('analyzed'); analysis.current?.(true); }, ANALYSIS_MS); };
  const fix = () => { clearTimer(); setPhase('fixing'); setHighlight(null); setIsolate(null); setRoof(true); timer.current = setTimeout(() => { setPhase('fixed'); setVersion('after'); }, FIX_MS); };
  const select = (id: BlueprintFindingId | null) => { setHighlight(id); if (id) { setIsolate(null); setRoof(true); } };
  const levelCount = blueprintSample.versions[version].enclosedLevels;
  useEffect(() => { if (isolate != null && isolate >= levelCount) setIsolate(null); }, [isolate, levelCount]);
  const fixed = phase === 'fixed';
  const docUrl = sample ? (version === 'after' && fixed ? blueprintDocuments.after.url : (file ? url : blueprintDocuments.before.url)) : url;

  return <section className="glass shrink-0 rounded-2xl p-2.5">
    <div className="mb-2 flex items-center justify-between gap-2 text-sm font-semibold"><span>تحليل المخطط الهندسي</span><span className="text-[10px] font-normal text-ivory/50">PDF · PNG · JPG</span></div>
    {engineResult?.solution.available && engineResult.parcel.number === '104' && (
      <div className="mb-2 rounded-lg border border-olive/30 bg-olive/10 px-2.5 py-1.5 text-[10px] leading-relaxed text-ivory/85">
        <strong className="text-sand">مرجعية الفحص الموحّدة (قطعة 104): </strong>
        تغطية ≤ {Math.round(engineResult.solution.maxCoverageRatio * 100)}% · ارتفاع ≤ {engineResult.solution.recommendedHeightM} م · فناء ≥ {engineResult.solution.courtyardMinArea} م² · تطبق جميع الأكواد الإلزامية مجتمعة دون استثناء.
      </div>
    )}
    <input ref={input} type="file" aria-label="رفع المخطط" accept=".pdf,.png,.jpg,.jpeg" className="hidden" onChange={e => { const selected = e.target.files?.[0]; if (selected) void upload(selected); }} />
    {phase === 'idle' ? <div onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const selected = e.dataTransfer.files[0]; if (selected) void upload(selected); }} className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-ivory/25 p-3 text-xs text-ivory/70">
      <p className="w-full leading-relaxed text-ivory/80">ارفع مخططك لعرضه ثلاثي الأبعاد وفحص مطابقته للاشتراطات.</p>
      <Button variant="ghost" className="h-auto flex-1 whitespace-normal p-0 text-xs hover:bg-transparent hover:text-sand" onClick={() => input.current?.click()}><Upload className="text-sand" />اسحب الملف هنا أو اضغط للرفع</Button>
    </div> : <div className="space-y-2 text-xs">
      <div className="flex gap-2 rounded-lg bg-ivory/5 p-2"><FileText className="h-4 w-4 shrink-0 text-sand" /><span className="min-w-0 flex-1 truncate">{name}</span><Button variant="ghost" className="h-auto p-0 text-xs text-ivory/50" onClick={reset}>تغيير</Button></div>
      {phase === 'checking' ? <div role="status" className="flex gap-2 text-sand"><Loader2 className="h-4 w-4 animate-spin" />جارٍ قراءة الملف…</div>
      : !sample ? <div className="flex flex-wrap items-center gap-2"><span className="leading-relaxed text-ivory/60">معاينة فقط: المحاكاة الحالية تدعم المخطط النموذجي المُعدّ (bunyan-blueprint-before.pdf) ولا تحلل محتوى الملفات الأخرى.</span><Button variant="ghost" size="sm" onClick={() => setViewing(true)} className="h-auto p-1 text-sand"><Eye />معاينة الملف</Button></div>
      : <div className="space-y-2">
        <div className="flex flex-wrap gap-2"><Button variant="ghost" size="sm" onClick={() => setViewing(true)} className="h-auto p-1 text-sand"><Eye />عرض المخطط ({fixed && version === 'after' ? 'REV B' : 'REV A'})</Button>
</div>
        {docUrl && <button type="button" onClick={() => setViewing(true)} aria-label="معاينة المخطط المرفوع" className="block w-full overflow-hidden rounded-md border border-ivory/10 bg-ivory"><ClientOnly fallback={<div className="aspect-[3/2]" />}><Suspense fallback={<div className="aspect-[3/2]" />}><PdfCanvas url={docUrl} page={1} zoom={1} width={300} onLoad={() => {}} /></Suspense></ClientOnly></button>}
        <div className="space-y-1 rounded-lg bg-ivory/5 p-2">
          <div className="text-[11px] text-ivory/60">النموذج ثلاثي الأبعاد ({blueprintSample.versions[version].rev}) — عزل الأدوار لرؤية الجدران والغرف</div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="عرض الأدوار">{[null, ...Array.from({ length: levelCount }, (_, i) => i)].map(l => <Button key={String(l)} variant="ghost" size="sm" aria-pressed={isolate === l} onClick={() => setIsolate(l)} className={cn('h-6 px-2 text-[11px]', isolate === l ? 'bg-olive text-ivory' : 'bg-ivory/10')}>{l == null ? 'كامل' : ['الأرضي', 'الأول', 'الثاني'][l]}</Button>)}
            <label className="ms-auto flex items-center gap-1 text-[11px]"><input type="checkbox" checked={roof} disabled={isolate != null} onChange={e => setRoof(e.target.checked)} />السقف</label></div>
        </div>
        {phase === 'analyzing' && <div role="status" className="flex gap-2 text-sand"><Loader2 className="h-4 w-4 animate-spin" />جارٍ محاكاة فحص المخطط…</div>}
        {reviewed && <>
          {fixed && <div className="flex gap-1" role="group" aria-label="نسخة المخطط">{(['before', 'after'] as const).map(v => <Button key={v} variant="ghost" size="sm" onClick={() => setVersion(v)} className={cn('h-7 flex-1 text-xs', version === v ? 'bg-olive text-ivory' : 'bg-ivory/10')}>{v === 'before' ? 'قبل الإصلاح' : 'بعد الإصلاح'}</Button>)}</div>}
          <ul className="max-h-64 space-y-2 overflow-y-auto pe-1">{blueprintSample.findings.map(f => {
            const id = f.id as BlueprintFindingId, r = evaluateFinding(id, 'before'), selected = highlight === id;
            return <li key={id}><RegulatoryResultCard title={`${id} · ${f.title}`} tone={fixed ? 'ok' : 'bad'} status={fixed ? 'عولجت في REV B' : 'مخالفة'} selected={selected} disabled={phase !== 'analyzed'} onSelect={() => select(selected ? null : id)} references={<ResultReferenceButton onClick={() => onSource?.(blueprintReferences[id])}><BookOpen />عرض المرجع</ResultReferenceButton>}>
              {'assumption' in f && f.assumption && <p className="mt-1 text-[11px] text-warn">{f.assumption}</p>}
              <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-[11px]">
                <dt className="text-ivory/55">الحالي</dt><dd>{formatArea(r.current)} م² / {formatPercent(r.ratio)}</dd>
                <dt className="text-ivory/55">الحد</dt><dd>{f.limitLabel} · {f.clause}</dd>
                <dt className="text-ivory/55">الحساب</dt><dd dir="ltr" className="text-right">{formatArea(r.current)} ÷ {formatArea(r.base)} × 100 = {formatPercent(r.ratio)} · المسموح {+r.allowed.toFixed(3)} م² · الزيادة {+r.excess.toFixed(3)} م²</dd>
              </dl>
              <p className="mt-1 text-[11px] text-ivory/75">{f.explanation}</p>
              <p className="mt-1 text-[11px]"><span className="text-olive">التصحيح المختار: </span>{f.correction}</p>
            </RegulatoryResultCard></li>;
          })}</ul>
          <p className="text-[10px] leading-relaxed text-ivory/55">يبقى تعارض نسبة 70% و75% بين مصادر القطعة 725 قيد مراجعة المختص، ولا تعني معالجة هذين البندين اكتمال المراجعة التنظيمية أو الهندسية.</p>
          {phase === 'analyzed' && <Button onClick={fix} className="h-auto w-full bg-olive py-1.5 text-xs hover:bg-olive/80"><Wrench />إصلاح المخالفات</Button>}
          {phase === 'fixing' && <div role="status" className="flex gap-2 text-sand"><Loader2 className="h-4 w-4 animate-spin" />جارٍ تطبيق التصحيح…</div>}
          {fixed && <div role="status" className="flex gap-2 rounded-md bg-ok/15 px-2 py-1 text-[11px] text-ok"><CheckCircle2 className="h-3.5 w-3.5 shrink-0" />تمت معالجة المخالفات المحددة في هذا الفحص — تبقى المراجعة الهندسية وانطباق الأنظمة الخاصة بالموقع قيد التحقق.</div>}
          {fixed ? <Button asChild variant="ghost" className="h-auto w-full bg-ivory/10 py-1.5 text-xs text-sand"><a href={blueprintDocuments.after.url} download={blueprintDocuments.after.filename}><Download />تصدير المخطط المعدّل</a></Button> : <Button disabled variant="ghost" className="h-auto w-full bg-ivory/5 py-1.5 text-xs"><Download />تصدير المخطط المعدّل</Button>}
        </>}
      </div>}
      <div className="flex justify-between gap-2 text-[11px]"><Link to="/corrections" className="text-sand">التعديلات والمقارنة</Link><Link to="/design-generator" className="text-sand">توليد مخطط مبدئي</Link></div>
    </div>}
    {sample && docUrl ? <BlueprintPdfDialog open={viewing} onOpenChange={setViewing} url={docUrl} title={fixed && version === 'after' ? blueprintDocuments.after.filename : (name ?? '')} version={fixed ? version : 'before'} onVersion={setVersion} canCompare={fixed} />
    : <Dialog open={viewing} onOpenChange={setViewing}><DialogContent className="glass flex h-[85dvh] max-w-[94vw] flex-col overflow-hidden bg-forest p-4 text-ivory sm:max-w-[94vw]"><DialogTitle className="pr-8 text-sm">{name}</DialogTitle><div className="min-h-0 flex-1 overflow-auto">
      {file && url && file.type.startsWith('image/') ? <img src={url} alt={name ?? 'المخطط المرفوع'} className="h-full w-full object-contain" /> : file && url && file.type === 'application/pdf' ? <iframe src={url} title="المخطط المرفوع" className="h-full w-full" /> : <p className="p-4 text-warn">معاينة هذا النوع غير متاحة؛ DWG تكامل مستقبلي.</p>}
    </div></DialogContent></Dialog>}
  </section>;
}
