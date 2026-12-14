import * as THREE from 'three';

const MIN_Z = 2;
const MAX_Z = 16;
const MAX_CACHE_TILES = 280;
const MAX_IN_FLIGHT = 10;

function tileYToLat(yFrac: number): number {
  const nPi = Math.PI - 2 * Math.PI * yFrac;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(nPi) - Math.exp(-nPi)));
  return THREE.MathUtils.clamp(lat, -85.05112878, 85.05112878);
}

function latLngToVec3(lat: number, lng: number, radius: number, out: THREE.Vector3): void {
  const theta = ((90 - lat) * Math.PI) / 180;
  const phi = ((lng + 180) * Math.PI) / 180;
  out.set(
    -radius * Math.cos(phi) * Math.sin(theta),
    radius * Math.cos(theta),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function createMercatorTileGeometry(
  z: number,
  x: number,
  y: number,
  radius: number
): THREE.BufferGeometry {
  const n = Math.pow(2, z);
  const segs = z <= 2 ? 32 : z === 3 ? 20 : z === 4 ? 12 : z <= 7 ? 6 : 2;
  const vertsPerSide = segs + 1;
  const positions = new Float32Array(vertsPerSide * vertsPerSide * 3);
  const uvs = new Float32Array(vertsPerSide * vertsPerSide * 2);
  const indices: number[] = [];

  const tmp = new THREE.Vector3();
  let vIdx = 0;
  let uvIdx = 0;

  for (let row = 0; row <= segs; row++) {
    const vFrac = row / segs;
    const lat = tileYToLat((y + vFrac) / n);
    for (let col = 0; col <= segs; col++) {
      const uFrac = col / segs;
      const lng = ((x + uFrac) / n) * 360 - 180;
      latLngToVec3(lat, lng, radius, tmp);
      positions[vIdx++] = tmp.x;
      positions[vIdx++] = tmp.y;
      positions[vIdx++] = tmp.z;
      uvs[uvIdx++] = uFrac;
      uvs[uvIdx++] = 1 - vFrac;
    }
  }

  for (let row = 0; row < segs; row++) {
    for (let col = 0; col < segs; col++) {
      const a = row * vertsPerSide + col;
      const b = a + 1;
      const c = a + vertsPerSide;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

type TileLayerKind = 'imagery' | 'labels';

interface TileEntry {
  key: string;
  kind: TileLayerKind;
  z: number;
  x: number;
  y: number;
  status: 'loading' | 'ready' | 'error';
  mesh?: THREE.Mesh;
  texture?: THREE.Texture;
  geometry?: THREE.BufferGeometry;
  material?: THREE.MeshBasicMaterial;
  lastUsed: number;
}

interface PendingTile {
  key: string;
  kind: TileLayerKind;
  z: number;
  x: number;
  y: number;
  score: number;
}

/**
 * Streams Google Earth-style multi-resolution Web Mercator satellite imagery
 * (`World_Imagery`) and geographic place labels/borders (`World_Boundaries_and_Places`)
 * from orbital view (z=2) down to city street & landmark detail (z=16).
 */
export class EarthSatelliteTileManager {
  readonly group = new THREE.Group();
  private readonly globeRadius: number;
  private readonly maxAnisotropy: number;
  private readonly cache = new Map<string, TileEntry>();
  private readonly desiredKeys = new Set<string>();
  private readonly pendingQueue: PendingTile[] = [];
  private inFlight = 0;
  private disposed = false;

  constructor(globeRadius: number, maxAnisotropy: number) {
    this.globeRadius = globeRadius;
    this.maxAnisotropy = maxAnisotropy;
  }

  targetZoomForDistance(dist: number): number {
    const alt = Math.max(0.04, dist - this.globeRadius);
    const ideal = Math.ceil(Math.log2(1450 / alt));
    return THREE.MathUtils.clamp(ideal, MIN_Z, MAX_Z);
  }

  update(camPos: THREE.Vector3, dist: number): void {
    if (this.disposed) return;
    const now = performance.now();
    const targetZ = this.targetZoomForDistance(dist);
    const camDir = camPos.clone().normalize();
    const alt = Math.max(0.04, dist - this.globeRadius);
    const horizonAngle = Math.acos(THREE.MathUtils.clamp(this.globeRadius / dist, -1, 1));
    const targetTileSpan = Math.PI / Math.pow(2, targetZ);
    const viewConeAngle = Math.min(
      horizonAngle,
      (alt * 1.3) / this.globeRadius + targetTileSpan * 1.6
    );

    const visibleAtTarget = new Map<string, number>();
    const visibleAll = new Map<string, number>();
    const tileCenter = new THREE.Vector3();

    const visit = (z: number, x: number, y: number) => {
      const n = Math.pow(2, z);
      const centerLng = ((x + 0.5) / n) * 360 - 180;
      const centerLat = tileYToLat((y + 0.5) / n);
      latLngToVec3(centerLat, centerLng, 1, tileCenter);

      const dot = THREE.MathUtils.clamp(tileCenter.dot(camDir), -1, 1);
      const angle = Math.acos(dot);
      const tileHalfAngle = z <= 2 ? 1.05 : (Math.PI / n) * 1.55;
      const maxAngle = Math.min(Math.PI, viewConeAngle + tileHalfAngle);
      if (angle > maxAngle) return;

      const baseKey = `${z}/${x}/${y}`;
      visibleAll.set(baseKey, dot);

      if (z >= targetZ) {
        if (visibleAtTarget.size < 42) {
          visibleAtTarget.set(baseKey, dot);
        }
        return;
      }

      visit(z + 1, x * 2, y * 2);
      visit(z + 1, x * 2 + 1, y * 2);
      visit(z + 1, x * 2, y * 2 + 1);
      visit(z + 1, x * 2 + 1, y * 2 + 1);
    };

    const rootN = Math.pow(2, MIN_Z);
    for (let rx = 0; rx < rootN; rx++) {
      for (let ry = 0; ry < rootN; ry++) {
        visit(MIN_Z, rx, ry);
      }
    }

    this.desiredKeys.clear();
    for (const [baseKey, dot] of visibleAll.entries()) {
      const [zs, xs, ys] = baseKey.split('/');
      const z = Number(zs);
      const x = Number(xs);
      const y = Number(ys);

      const imgKey = `img:${baseKey}`;
      this.desiredKeys.add(imgKey);

      const shouldFetch =
        z === MIN_Z ||
        visibleAtTarget.has(baseKey) ||
        (z === targetZ - 1 && targetZ > MIN_Z + 1) ||
        (z === targetZ - 2 && targetZ > MIN_Z + 3);

      if (shouldFetch) {
        const entry = this.cache.get(imgKey);
        if (entry) {
          entry.lastUsed = now;
        } else {
          const priority =
            dot + (z === targetZ ? 3 : z === targetZ - 1 ? 2 : z === targetZ - 2 ? 1 : 0);
          this.enqueueTile(imgKey, 'imagery', z, x, y, priority, now);
        }
      }

      if (z === targetZ && z >= 3 && visibleAtTarget.has(baseKey)) {
        const lblKey = `lbl:${baseKey}`;
        this.desiredKeys.add(lblKey);
        const lblEntry = this.cache.get(lblKey);
        if (lblEntry) {
          lblEntry.lastUsed = now;
        } else {
          this.enqueueTile(lblKey, 'labels', z, x, y, dot + 2.5, now);
        }
      }
    }

    // Only keep coarse parent imagery visible while child tiles are still loading
    const readyChildrenCount = (z: number, x: number, y: number): number => {
      if (z >= targetZ) return 0;
      let ready = 0;
      for (let dx = 0; dx < 2; dx++) {
        for (let dy = 0; dy < 2; dy++) {
          const child = this.cache.get(`img:${z + 1}/${x * 2 + dx}/${y * 2 + dy}`);
          if (child?.status === 'ready') ready++;
        }
      }
      return ready;
    };

    for (const entry of this.cache.values()) {
      if (!entry.mesh) continue;
      const baseKey = `${entry.z}/${entry.x}/${entry.y}`;
      let shouldShow = false;
      if (entry.status === 'ready' && visibleAll.has(baseKey)) {
        if (entry.kind === 'labels') {
          shouldShow = entry.z === targetZ && entry.z >= 3;
        } else if (entry.z === targetZ) {
          shouldShow = true;
        } else if (entry.z < targetZ) {
          // Hide parent tile once all 4 immediate children are ready so layers don't intersect
          shouldShow = readyChildrenCount(entry.z, entry.x, entry.y) < 4;
        }
      }
      entry.mesh.visible = shouldShow;
      if (shouldShow) entry.lastUsed = now;
    }

    if (this.pendingQueue.length > 1) {
      this.pendingQueue.sort((a, b) => a.score - b.score);
    }

    this.drainQueue();
    this.evictIfNeeded();
  }

  private enqueueTile(
    key: string,
    kind: TileLayerKind,
    z: number,
    x: number,
    y: number,
    score: number,
    now: number
  ): void {
    const entry: TileEntry = {
      key,
      kind,
      z,
      x,
      y,
      status: 'loading',
      lastUsed: now,
    };
    this.cache.set(key, entry);
    this.pendingQueue.push({ key, kind, z, x, y, score });
  }

  private drainQueue(): void {
    while (this.inFlight < MAX_IN_FLIGHT && this.pendingQueue.length > 0) {
      const item = this.pendingQueue.pop()!;
      if (!this.desiredKeys.has(item.key)) {
        this.cache.delete(item.key);
        continue;
      }
      this.loadTile(item);
    }
  }

  private loadTile(item: PendingTile): void {
    const { key, kind, z, x, y } = item;
    this.inFlight++;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this.inFlight = Math.max(0, this.inFlight - 1);
      const entry = this.cache.get(key);
      if (this.disposed || !entry) {
        this.drainQueue();
        return;
      }

      const texture = new THREE.Texture(img);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = this.maxAnisotropy;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.needsUpdate = true;

      const isLabels = kind === 'labels';
      // Compact radial offset stack well beneath MIN_DIST (100.05) so close street-level zoom stays crisp
      const layerRadius = isLabels
        ? this.globeRadius + 0.015
        : this.globeRadius + 0.001 + z * 0.00075;
      const geometry = createMercatorTileGeometry(z, x, y, layerRadius);
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: isLabels,
        opacity: isLabels ? 0.94 : 1,
        depthTest: true,
        depthWrite: !isLabels,
        polygonOffset: true,
        polygonOffsetFactor: isLabels ? -40 : -z,
        polygonOffsetUnits: isLabels ? -40 : -z,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = isLabels ? 40 + z : z;
      mesh.visible = this.desiredKeys.has(key);

      entry.status = 'ready';
      entry.texture = texture;
      entry.geometry = geometry;
      entry.material = material;
      entry.mesh = mesh;
      this.group.add(mesh);

      this.drainQueue();
    };
    img.onerror = () => {
      this.inFlight = Math.max(0, this.inFlight - 1);
      const entry = this.cache.get(key);
      if (entry) entry.status = 'error';
      this.drainQueue();
    };
    img.src =
      kind === 'labels'
        ? `https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/${z}/${y}/${x}`
        : `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
  }

  private evictIfNeeded(): void {
    if (this.cache.size <= MAX_CACHE_TILES) return;
    const candidates = Array.from(this.cache.values())
      .filter((e) => !this.desiredKeys.has(e.key) && e.z > MIN_Z && e.status !== 'loading')
      .sort((a, b) => a.lastUsed - b.lastUsed);

    for (const entry of candidates) {
      if (this.cache.size <= MAX_CACHE_TILES) break;
      this.disposeEntry(entry);
      this.cache.delete(entry.key);
    }
  }

  private disposeEntry(entry: TileEntry): void {
    if (entry.mesh) this.group.remove(entry.mesh);
    entry.texture?.dispose();
    entry.geometry?.dispose();
    entry.material?.dispose();
  }

  dispose(): void {
    this.disposed = true;
    this.pendingQueue.length = 0;
    for (const entry of this.cache.values()) {
      this.disposeEntry(entry);
    }
    this.cache.clear();
  }
}
