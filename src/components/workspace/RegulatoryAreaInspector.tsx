import { BookOpen, ExternalLink, Layers, ShieldAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { RegulatoryGisLayer } from '@/lib/gis-spatial';
import type { SourceReference } from '@/lib/workspace-data';

export function RegulatoryAreaInspector({
  layers,
  activeLayerId,
  onSelectLayer,
  onOpenSource,
  onClose,
}: {
  layers: RegulatoryGisLayer[];
  activeLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onOpenSource: (source: SourceReference) => void;
  onClose: () => void;
}) {
  if (!layers.length) return null;
  const active = layers.find(l => l.id === activeLayerId) ?? layers[0];
  if (!active) return null;

  return (
    <aside
      aria-label="تفاصيل النطاق التنظيمي المحدد"
      className="glass pointer-events-auto absolute left-1/2 top-20 z-20 max-h-[calc(100dvh-16rem)] w-[min(390px,calc(100%-2rem))] -translate-x-1/2 overflow-y-auto rounded-2xl p-3.5 text-xs text-ivory shadow-xl max-[699px]:top-[108px]"
      style={{ borderTopWidth: '3px', borderTopColor: active.color }}
    >
      <div className="flex items-start justify-between gap-2 border-b border-ivory/10 pb-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="h-3 w-3 shrink-0 rounded-sm border border-ivory/40" style={{ backgroundColor: active.color }} />
            <span className="rounded-full bg-ivory/10 px-2 py-0.5 text-[10px] font-semibold text-ivory">{active.codeBadge}</span>
            <span className="rounded-full bg-warn/20 px-2 py-0.5 text-[10px] text-warn">{active.verificationStatus}</span>
          </div>
          <h3 className="mt-1.5 text-sm font-bold leading-snug">{active.name}</h3>
          <p className="mt-0.5 text-[11px] text-ivory/70">الجهة المصدرة: {active.authority}</p>
        </div>
        <Button type="button" variant="ghost" size="icon" aria-label="إغلاق معاينة النطاق" onClick={onClose} className="h-7 w-7 shrink-0 text-ivory/70 hover:bg-ivory/10 hover:text-ivory">
          <X className="h-4 w-4" />
        </Button>
      </div>

      {layers.length > 1 && (
        <div className="mt-2.5 border-b border-ivory/10 pb-2.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] text-sand">
            <Layers className="h-3 w-3 shrink-0" />
            <span>تداخل {layers.length} نطاقات تنظيمية في هذه النقطة (اختر للمعاينة):</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {layers.map(layer => {
              const isSelected = layer.id === active.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => onSelectLayer(layer.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10.5px] font-medium transition-colors',
                    isSelected ? 'border-ivory/60 bg-ivory/20 text-ivory' : 'border-ivory/15 bg-ivory/5 text-ivory/75 hover:bg-ivory/15',
                  )}
                >
                  <span className="h-2.5 w-2.5 rounded-sm border border-ivory/40" style={{ backgroundColor: layer.color }} />
                  <span>{layer.shortName}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-2.5 space-y-2">
        <div>
          <div className="text-[10.5px] font-semibold text-sand">التصنيف التنظيمي</div>
          <div className="mt-0.5 text-[11.5px] text-ivory/85">{active.category}</div>
        </div>
        <div>
          <div className="text-[10.5px] font-semibold text-sand">الاشتراطات والضوابط المنطبقة</div>
          <ul className="mt-1 list-disc space-y-1 ps-4 text-[11px] leading-relaxed text-ivory/85">
            {active.requirementsSummary.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ivory/10 pt-2.5">
        {active.referenceDocumentId && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 bg-olive/30 px-2.5 text-[11px] text-ivory hover:bg-olive/50"
            onClick={() => onOpenSource({
              documentId: active.referenceDocumentId!,
              page: active.referencePage,
              clause: active.referenceTitle,
              excerpt: active.requirementsSummary.join(' · '),
            })}
          >
            <BookOpen className="h-3.5 w-3.5" />عرض المرجع الرسمي (ص {active.referencePage})
          </Button>
        )}
        <a
          href={active.officialUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-md bg-ivory/10 px-2.5 py-1 text-[11px] text-sand hover:bg-ivory/20"
        >
          <ExternalLink className="h-3 w-3" />بوابة الجهة الرسمية
        </a>
      </div>

      <p className="mt-2 flex items-center gap-1 text-[10px] text-ivory/55">
        <ShieldAlert className="h-3 w-3 shrink-0 text-warn" />
        <span>الحدود المكانية {active.verificationStatus}، وتُعرض الألوان للتمييز البصري فقط.</span>
      </p>
    </aside>
  );
}