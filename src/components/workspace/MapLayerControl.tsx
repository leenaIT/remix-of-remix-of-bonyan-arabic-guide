import { useEffect, useState } from 'react';
import { Layers, ChevronUp, ChevronDown, Compass, Sparkles, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  regulatoryGisColorNotice,
  regulatoryGisLayers,
  regulatoryGisNotice,
  type RegulatoryGisLayer,
  type SpatialAnalysisSummary,
} from '@/lib/gis-spatial';
import { sportsBoulevardWadiHanifaParcel, verifiedLocation, type MapLocation } from '@/lib/map-locations';

export function MapLayerControl({
  visibleLayerIds,
  onToggleLayer,
  onSetAllLayers,
  spatial,
  focusedLayerId,
  onFocusLayer,
  onInspectLayer,
  onSelectLocation,
  onResetCityView,
}: {
  visibleLayerIds: string[];
  onToggleLayer: (id: string) => void;
  onSetAllLayers: (ids: string[]) => void;
  spatial: SpatialAnalysisSummary | null;
  focusedLayerId: string | null;
  onFocusLayer: (id: string | null) => void;
  onInspectLayer: (layer: RegulatoryGisLayer) => void;
  onSelectLocation: (loc: MapLocation) => void;
  onResetCityView: () => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (window.innerWidth >= 1024) setOpen(true);
  }, []);
  const hitMap = new Map((spatial?.intersections ?? []).map(i => [i.layer.id, i.overlapPercent]));
  const allVisible = visibleLayerIds.length === regulatoryGisLayers.length;

  return (
    <div className="pointer-events-auto absolute bottom-3 left-1/2 z-10 w-[min(460px,calc(100%-2rem))] -translate-x-1/2 max-[699px]:bottom-auto max-[699px]:left-4 max-[699px]:top-[108px] max-[699px]:w-[calc(100%-2rem)] max-[699px]:translate-x-0">
      {open && (
        <div className="glass mb-2 rounded-2xl p-2.5 text-xs text-ivory shadow-lg" role="region" aria-label="دليل الألوان والطبقات التنظيمية">
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-ivory/10 pb-1.5">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="text-[11.5px] font-semibold">دليل الألوان والطبقات التنظيمية (GIS)</span>
              <span className="rounded-full bg-warn/20 px-1.5 py-0.5 text-[9.5px] text-warn">{regulatoryGisNotice}</span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onSetAllLayers(allVisible ? [] : regulatoryGisLayers.map(l => l.id))}
              className="h-6 shrink-0 bg-ivory/10 px-2 text-[10px] text-ivory hover:bg-ivory/20"
            >
              {allVisible ? <><EyeOff className="h-3 w-3" />إخفاء الكل</> : <><Eye className="h-3 w-3" />إظهار الكل</>}
            </Button>
          </div>
          <ul className="grid grid-cols-2 gap-1.5 max-sm:grid-cols-1">
            {regulatoryGisLayers.map(layer => {
              const visible = visibleLayerIds.includes(layer.id);
              const overlap = hitMap.get(layer.id);
              const focused = focusedLayerId === layer.id;
              return (
                <li key={layer.id} className={cn('flex items-center gap-1.5 rounded-lg border px-2 py-1 transition-colors', focused ? 'border-ivory/45 bg-ivory/15' : 'border-transparent bg-ivory/5')}>
                  <input
                    type="checkbox"
                    aria-label={`إظهار طبقة ${layer.shortName}`}
                    checked={visible}
                    onChange={() => onToggleLayer(layer.id)}
                    className="h-3.5 w-3.5 shrink-0 accent-olive"
                  />
                  <span
                    className="h-3 w-3 shrink-0 rounded-[3px] border-2"
                    style={{ backgroundColor: `${layer.color}66`, borderColor: layer.color }}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (focused) {
                        onFocusLayer(null);
                      } else {
                        if (!visible) onToggleLayer(layer.id);
                        onInspectLayer(layer);
                      }
                    }}
                    className={cn('min-w-0 flex-1 text-right hover:text-sand', !visible && 'opacity-50')}
                  >
                    <div className="truncate text-[11px] font-medium leading-tight">{layer.shortName}</div>
                  </button>
                  {overlap != null && (
                    <span className="shrink-0 rounded-full bg-olive/30 px-1.5 py-0.5 text-[9.5px] font-semibold text-sand">
                      {overlap}%
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-1.5 text-[9.5px] leading-relaxed text-ivory/55">{regulatoryGisColorNotice}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5 border-t border-ivory/10 pt-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 flex-1 bg-olive/25 px-2 text-[11px] text-ivory hover:bg-olive/45"
              onClick={() => { onSelectLocation(sportsBoulevardWadiHanifaParcel); setOpen(false); }}
            >
              <Sparkles className="h-3 w-3" />تقاطع المسار × وادي حنيفة
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 bg-ivory/10 px-2 text-[11px] text-ivory/85 hover:bg-ivory/20"
              onClick={() => { onSelectLocation(verifiedLocation); setOpen(false); }}
            >
              قطعة 725
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 bg-ivory/10 px-2 text-[11px] text-ivory/85 hover:bg-ivory/20"
              onClick={() => { onFocusLayer(null); onResetCityView(); }}
              title="عرض كامل مدينة الرياض"
            >
              <Compass className="h-3 w-3" />الرياض
            </Button>
          </div>
        </div>
      )}
      <div className="flex items-center justify-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={open}
          onClick={() => setOpen(v => !v)}
          className="glass h-8 rounded-full px-3 text-xs text-ivory hover:bg-forest/90 hover:text-sand"
        >
          <Layers className="h-3.5 w-3.5 text-sand" />
          <span>دليل الألوان والطبقات ({visibleLayerIds.length}/{regulatoryGisLayers.length})</span>
          {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onSelectLocation(sportsBoulevardWadiHanifaParcel)}
          className="glass h-8 rounded-full px-3 text-xs text-sand hover:bg-forest/90 hover:text-ivory max-sm:hidden"
        >
          <Sparkles className="h-3.5 w-3.5" />المسار الرياضي × وادي حنيفة
        </Button>
      </div>
    </div>
  );
}