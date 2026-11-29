import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { parcel } from '@/lib/workspace-data';
import { sportsBoulevardWadiHanifaParcel, verifiedLocation, type MapLocation } from '@/lib/map-locations';
import { regulatoryGisLayers, toLeafletLatLngs } from '@/lib/gis-spatial';

// Exact supplied Al Narjis parcel; the selection is a scripted demonstration.
const PARCEL_CENTER: [number, number] = [parcel.center[0] ?? 0, parcel.center[1] ?? 0];
const RIYADH_CITY_CENTER: [number, number] = [24.765, 46.655];
const polygon: [number, number][] = parcel.coordinates.map(([lng = 0, lat = 0]) => [lat, lng]);
const sbWhPolygon: [number, number][] = sportsBoulevardWadiHanifaParcel.coordinates.map(([lng = 0, lat = 0]) => [lat, lng]);

export default function ParcelMap({
  onSelect,
  onUnsupported,
  target,
  visibleLayerIds = regulatoryGisLayers.map(l => l.id),
  intersectingLayerIds = [],
  focusedLayerId = null,
  hasSelection = false,
  cityViewCommand = 0,
}: {
  onSelect: (location: MapLocation) => void;
  onUnsupported: () => void;
  target: { location: MapLocation; id: number } | null;
  visibleLayerIds?: string[];
  intersectingLayerIds?: string[];
  focusedLayerId?: string | null;
  hasSelection?: boolean;
  cityViewCommand?: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const select = useRef(onSelect);
  const unsupported = useRef(onUnsupported);
  const navigate = useRef<((location: MapLocation) => void) | null>(null);
  const layerGroups = useRef<Map<string, { group: L.LayerGroup; polygons: L.Polygon[]; color: string; baseFill: number; minZoom: number; shortName: string }>>(new Map());
  const syncLayersRef = useRef<(() => void) | null>(null);
  select.current = onSelect;
  unsupported.current = onUnsupported;

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true }).setView(RIYADH_CITY_CENTER, 11);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 20, maxNativeZoom: 19, attribution: "Esri" }).addTo(m);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}", { maxZoom: 20, maxNativeZoom: 19, opacity: 0.7 }).addTo(m);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 20, maxNativeZoom: 19 }).addTo(m);
    L.control.zoom({ position: "bottomleft" }).addTo(m);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(m);

    // Independent semi-transparent regulatory GIS layers (Polygon & MultiPolygon)
    const overlayPane = m.createPane('regulatory-overlays');
    overlayPane.style.zIndex = '350';
    const groups = new Map<string, { group: L.LayerGroup; polygons: L.Polygon[]; color: string; baseFill: number; minZoom: number; shortName: string }>();
    for (const layer of regulatoryGisLayers) {
      const group = L.layerGroup();
      const polys: L.Polygon[] = [];
      const multiLatLngs = toLeafletLatLngs(layer.geometry);
      for (const polyRings of multiLatLngs) {
        const p = L.polygon(polyRings, {
          pane: 'regulatory-overlays',
          color: layer.color,
          weight: 1.4,
          opacity: 0.72,
          fillColor: layer.color,
          fillOpacity: layer.fillOpacity,
          dashArray: layer.id === 'riyadh-municipal-zone' ? '6 6' : undefined,
          interactive: true,
          bubblingMouseEvents: true,
        });
        p.bindTooltip(`${layer.shortName} · ${layer.verificationStatus}`, { sticky: true, direction: 'top', className: 'parcel-tip' });
        p.addTo(group);
        polys.push(p);
      }
      group.addTo(m);
      groups.set(layer.id, { group, polygons: polys, color: layer.color, baseFill: layer.fillOpacity, minZoom: layer.minZoom, shortName: layer.shortName });
    }
    layerGroups.current = groups;

    const styles = getComputedStyle(document.documentElement);
    const red = styles.getPropertyValue('--parcel-highlight').trim();
    const olive = styles.getPropertyValue('--olive').trim() || '#6f8760';
    const shape = L.polygon(polygon, { color: red, weight: 4, opacity: 0, fillColor: red, fillOpacity: 0, bubblingMouseEvents: false }).addTo(m);
    const sbWhMarker = L.circleMarker(sportsBoulevardWadiHanifaParcel.center, {
      radius: 7,
      color: '#f5f2eb',
      weight: 2,
      fillColor: olive,
      fillOpacity: 0.9,
      bubblingMouseEvents: false,
    }).addTo(m);
    sbWhMarker.bindTooltip('قطعة 104 — تقاطع المسار الرياضي × وادي حنيفة (تجريبي)', { direction: 'top', className: 'parcel-tip' });
    const sbWhShape = L.polygon(sbWhPolygon, { color: olive, weight: 2, opacity: 0.85, fillColor: olive, fillOpacity: 0.22, bubblingMouseEvents: false }).addTo(m);
    const narjisMarker = L.circleMarker(PARCEL_CENTER, {
      radius: 6,
      color: '#f5f2eb',
      weight: 2,
      fillColor: red,
      fillOpacity: 0.88,
      bubblingMouseEvents: false,
    }).addTo(m);
    narjisMarker.bindTooltip('قطعة 725 — حي النرجس (موثقة)', { direction: 'top', className: 'parcel-tip' });

    const focus = () => {
      m.invalidateSize();
      const width = m.getSize().x, height = m.getSize().y;
      const left = width >= 1024 ? 352 : width >= 700 ? 280 : 16;
      const right = width >= 700 ? 412 : 16;
      m.flyToBounds(shape.getBounds(), { paddingTopLeft: [left + 12, 110], paddingBottomRight: [right + 12, width < 700 ? height * 0.66 : 24], maxZoom: 18, duration: 1.1 });
    };
    const chooseLocation = (location: MapLocation) => {
      shape.setLatLngs(location.coordinates.map(([lng = 0, lat = 0]) => [lat, lng] as [number, number]));
      shape.setStyle({ opacity: 1, fillOpacity: .18 });
      shape.unbindTooltip();
      shape.bindTooltip(`قطعة رقم ${location.number} — ${location.area} م²${location.verified ? '' : ' · بيانات تجريبية للعرض'}`, { permanent: true, direction: 'center', className: 'parcel-tip', interactive: true });
      shape.getElement()?.setAttribute('aria-label', `عرض بيانات القطعة ${location.number}`);
      focus();
    };
    navigate.current = chooseLocation;
    let shownLocation = verifiedLocation;
    navigate.current = location => { shownLocation = location; chooseLocation(location); };
    const choose = () => { chooseLocation(shownLocation); select.current(shownLocation); };
    shape.on('click', choose);
    const chooseSbWh = () => { shownLocation = sportsBoulevardWadiHanifaParcel; chooseLocation(sportsBoulevardWadiHanifaParcel); select.current(sportsBoulevardWadiHanifaParcel); };
    const chooseNarjis = () => { shownLocation = verifiedLocation; chooseLocation(verifiedLocation); select.current(verifiedLocation); };
    sbWhMarker.on('click', chooseSbWh);
    sbWhShape.on('click', chooseSbWh);
    narjisMarker.on('click', chooseNarjis);
    m.on('zoomend', () => syncLayersRef.current?.());
    m.on('click', () => unsupported.current());
    const observer = new ResizeObserver(() => m.invalidateSize({ pan: false }));
    observer.observe(el.current);
    const node = shape.getElement();
    if (node) {
      node.setAttribute('role', 'button'); node.setAttribute('tabindex', '0'); node.setAttribute('aria-label', 'عرض بيانات القطعة 725');
      node.addEventListener('keydown', (event: Event) => { if ((event as KeyboardEvent).key === 'Enter') choose(); });
    }
    map.current = m;
    return () => { observer.disconnect(); m.remove(); map.current = null; navigate.current = null; layerGroups.current.clear(); };
  }, []);

  useEffect(() => {
    const sync = () => {
      const m = map.current;
      if (!m) return;
      const zoom = m.getZoom();
      const visibleSet = new Set(visibleLayerIds);
      const hitSet = new Set(intersectingLayerIds);
      for (const [id, entry] of layerGroups.current) {
        const show = visibleSet.has(id) && zoom >= entry.minZoom - (focusedLayerId === id ? 4 : 0);
        if (show && !m.hasLayer(entry.group)) entry.group.addTo(m);
        if (!show && m.hasLayer(entry.group)) m.removeLayer(entry.group);
        if (!show) continue;

        const isFocused = focusedLayerId === id;
        const isIntersecting = hitSet.has(id);
        const dimmed = focusedLayerId ? !isFocused : hasSelection && hitSet.size > 0 && !isIntersecting;
        const zoomBoost = zoom >= 14 ? 0.03 : 0;
        const fillOpacity = isFocused
          ? Math.min(0.24, entry.baseFill + 0.08)
          : dimmed
            ? 0.03
            : isIntersecting && hasSelection
              ? Math.min(0.2, entry.baseFill + 0.04)
              : Math.min(0.18, entry.baseFill + zoomBoost);
        const weight = isFocused ? 2.6 : isIntersecting && hasSelection ? 2 : zoom >= 13 ? 1.5 : 1.1;
        const opacity = isFocused ? 0.95 : dimmed ? 0.22 : 0.72;
        for (const poly of entry.polygons) {
          poly.setStyle({ fillOpacity, weight, opacity });
        }
      }
    };
    syncLayersRef.current = sync;
    sync();
  }, [visibleLayerIds, intersectingLayerIds, focusedLayerId, hasSelection]);

  useEffect(() => {
    if (!cityViewCommand || !map.current) return;
    map.current.flyTo(RIYADH_CITY_CENTER, 11, { duration: 1.0 });
  }, [cityViewCommand]);

  useEffect(() => { if (target) navigate.current?.(target.location); }, [target]);

  return <div ref={el} className="absolute inset-0 z-0" />;
}
