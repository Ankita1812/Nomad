import * as topojson from 'topojson-client';
import worldAtlas from 'world-atlas/countries-50m.json';
import { COUNTRIES_REFERENCE } from '@nomad/core';

export interface WorldCountryFeature {
  id: string;
  name: string;
  iso2?: string;
  polygons: number[][][][]; // MultiPolygon coordinates: [polygon][ring][lng, lat]
  bbox?: [number, number, number, number]; // [minLng, maxLng, minLat, maxLat]
}

const NAME_ALIAS_TO_ISO2: Record<string, string> = {
  'united states of america': 'US',
  'united states': 'US',
  'united kingdom': 'GB',
  'south korea': 'KR',
  'korea, republic of': 'KR',
  'united arab emirates': 'AE',
  czechia: 'CZ',
  'czech republic': 'CZ',
};

const COUNTRY_NAME_TO_ISO2 = new Map<string, string>(
  COUNTRIES_REFERENCE.map((c) => [c.name.toLowerCase(), c.iso2])
);
for (const [alias, iso] of Object.entries(NAME_ALIAS_TO_ISO2)) {
  COUNTRY_NAME_TO_ISO2.set(alias, iso);
}

let cachedFeatures: WorldCountryFeature[] | null = null;
let cachedSpecCanvas: HTMLCanvasElement | null = null;
let cachedCloudCanvas: HTMLCanvasElement | null = null;
let cachedBorderPositions: Float32Array | null = null;

export function getWorldCountryFeatures(): WorldCountryFeature[] {
  if (cachedFeatures) return cachedFeatures;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fc = topojson.feature(worldAtlas as any, (worldAtlas as any).objects.countries) as any;
  const list: WorldCountryFeature[] = [];

  for (const feat of fc.features ?? []) {
    const rawName = String(feat.properties?.name ?? '');
    const geom = feat.geometry;
    if (!geom) continue;
    const polygons: number[][][][] =
      geom.type === 'Polygon'
        ? [geom.coordinates]
        : geom.type === 'MultiPolygon'
        ? geom.coordinates
        : [];

    let minLng = 180;
    let maxLng = -180;
    let minLat = 90;
    let maxLat = -90;
    for (const poly of polygons) {
      for (const ring of poly) {
        for (const pt of ring) {
          if (pt[0] < minLng) minLng = pt[0];
          if (pt[0] > maxLng) maxLng = pt[0];
          if (pt[1] < minLat) minLat = pt[1];
          if (pt[1] > maxLat) maxLat = pt[1];
        }
      }
    }

    const iso2 = COUNTRY_NAME_TO_ISO2.get(rawName.toLowerCase());
    list.push({
      id: String(feat.id ?? rawName),
      name: rawName,
      iso2,
      polygons,
      bbox: [minLng, maxLng, minLat, maxLat],
    });
  }

  cachedFeatures = list;
  return list;
}

function pointInRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function findCountryAtLatLng(lat: number, lng: number): WorldCountryFeature | undefined {
  const features = getWorldCountryFeatures();
  for (const feat of features) {
    if (feat.bbox) {
      const [minLng, maxLng, minLat, maxLat] = feat.bbox;
      if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) continue;
    }
    for (const poly of feat.polygons) {
      if (poly.length > 0 && pointInRing(lng, lat, poly[0])) {
        let inHole = false;
        for (let h = 1; h < poly.length; h++) {
          if (pointInRing(lng, lat, poly[h])) {
            inHole = true;
            break;
          }
        }
        if (!inHole) return feat;
      }
    }
  }
  return undefined;
}

function drawCountryPolygons(
  ctx: CanvasRenderingContext2D,
  polygons: number[][][][],
  width: number,
  height: number
) {
  for (const poly of polygons) {
    ctx.beginPath();
    for (const ring of poly) {
      for (let i = 0; i < ring.length; i++) {
        const x = ((ring[i][0] + 180) / 360) * width;
        const y = ((90 - ring[i][1]) / 180) * height;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }
  }
}

function collectBorderPositions(
  features: WorldCountryFeature[],
  radius: number
): Float32Array {
  const coords: number[] = [];
  const toXYZ = (lat: number, lng: number): [number, number, number] => {
    const theta = ((90 - lat) * Math.PI) / 180;
    const phi = ((lng + 180) * Math.PI) / 180;
    return [
      -radius * Math.cos(phi) * Math.sin(theta),
      radius * Math.cos(theta),
      radius * Math.sin(phi) * Math.sin(theta),
    ];
  };

  for (const feat of features) {
    for (const poly of feat.polygons) {
      for (const ring of poly) {
        if (ring.length < 2) continue;
        for (let i = 0; i < ring.length - 1; i++) {
          const [lngA, latA] = ring[i];
          const [lngB, latB] = ring[i + 1];
          if (Math.abs(lngA - lngB) > 120) continue;
          const [ax, ay, az] = toXYZ(latA, lngA);
          const [bx, by, bz] = toXYZ(latB, lngB);
          coords.push(ax, ay, az, bx, by, bz);
        }
      }
    }
  }
  return new Float32Array(coords);
}

/**
 * Cached 3D vector line segment positions for all world country borders & coastlines.
 */
export function buildCountryBorderPositions(radius: number): Float32Array {
  if (cachedBorderPositions) return cachedBorderPositions;
  cachedBorderPositions = collectBorderPositions(getWorldCountryFeatures(), radius);
  return cachedBorderPositions;
}

/**
 * 3D vector line segment positions specifically for the user's visited countries so
 * visited nations remain sharply outlined even over live satellite imagery tiles.
 */
export function buildVisitedCountryBorderPositions(
  radius: number,
  visitedIso2Set: Set<string>
): Float32Array {
  if (visitedIso2Set.size === 0) return new Float32Array(0);
  const visited = getWorldCountryFeatures().filter(
    (f) => f.iso2 && visitedIso2Set.has(f.iso2.toUpperCase())
  );
  return collectBorderPositions(visited, radius);
}

/**
 * Base equirectangular Earth texture (crisp offline backdrop underneath live
 * multi-resolution spherical satellite tiles).
 */
export function buildEarthTextureCanvas(
  visitedIso2Set: Set<string>,
  theme: 'dark' | 'light' = 'dark'
): HTMLCanvasElement {
  const width = 4096;
  const height = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const isLight = theme === 'light';

  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (isLight) {
    oceanGrad.addColorStop(0, '#0c3b69');
    oceanGrad.addColorStop(0.25, '#125594');
    oceanGrad.addColorStop(0.5, '#1867ad');
    oceanGrad.addColorStop(0.75, '#114d87');
    oceanGrad.addColorStop(1, '#093259');
  } else {
    oceanGrad.addColorStop(0, '#04142b');
    oceanGrad.addColorStop(0.25, '#08264c');
    oceanGrad.addColorStop(0.5, '#0b3262');
    oceanGrad.addColorStop(0.75, '#082446');
    oceanGrad.addColorStop(1, '#041226');
  }
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  const landGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (isLight) {
    landGrad.addColorStop(0.0, '#eef5fa');
    landGrad.addColorStop(0.14, '#6d9168');
    landGrad.addColorStop(0.26, '#4b7f4e');
    landGrad.addColorStop(0.36, '#bfa97b');
    landGrad.addColorStop(0.5, '#316d3f');
    landGrad.addColorStop(0.64, '#b09e70');
    landGrad.addColorStop(0.78, '#4b7a4d');
    landGrad.addColorStop(0.88, '#dbe8ef');
    landGrad.addColorStop(1.0, '#f3f7fa');
  } else {
    landGrad.addColorStop(0.0, '#4f6880');
    landGrad.addColorStop(0.16, '#234a44');
    landGrad.addColorStop(0.28, '#1e4f42');
    landGrad.addColorStop(0.37, '#3a4e40');
    landGrad.addColorStop(0.5, '#194a3c');
    landGrad.addColorStop(0.64, '#33483e');
    landGrad.addColorStop(0.85, '#385063');
    landGrad.addColorStop(1.0, '#556e86');
  }

  const features = getWorldCountryFeatures();
  for (const feat of features) {
    const isVisited = Boolean(feat.iso2 && visitedIso2Set.has(feat.iso2));
    if (isLight) {
      ctx.fillStyle = isVisited ? '#10b981' : landGrad;
      ctx.strokeStyle = isVisited ? '#065f46' : 'rgba(12, 62, 110, 0.25)';
    } else {
      ctx.fillStyle = isVisited ? '#14b8a6' : landGrad;
      ctx.strokeStyle = isVisited ? '#5eead4' : 'rgba(125, 211, 252, 0.2)';
    }
    ctx.lineWidth = isVisited ? 1.8 : 0.8;

    for (const poly of feat.polygons) {
      drawCountryPolygons(ctx, [poly], width, height);
      ctx.fill('evenodd');
      ctx.stroke();
    }
  }

  return canvas;
}

/**
 * Cached 2048x1024 ocean/land specular mask so water reflects softly.
 */
export function buildEarthSpecularCanvas(): HTMLCanvasElement {
  if (cachedSpecCanvas) return cachedSpecCanvas;
  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#121212';
  const features = getWorldCountryFeatures();
  for (const feat of features) {
    for (const poly of feat.polygons) {
      drawCountryPolygons(ctx, [poly], width, height);
      ctx.fill('evenodd');
    }
  }
  cachedSpecCanvas = canvas;
  return canvas;
}

/**
 * Subtle orbital cloud veil shown only at high orbital distance.
 */
export function buildEarthCloudCanvas(): HTMLCanvasElement {
  if (cachedCloudCanvas) return cachedCloudCanvas;
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 200; i++) {
    const cx = rand() * width;
    const cy = 40 + rand() * (height - 80);
    const rx = 20 + rand() * 72;
    const ry = 5 + rand() * 16;
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
    const alpha = 0.03 + rand() * 0.06;
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(0.55, `rgba(241, 245, 249, ${alpha * 0.4})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((rand() - 0.5) * 0.35);
    ctx.scale(1, ry / rx);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  cachedCloudCanvas = canvas;
  return canvas;
}
