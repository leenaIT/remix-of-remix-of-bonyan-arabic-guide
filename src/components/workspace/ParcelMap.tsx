import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { parcel } from '@/lib/workspace-data';
import { sportsBoulevardWadiHanifaParcel, verifiedLocation, type MapLocation } from '@/lib/map-locations';
import { findLayersAtPoint, regulatoryGisLayers, toLeafletLatLngs, type RegulatoryGisLayer } from '@/lib/gis-spatial';

// Exact supplied Al Narjis parcel; the selection is a scripted demonstration.
const PARCEL_CENTER: [number, number] = [parcel.center[0] ?? 0, parcel.center[1] ?? 0];
const RIYADH_CITY_CENTER: [number, number] = [24.758, 46.665];
const polygon: [number, number][] = parcel.coordinates.map(([lng = 0, lat = 0]) => [lat, lng]);
const sbWhPolygon: [number, number][] = sportsBoulevardWadiHanifaParcel.coordinates.map(([lng = 0, lat = 0]) => [lat, lng]);

type LayerEntry = {
  group: L.LayerGroup;
  polygons: L.Polygon[];
  labels: { marker: L.Marker; minZoom: number }[];
  color: string;
  baseFill: number;
  minZoom: number;
  shortName: string;
};

function zoneLabelIcon(text: string, color: string) {
  return L.divIcon({
    className: 'gis-zone-label-wrap',
    iconSize: [0, 0],
    html: `<span class="gis-zone-label" style="--gis-label-accent:${color}"><span class="gis-zone-label-dot"></span>${text}</span>`,
  });
}

export default function ParcelMap({
  onSelect,
  onUnsupported,
  onInspectArea,
  target,
  visibleLayerIds = regulatoryGisLayers.map(l => l.id),
  intersectingLayerIds = [],
  focusedLayerId = null,
  hasSelection = false,
  cityViewCommand = 0,
}: {
  onSelect: (location: MapLocation) => void;
  onUnsupported: () => void;
  onInspectArea?: (layers: RegulatoryGisLayer[]) => void;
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
  const inspectArea = useRef(onInspectArea);
  const visibleRef = useRef(visibleLayerIds);
  const navigate = useRef<((location: MapLocation) => void) | null>(null);
  const layerGroups = useRef<Map<string, LayerEntry>>(new Map());
  const syncLayersRef = useRef<(() => void) | null>(null);
  select.current = onSelect;
  unsupported.current = onUnsupported;
  inspectArea.current = onInspectArea;
  visibleRef.current = visibleLayerIds;

  useEffect(() => {
    if (!el.current || map.current) return;
    const isCompactPhone = window.innerWidth < 700;
    const initialCenter: [number, number] = isCompactPhone ? [24.54, 46.65] : RIYADH_CITY_CENTER;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true }).setView(initialCenter, isCompactPhone ? 11 : 12);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 20, maxNativeZoom: 19, attribution: "Esri" }).addTo(m);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}", { maxZoom: 20, maxNativeZoom: 19, opacity: 0.65 }).addTo(m);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 20, maxNativeZoom: 19, opacity: 0.85 }).addTo(m);
    L.control.zoom({ position: "bottomleft" }).addTo(m);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(m);

    const styles = getComputedStyle(document.documentElement);
    const overlayPane = m.createPane('regulatory-overlays');
    overlayPane.style.zIndex = '350';
    const labelPane = m.createPane('regulatory-labels');
    labelPane.style.zIndex = '380';
    labelPane.style.pointerEvents = 'none';
    const parcelPane = m.createPane('selected-parcel');
    parcelPane.style.zIndex = '460';

    const groups = new Map<string, LayerEntry>();
    for (const layer of regulatoryGisLayers) {
      const resolvedColor = styles.getPropertyValue(layer.colorToken).trim() || layer.color;
      const group = L.layerGroup();
      const polys: L.Polygon[] = [];
      const labels: { marker: L.Marker; minZoom: number }[] = [];
      const multiLatLngs = toLeafletLatLngs(layer.geometry);
      for (const polyRings of multiLatLngs) {
        const p = L.polygon(polyRings, {
          pane: 'regulatory-overlays',
          color: resolvedColor,
          weight: 1.6,
          opacity: 0.9,
          fillColor: resolvedColor,
          fillOpacity: layer.fillOpacity,
          interactive: true,
          bubblingMouseEvents: true,
        });
        p.bindTooltip(`${layer.shortName} · اضغط لعرض التفاصيل`, { sticky: true, direction: 'top', className: 'parcel-tip' });
        p.on('click', (e: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          const detected = findLayersAtPoint([e.latlng.lng, e.latlng.lat], visibleRef.current);
          const hits = detected.some(item => item.id === layer.id) ? detected : [layer, ...detected];
          inspectArea.current?.(hits);
        });
        p.addTo(group);
        polys.push(p);
      }
      for (const anchor of layer.labelAnchors) {
        const marker = L.marker(anchor.position, {
          pane: 'regulatory-labels',
          icon: zoneLabelIcon(anchor.label, resolvedColor),
          interactive: false,
          keyboard: false,
        });
        labels.push({ marker, minZoom: anchor.minZoom });
      }
      group.addTo(m);
      groups.set(layer.id, { group, polygons: polys, labels, color: resolvedColor, baseFill: layer.fillOpacity, minZoom: layer.minZoom, shortName: layer.shortName });
    }
    layerGroups.current = groups;

    const red = styles.getPropertyValue('--parcel-highlight').trim();
    const ivory = styles.getPropertyValue('--parcel-label-text').trim() || '#ffffff';
    const sbOrange = styles.getPropertyValue('--gis-sports-boulevard').trim() || '#f97316';
    const halo = L.polygon(polygon, { pane: 'selected-parcel', color: ivory, weight: 7.5, opacity: 0, fillOpacity: 0, interactive: false }).addTo(m);
    const shape = L.polygon(polygon, { pane: 'selected-parcel', color: red, weight: 3.5, opacity: 0, fillColor: red, fillOpacity: 0, bubblingMouseEvents: false }).addTo(m);
    const sbWhMarker = L.circleMarker(sportsBoulevardWadiHanifaParcel.center, {
      pane: 'selected-parcel',
      radius: 7,
      color: ivory,
      weight: 2.5,
      fillColor: sbOrange,
      fillOpacity: 0.95,
      bubblingMouseEvents: false,
    }).addTo(m);
    sbWhMarker.bindTooltip('قطعة 104 — تقاطع المسار الرياضي × وادي حنيفة (تجريبي)', { direction: 'top', className: 'parcel-tip' });
    const sbWhShape = L.polygon(sbWhPolygon, { pane: 'selected-parcel', color: ivory, weight: 2.5, opacity: 0.9, fillColor: sbOrange, fillOpacity: 0.25, bubblingMouseEvents: false }).addTo(m);
    const narjisMarker = L.circleMarker(PARCEL_CENTER, {
      pane: 'selected-parcel',
      radius: 6,
      color: ivory,
      weight: 2.5,
      fillColor: red,
      fillOpacity: 0.92,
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
      const latLngs = location.coordinates.map(([lng = 0, lat = 0]) => [lat, lng] as [number, number]);
      halo.setLatLngs(latLngs);
      halo.setStyle({ opacity: 0.95 });
      shape.setLatLngs(latLngs);
      shape.setStyle({ opacity: 1, fillOpacity: 0.24 });
      shape.unbindTooltip();
      shape.bindTooltip(`قطعة رقم ${location.number} — ${location.area} م²${location.verified ? '' : ' · بيانات تجريبية للعرض'}`, { permanent: true, direction: 'center', className: 'parcel-tip', interactive: true });
      shape.getElement()?.setAttribute('aria-label', `عرض بيانات القطعة ${location.number}`);
      focus();
    };
    navigate.current = chooseLocation;
    let shownLocation = verifiedLocation;
    navigate.current = location => { shownLocation = location; chooseLocation(location); };
    const choose = (e?: L.LeafletMouseEvent) => { if (e) L.DomEvent.stopPropagation(e); chooseLocation(shownLocation); select.current(shownLocation); };
    shape.on('click', choose);
    const chooseSbWh = (e: L.LeafletMouseEvent) => { L.DomEvent.stopPropagation(e); shownLocation = sportsBoulevardWadiHanifaParcel; chooseLocation(sportsBoulevardWadiHanifaParcel); select.current(sportsBoulevardWadiHanifaParcel); };
    const chooseNarjis = (e: L.LeafletMouseEvent) => { L.DomEvent.stopPropagation(e); shownLocation = verifiedLocation; chooseLocation(verifiedLocation); select.current(verifiedLocation); };
    sbWhMarker.on('click', chooseSbWh);
    sbWhShape.on('click', chooseSbWh);
    narjisMarker.on('click', chooseNarjis);
    m.on('zoomend', () => syncLayersRef.current?.());
    m.on('click', (e: L.LeafletMouseEvent) => {
      const hits = findLayersAtPoint([e.latlng.lng, e.latlng.lat], visibleRef.current);
      if (hits.length > 0 && inspectArea.current) {
        inspectArea.current(hits);
      } else {
        inspectArea.current?.([]);
        unsupported.current();
      }
    });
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
        for (const item of entry.labels) {
          const showLabel = show && zoom >= item.minZoom;
          if (showLabel && !m.hasLayer(item.marker)) item.marker.addTo(m);
          if (!showLabel && m.hasLayer(item.marker)) m.removeLayer(item.marker);
        }
        if (!show) continue;

        const isFocused = focusedLayerId === id;
        const isIntersecting = hitSet.has(id);
        const dimmed = focusedLayerId ? !isFocused : hasSelection && hitSet.size > 0 && !isIntersecting;
        const fillOpacity = isFocused
          ? Math.min(0.42, entry.baseFill + 0.06)
          : dimmed
            ? Math.max(0.2, entry.baseFill - 0.08)
            : isIntersecting && hasSelection
              ? Math.min(0.4, entry.baseFill + 0.04)
              : entry.baseFill;
        const weight = isFocused ? 2.6 : isIntersecting && hasSelection ? 2.1 : zoom >= 13 ? 1.8 : 1.5;
        const opacity = isFocused ? 1 : dimmed ? 0.65 : 0.92;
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
