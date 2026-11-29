import { parcel } from '@/lib/workspace-data';

export type MapLocation = {
  id: string;
  district: string;
  number: string;
  planNumber: string;
  area: number;
  status: string;
  center: [number, number];
  coordinates: number[][];
  verified: boolean;
  regulatoryScenario?: 'narjis-725' | 'sb-wh-overlap' | undefined;
  demoLabel?: string | undefined;
  dimensions?: { width: number; depth: number } | undefined;
  keywords?: string | undefined;
};

// Illustrative mock footprints are navigation examples, never legal parcel boundaries.
function example(id: string, district: string, number: string, planNumber: string, area: number, status: string, center: [number, number]): MapLocation {
  const [lat, lng] = center;
  const coordinates = [[lng - .0001, lat - .00009], [lng + .0001, lat - .00009], [lng + .0001, lat + .00009], [lng - .0001, lat + .00009], [lng - .0001, lat - .00009]];
  return { id, district, number, planNumber, area, status, center, coordinates, verified: false };
}

function rectParcel(center: [number, number], widthM: number, depthM: number): number[][] {
  const [lat, lng] = center;
  const dLng = (widthM / 2) / (111320 * Math.cos(lat * Math.PI / 180));
  const dLat = (depthM / 2) / 111320;
  return [
    [lng - dLng, lat - dLat],
    [lng + dLng, lat - dLat],
    [lng + dLng, lat + dLat],
    [lng - dLng, lat + dLat],
    [lng - dLng, lat - dLat],
  ];
}

export const verifiedLocation: MapLocation = {
  id: 'narjis-725', district: parcel.district, number: parcel.number,
  planNumber: parcel.planNumber, area: parcel.area, status: parcel.status,
  center: [parcel.center[0] ?? 0, parcel.center[1] ?? 0], coordinates: parcel.coordinates, verified: true,
  regulatoryScenario: 'narjis-725',
  keywords: 'النرجس س 111 725',
};

// Demonstration parcel positioned in western Riyadh (Irqah) inside the illustrative overlap of Sports Boulevard & Wadi Hanifa.
export const sportsBoulevardWadiHanifaParcel: MapLocation = {
  id: 'irqah-sb-wh-104',
  district: 'عرقة (تقاطع المسار الرياضي × وادي حنيفة)',
  number: '104',
  planNumber: '3194/ع',
  area: 480,
  status: 'نطاق تداخل تجريبي: المسار الرياضي × وادي حنيفة',
  center: [24.7165, 46.578],
  coordinates: rectParcel([24.7165, 46.578], 20, 24),
  verified: false,
  regulatoryScenario: 'sb-wh-overlap',
  demoLabel: 'بيانات تجريبية لأغراض العرض',
  dimensions: { width: 20, depth: 24 },
  keywords: 'عرقة المسار الرياضي وادي حنيفة تقاطع sports boulevard wadi hanifa 104',
};

export function isAnalyzableLocation(location: MapLocation): boolean {
  return location.verified || location.regulatoryScenario === 'sb-wh-overlap';
}

export const previousProjects = [
  example('malqa-412', 'الملقا', '412', '1358', 375, 'مكتمل', [24.8072, 46.6125]),
  example('yasmin-1098', 'الياسمين', '1098', '1637', 450, 'قيد المراجعة', [24.8238, 46.6419]),
  example('arid-233', 'العارض', '233', '2078', 300, 'مسودة', [24.8703, 46.6193]),
];
export const mapLocations: MapLocation[] = [verifiedLocation, sportsBoulevardWadiHanifaParcel, ...previousProjects];

function normalize(value: string) {
  return value.replace(/[أإآ]/g, 'ا').replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit))).trim().toLowerCase();
}
export function searchLocations(query: string): MapLocation[] {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  return mapLocations.filter(location =>
    tokens.every(token =>
      normalize(`الرياض حي ${location.district} مخطط ${location.planNumber} قطعة ${location.number} ${location.keywords ?? ''}`).includes(token),
    ),
  );
}