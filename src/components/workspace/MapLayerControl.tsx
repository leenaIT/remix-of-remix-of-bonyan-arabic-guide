import { useState } from 'react';
import { Layers, ChevronUp, ChevronDown, Compass, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { regulatoryGisLayers, regulatoryGisNotice, type SpatialAnalysisSummary } from '@/lib/gis-spatial';
import { sportsBoulevardWadiHanifaParcel, verifiedLocation, type MapLocation } from '@/lib/map-locations';

export function MapLayerControl({
  visibleLayerIds,
  onToggleLayer,
  spatial,
  focusedLayerId,
  onFocusLayer,
  onSelectLocation,
  onResetCityView,
}: {
  visibleLayerIds: string[];
  onToggleLayer: (id: string) => void;
  spatial: SpatialAnalysisSummary | null;
  focusedLayerId: string | null;
  onFocusLayer: (id: string | null) => void;
  onSelectLocation: (loc: MapLocation) => void;
  onResetCityView: () => void;
}) {
  const [open, setOpen] = useState(false);
  const hitMap = new Map((spatial?.intersections ?? []).map(i => [i.layer.id, i.overlapPercent]));

  return (
    <div className="pointer-events-auto absolute bottom-4 left-1/2 z-10 w-[min(340px,calc(100%-2rem))] -translate-x-1/2 max-[699px]:bottom-auto max-[699px]:left-4 max-[699px]:top-[108px] max-[699px]:w-[calc(100%-2rem)] max-[699px]:translate-x-0">
      {open && (
        <div className="glass mb-2 rounded-2xl p-3 text-xs text-ivory shadow-lg">
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-ivory/10 pb-2">
            <span className="font-semibold">طبقات الخريطة التنظيمية (GIS)</span>
            <span className="rounded-full bg-ivory/10 px-2 py-0.5 text-[10px] text-sand">{regulatoryGisNotice}</span>
          </div>
          <ul className="max-h-52 space-y-1.5 overflow-y-auto pe-1">
            {regulatoryGisLayers.map(layer => {
              const visible = visibleLayerIds.includes(layer.id);
              const overlap = hitMap.get(layer.id);
              const focused = focusedLayerId === layer.id;
              return (
                <li key={layer.id} className={cn('flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors', focused ? 'bg-ivory/15' : 'bg-ivory/5')}>
                  <input
                    type="checkbox"
                    aria-label={`إظهار طبقة ${layer.shortName}`}
                    checked={visible}
                    onChange={() => onToggleLayer(layer.id)}
                    className="h-3.5 w-3.5 shrink-0 accent-olive"
                  />
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm border border-ivory/30" style={{ backgroundColor: layer.color }} />
                  <button
                    type="button"
                    onClick={() => onFocusLayer(focused ? null : layer.id)}
                    className="min-w-0 flex-1 text-right hover:text-sand"
                  >
                    <div className="truncate font-medium">{layer.shortName}</div>
                    <div className="truncate text-[10px] text-ivory/55">{layer.category}</div>
                  </button>
                  {overlap != null && (
                    <span className="shrink-0 rounded-full bg-olive/25 px-1.5 py-0.5 text-[10px] text-sand">
                      {overlap}%
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-ivory/10 pt-2">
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
          <span>الطبقات التنظيمية ({visibleLayerIds.length}/{regulatoryGisLayers.length})</span>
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