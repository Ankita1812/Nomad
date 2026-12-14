'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  interpolateGreatCircle,
  type Coordinates,
  type Destination,
  type Journey,
  type TouristSpot,
} from '@nomad/core';
import { Compass, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import {
  buildEarthCloudCanvas,
  buildEarthSpecularCanvas,
  buildEarthTextureCanvas,
  buildVisitedCountryBorderPositions,
  findCountryAtLatLng,
  type WorldCountryFeature,
} from './worldGeo';
import { EarthSatelliteTileManager } from './earthTiles';

const GLOBE_RADIUS = 100;
const MIN_DIST = 100.05;
const MAX_DIST = 480;
const DEFAULT_DIST = 315;
const MIN_ALT = MIN_DIST - GLOBE_RADIUS;
const MAX_ALT = MAX_DIST - GLOBE_RADIUS;

function latLngToVector3(lat: number, lng: number, radius = GLOBE_RADIUS): THREE.Vector3 {
  const theta = ((90 - lat) * Math.PI) / 180;
  const phi = ((lng + 180) * Math.PI) / 180;
  const x = -radius * Math.cos(phi) * Math.sin(theta);
  const y = radius * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return new THREE.Vector3(x, y, z);
}

function vector3ToLatLng(v: THREE.Vector3): Coordinates {
  const norm = v.clone().normalize();
  const lat = 90 - (Math.acos(THREE.MathUtils.clamp(norm.y, -1, 1)) * 180) / Math.PI;
  let phi = Math.atan2(norm.z, -norm.x);
  if (phi < 0) phi += Math.PI * 2;
  const lng = (phi * 180) / Math.PI - 180;
  return { lat, lng };
}

function wrapLng(lng: number): number {
  let res = (((lng + 180) % 360) + 360) % 360 - 180;
  if (res === -180 && lng > 0) res = 180;
  return res;
}

function shortestDeltaLng(fromLng: number, toLng: number): number {
  return ((((toLng - fromLng + 540) % 360) + 360) % 360) - 180;
}

function simulatedAltitudeKm(dist: number): number {
  const km = Math.max(0.5, (dist - GLOBE_RADIUS) * 63.71);
  if (km >= 1000) return Math.round(km / 50) * 50;
  if (km >= 100) return Math.round(km / 10) * 10;
  if (km >= 10) return Math.round(km);
  return Math.round(km * 10) / 10;
}

function distToZoomSlider(dist: number): number {
  const logMin = Math.log(MIN_ALT);
  const logMax = Math.log(MAX_ALT);
  const alt = THREE.MathUtils.clamp(dist - GLOBE_RADIUS, MIN_ALT, MAX_ALT);
  return Math.round(((logMax - Math.log(alt)) / (logMax - logMin)) * 100);
}

function zoomSliderToDist(pct: number): number {
  const logMin = Math.log(MIN_ALT);
  const logMax = Math.log(MAX_ALT);
  const norm = THREE.MathUtils.clamp(pct / 100, 0, 1);
  return GLOBE_RADIUS + Math.exp(logMax - norm * (logMax - logMin));
}

export interface NomadGlobeProps {
  destinations: Destination[];
  journeys: Journey[];
  touristSpots?: TouristSpot[];
  showFlights?: boolean;
  showRoadTrips?: boolean;
  showCountries?: boolean;
  showTouristSpots?: boolean;
  autoRotateDefault?: boolean;
  focusTarget?: Coordinates | null;
  heightClassName?: string;
  interactive?: boolean;
  onSelectDestination?: (dest: Destination) => void;
  onSelectCountry?: (country: WorldCountryFeature) => void;
  onSelectTouristSpot?: (spot: TouristSpot) => void;
  onSelectJourney?: (journey: Journey) => void;
}

export function NomadGlobe({
  destinations,
  journeys,
  touristSpots = [],
  showFlights = true,
  showRoadTrips = true,
  showCountries = true,
  showTouristSpots = true,
  autoRotateDefault = true,
  focusTarget = null,
  heightClassName = 'h-[480px] md:h-[580px]',
  interactive = true,
  onSelectDestination,
  onSelectCountry,
  onSelectTouristSpot,
}: NomadGlobeProps) {
  const { theme } = useTheme();
  const mountRef = useRef<HTMLDivElement>(null);
  const [autoRotate, setAutoRotate] = useState(autoRotateDefault);
  const [webglUnsupported, setWebglUnsupported] = useState(false);
  const [altitudeKm, setAltitudeKm] = useState(() => simulatedAltitudeKm(DEFAULT_DIST));
  const [zoomPct, setZoomPct] = useState(() => distToZoomSlider(DEFAULT_DIST));
  const [hoverTelemetry, setHoverTelemetry] = useState<{
    lat: number;
    lng: number;
    country?: string;
  } | null>(null);

  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const callbacksRef = useRef({ onSelectDestination, onSelectCountry, onSelectTouristSpot });
  callbacksRef.current = { onSelectDestination, onSelectCountry, onSelectTouristSpot };

  // Unified Google Earth-style spherical camera orbit & target state (True North always +Y up)
  const camOrbitRef = useRef<{ lat: number; lng: number; dist: number }>({
    lat: 20,
    lng: 15,
    dist: DEFAULT_DIST,
  });
  const goalOrbitRef = useRef<{ lat: number; lng: number; dist: number }>({
    lat: 20,
    lng: 15,
    dist: DEFAULT_DIST,
  });
  const altitudeHudRef = useRef<number>(simulatedAltitudeKm(DEFAULT_DIST));
  const zoomPctHudRef = useRef<number>(distToZoomSlider(DEFAULT_DIST));

  const markerMeshesRef = useRef<
    Array<{ mesh: THREE.Mesh; halo: THREE.Mesh; baseScale: number; dest: Destination }>
  >([]);
  const spotMeshesRef = useRef<Array<{ mesh: THREE.Mesh; spot: TouristSpot }>>([]);
  const pulseOrbsRef = useRef<
    Array<{ mesh: THREE.Mesh; curve: THREE.Curve<THREE.Vector3>; speed: number; offset: number }>
  >([]);
  const labelElsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const spotLabelElsRef = useRef<Map<string, HTMLButtonElement>>(new Map());

  const visitedIso2Set = useMemo(() => {
    const s = new Set<string>();
    if (!showCountries) return s;
    for (const d of destinations) {
      s.add(d.countryIso2.toUpperCase());
    }
    return s;
  }, [destinations, showCountries]);

  // Prioritize capitals and frequently visited cities for label decluttering
  const sortedLabelDestinations = useMemo(
    () =>
      [...destinations].sort((a, b) => {
        const scoreA = (a.isCapital ? 10 : 0) + a.visitCount;
        const scoreB = (b.isCapital ? 10 : 0) + b.visitCount;
        return scoreB - scoreA;
      }),
    [destinations]
  );

  // Smoothly fly above focusTarget and zoom in cleanly
  useEffect(() => {
    if (!focusTarget) return;
    autoRotateRef.current = false;
    setAutoRotate(false);
    goalOrbitRef.current = {
      lat: THREE.MathUtils.clamp(focusTarget.lat, -82, 82),
      lng: focusTarget.lng,
      dist: Math.min(goalOrbitRef.current.dist, 101.8),
    };
  }, [focusTarget]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnsupported(true);
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 1800);
    const initPos = latLngToVector3(
      camOrbitRef.current.lat,
      camOrbitRef.current.lng,
      camOrbitRef.current.dist
    );
    camera.position.copy(initPos);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);

    const isLight = theme === 'light';
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.92));
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 0.85);
    keyLight.position.copy(initPos).add(new THREE.Vector3(80, 110, 80));
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
    rimLight.position.set(-220, -100, -180);
    scene.add(rimLight);

    // Authentic Google Earth cosmic starfield (subtle multi-magnitude stars in deep space)
    const createStars = (count: number, size: number, color: number, opacity: number) => {
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const r = 560 + Math.random() * 640;
        const t = Math.random() * Math.PI * 2;
        const p = Math.acos(2 * Math.random() - 1);
        pos[i * 3] = r * Math.sin(p) * Math.cos(t);
        pos[i * 3 + 1] = r * Math.sin(p) * Math.sin(t);
        pos[i * 3 + 2] = r * Math.cos(p);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({ color, size, transparent: true, opacity });
      return { geo, mat, points: new THREE.Points(geo, mat) };
    };
    const dimStars = createStars(1600, 1.05, 0xe2e8f0, 0.55);
    const brightStars = createStars(320, 2.0, 0xbae6fd, 0.85);
    scene.add(dimStars.points);
    scene.add(brightStars.points);

    // Stationary Earth Group (True North +Y up, camera orbits around it)
    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const canvas = buildEarthTextureCanvas(visitedIso2Set, theme);
    const earthTex = new THREE.CanvasTexture(canvas);
    earthTex.colorSpace = THREE.SRGBColorSpace;
    earthTex.anisotropy = maxAnisotropy;
    earthTex.minFilter = THREE.LinearMipmapLinearFilter;
    earthTex.magFilter = THREE.LinearFilter;

    const specCanvas = buildEarthSpecularCanvas();
    const specTex = new THREE.CanvasTexture(specCanvas);
    specTex.anisotropy = maxAnisotropy;

    // Base offline globe slightly inset (99.85) so z=2+ satellite tiles never intersect it
    const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS - 0.15, 96, 96);
    const earthMat = new THREE.MeshPhongMaterial({
      map: earthTex,
      specularMap: specTex,
      specular: new THREE.Color(0x60a5fa),
      shininess: 26,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    globeGroup.add(earthMesh);

    // Multi-resolution Google Earth satellite imagery + boundaries & place labels
    const tileManager = new EarthSatelliteTileManager(GLOBE_RADIUS, maxAnisotropy);
    globeGroup.add(tileManager.group);

    // Subtle 3D Vector Outlines for Visited Countries (fade cleanly on close zoom)
    const visitedBorderGeo = new THREE.BufferGeometry();
    visitedBorderGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(
        buildVisitedCountryBorderPositions(GLOBE_RADIUS + 0.019, visitedIso2Set),
        3
      )
    );
    const visitedBorderMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.62,
    });
    globeGroup.add(new THREE.LineSegments(visitedBorderGeo, visitedBorderMat));

    // Subtle Google Earth-style orbital cloud veil that fades out below dist=180
    const cloudCanvas = buildEarthCloudCanvas();
    const cloudTex = new THREE.CanvasTexture(cloudCanvas);
    cloudTex.anisotropy = maxAnisotropy;
    const cloudGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.01, 64, 64);
    const cloudMat = new THREE.MeshPhongMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      shininess: 4,
    });
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    globeGroup.add(cloudMesh);

    // Dual-layer Google Earth Blue Atmospheric Corona
    // 1. Outer sky-blue atmospheric halo around Earth's silhouette
    const atmosGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.08, 64, 64);
    const atmosMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.0);
          gl_FragColor = vec4(0.24, 0.62, 1.0, 1.0) * intensity * 0.92;
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });
    globeGroup.add(new THREE.Mesh(atmosGeo, atmosMat));

    // 2. Front-facing grazing atmospheric limb haze on Earth's curvature
    const limbGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.0005, 64, 64);
    const limbMat = new THREE.ShaderMaterial({
      uniforms: { uStrength: { value: 0.52 } },
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uStrength;
        varying vec3 vNormal;
        void main() {
          float rim = pow(clamp(1.0 - max(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0), 0.0, 1.0), 3.6);
          gl_FragColor = vec4(0.38, 0.75, 1.0, 1.0) * rim * uStrength;
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false,
    });
    globeGroup.add(new THREE.Mesh(limbGeo, limbMat));

    // Visited City Beacons
    const markersGroup = new THREE.Group();
    globeGroup.add(markersGroup);
    markerMeshesRef.current = [];

    const destById = new Map(destinations.map((d) => [d.id, d]));

    const beaconGeo = new THREE.SphereGeometry(2.0, 16, 16);
    const ringGeo = new THREE.RingGeometry(2.45, 3.3, 24);

    for (const dest of destinations) {
      const pos = latLngToVector3(dest.coords.lat, dest.coords.lng, GLOBE_RADIUS + 0.026);
      const baseScale = Math.min(1.65, 0.9 + dest.visitCount * 0.11);

      const beaconMat = new THREE.MeshBasicMaterial({
        color: dest.isCapital ? 0xfbbf24 : 0x38bdf8,
      });
      const mesh = new THREE.Mesh(beaconGeo, beaconMat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(baseScale);
      markersGroup.add(mesh);

      const haloMat = new THREE.MeshBasicMaterial({
        color: dest.isCapital ? 0xf59e0b : 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      });
      const halo = new THREE.Mesh(ringGeo, haloMat);
      halo.position.copy(pos);
      halo.lookAt(pos.clone().multiplyScalar(2));
      halo.scale.setScalar(baseScale * 0.9);
      markersGroup.add(halo);

      markerMeshesRef.current.push({ mesh, halo, baseScale, dest });
    }
    markerMeshesRef.current.sort((a, b) => {
      const scoreA = (a.dest.isCapital ? 10 : 0) + a.dest.visitCount;
      const scoreB = (b.dest.isCapital ? 10 : 0) + b.dest.visitCount;
      return scoreB - scoreA;
    });

    // Tourist Spot Pins (linked from Journey Timeline)
    spotMeshesRef.current = [];
    const spotGeo = new THREE.OctahedronGeometry(1.35, 0);
    if (showTouristSpots) {
      for (const spot of touristSpots) {
        const coords = spot.coords ?? destById.get(spot.destinationId)?.coords;
        if (!coords) continue;
        const pos = latLngToVector3(coords.lat, coords.lng, GLOBE_RADIUS + 0.032);
        const spotColor =
          spot.momentType === 'sunrise'
            ? 0xfbbf24
            : spot.momentType === 'sunset'
            ? 0xfb7185
            : 0x2dd4bf;
        const spotMat = new THREE.MeshBasicMaterial({ color: spotColor });
        const spotMesh = new THREE.Mesh(spotGeo, spotMat);
        spotMesh.position.copy(pos);
        spotMesh.lookAt(pos.clone().multiplyScalar(2));
        markersGroup.add(spotMesh);
        spotMeshesRef.current.push({ mesh: spotMesh, spot });
      }
    }

    // Journey Arcs & Road Routes
    const routesGroup = new THREE.Group();
    globeGroup.add(routesGroup);
    pulseOrbsRef.current = [];

    const orbGeo = new THREE.SphereGeometry(1.0, 10, 10);

    for (let idx = 0; idx < journeys.length; idx++) {
      const j = journeys[idx];
      const origin = destById.get(j.originDestId);
      const dest = destById.get(j.destDestId);
      if (!origin || !dest) continue;

      if (j.journeyType === 'flight' && !showFlights) continue;
      if (j.journeyType !== 'flight' && !showRoadTrips) continue;

      const geoPoints = interpolateGreatCircle(origin.coords, dest.coords, 44);
      const isFlight = j.journeyType === 'flight';
      const maxArcLift = isFlight
        ? Math.min(34, 6 + (j.distanceKm / 12000) * 28)
        : 1.8;

      const pts3D = geoPoints.map((pt, i) => {
        const t = i / (geoPoints.length - 1);
        const altitude = GLOBE_RADIUS + 0.04 + Math.sin(Math.PI * t) * maxArcLift;
        return latLngToVector3(pt.lat, pt.lng, altitude);
      });

      const curve = new THREE.CatmullRomCurve3(pts3D);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(56));
      const color = isFlight
        ? 0xfbbf24
        : j.journeyType === 'road'
        ? 0x34d399
        : 0xfb7185;

      const lineMat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: isFlight ? 0.8 : 0.9,
      });
      routesGroup.add(new THREE.Line(lineGeo, lineMat));

      if (isFlight && pulseOrbsRef.current.length < 28) {
        const orbMat = new THREE.MeshBasicMaterial({
          color: isLight ? 0xfef08a : 0xe0f2fe,
        });
        const orb = new THREE.Mesh(orbGeo, orbMat);
        routesGroup.add(orb);
        pulseOrbsRef.current.push({
          mesh: orb,
          curve,
          speed: 0.14 + (idx % 5) * 0.03,
          offset: (idx * 0.19) % 1,
        });
      }
    }

    // Unified Google Earth Pointer, Wheel & Pinch Zoom Controls
    const raycaster = new THREE.Raycaster();
    const activePointers = new Map<number, { x: number; y: number }>();
    let isDragging = false;
    let activePointerId: number | null = null;
    let pointerDownPos = { x: 0, y: 0 };
    let prevPointer = { x: 0, y: 0 };
    let prevPinchDist: number | null = null;
    let velocity = { lat: 0, lng: 0 };
    let lastHoverSample = 0;

    const getEarthHitAtClient = (clientX: number, clientY: number): Coordinates | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObject(earthMesh, false);
      if (hits.length === 0) return null;
      return vector3ToLatLng(hits[0].point);
    };

    const getPinchDistance = (): number | null => {
      if (activePointers.size < 2) return null;
      const pts = Array.from(activePointers.values());
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 2) {
        isDragging = false;
        activePointerId = null;
        prevPinchDist = getPinchDistance();
        velocity = { lat: 0, lng: 0 };
        autoRotateRef.current = false;
        setAutoRotate(false);
        return;
      }

      isDragging = true;
      activePointerId = e.pointerId;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      prevPointer = { x: e.clientX, y: e.clientY };
      velocity = { lat: 0, lng: 0 };
      goalOrbitRef.current.lat = camOrbitRef.current.lat;
      goalOrbitRef.current.lng = camOrbitRef.current.lng;
      autoRotateRef.current = false;
      setAutoRotate(false);
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!interactive) return;
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      // Two-finger touch pinch zoom
      if (activePointers.size >= 2) {
        const nextPinchDist = getPinchDistance();
        if (nextPinchDist && prevPinchDist && prevPinchDist > 4) {
          const scale = prevPinchDist / nextPinchDist;
          const curAlt = goalOrbitRef.current.dist - GLOBE_RADIUS;
          const nextAlt = THREE.MathUtils.clamp(curAlt * scale, MIN_ALT, MAX_ALT);
          goalOrbitRef.current.dist = GLOBE_RADIUS + nextAlt;
        }
        prevPinchDist = nextPinchDist;
        return;
      }

      if (isDragging && e.pointerId === activePointerId) {
        const dx = e.clientX - prevPointer.x;
        const dy = e.clientY - prevPointer.y;
        prevPointer = { x: e.clientX, y: e.clientY };
        const altRatio = THREE.MathUtils.clamp(
          (camOrbitRef.current.dist - GLOBE_RADIUS) / 200,
          0.00025,
          1.45
        );
        const degPerPx = altRatio * 0.27;
        const dLng = -dx * degPerPx;
        const dLat = dy * degPerPx;
        velocity = { lat: dLat, lng: dLng };
        const nextLng = wrapLng(camOrbitRef.current.lng + dLng);
        const nextLat = THREE.MathUtils.clamp(camOrbitRef.current.lat + dLat, -82, 82);
        camOrbitRef.current.lng = nextLng;
        camOrbitRef.current.lat = nextLat;
        goalOrbitRef.current.lng = nextLng;
        goalOrbitRef.current.lat = nextLat;
        return;
      }

      const nowMs = performance.now();
      if (nowMs - lastHoverSample < 60) return;
      lastHoverSample = nowMs;
      const coords = getEarthHitAtClient(e.clientX, e.clientY);
      if (coords) {
        const country = findCountryAtLatLng(coords.lat, coords.lng);
        setHoverTelemetry({
          lat: Math.round(coords.lat * 100) / 100,
          lng: Math.round(coords.lng * 100) / 100,
          country: country?.name,
        });
      } else {
        setHoverTelemetry(null);
      }
    };

    const releaseDrag = (e?: PointerEvent) => {
      if (e) {
        activePointers.delete(e.pointerId);
      } else {
        activePointers.clear();
      }
      prevPinchDist = null;
      isDragging = false;
      if (activePointerId !== null) {
        try {
          if (dom.hasPointerCapture?.(activePointerId)) {
            dom.releasePointerCapture(activePointerId);
          }
        } catch {
          // Ignore release failures
        }
        activePointerId = null;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!interactive) return;
      const wasDragging = isDragging && e.pointerId === activePointerId;
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      releaseDrag(e);
      if (!wasDragging || moved > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);

      // 1. Check Tourist Spot pins first
      const spotTargets = spotMeshesRef.current.map((m) => m.mesh);
      const spotHits = raycaster.intersectObjects(spotTargets, false);
      if (spotHits.length > 0) {
        const hitMesh = spotHits[0].object as THREE.Mesh;
        const foundSpot = spotMeshesRef.current.find((m) => m.mesh === hitMesh);
        if (foundSpot) {
          autoRotateRef.current = false;
          setAutoRotate(false);
          const coords = vector3ToLatLng(hitMesh.position);
          goalOrbitRef.current = {
            lat: THREE.MathUtils.clamp(coords.lat, -82, 82),
            lng: coords.lng,
            dist: Math.min(goalOrbitRef.current.dist, 100.28),
          };
          callbacksRef.current.onSelectTouristSpot?.(foundSpot.spot);
          return;
        }
      }

      // 2. Check City Beacons
      const beaconTargets = markerMeshesRef.current.map((m) => m.mesh);
      const beaconHits = raycaster.intersectObjects(beaconTargets, false);
      if (beaconHits.length > 0) {
        const hitMesh = beaconHits[0].object as THREE.Mesh;
        const found = markerMeshesRef.current.find((m) => m.mesh === hitMesh);
        if (found) {
          autoRotateRef.current = false;
          setAutoRotate(false);
          goalOrbitRef.current = {
            lat: THREE.MathUtils.clamp(found.dest.coords.lat, -82, 82),
            lng: found.dest.coords.lng,
            dist: Math.min(goalOrbitRef.current.dist, 101.8),
          };
          callbacksRef.current.onSelectDestination?.(found.dest);
          return;
        }
      }

      // 3. Otherwise check Country hit on Earth sphere and zoom comfortably to country view
      const earthHits = raycaster.intersectObject(earthMesh, false);
      if (earthHits.length > 0) {
        const coords = vector3ToLatLng(earthHits[0].point);
        const country = findCountryAtLatLng(coords.lat, coords.lng);
        if (country) {
          autoRotateRef.current = false;
          setAutoRotate(false);
          goalOrbitRef.current = {
            lat: THREE.MathUtils.clamp(coords.lat, -82, 82),
            lng: coords.lng,
            dist: Math.min(goalOrbitRef.current.dist, 185),
          };
          callbacksRef.current.onSelectCountry?.(country);
        }
      }
    };

    const onDoubleClick = (e: MouseEvent) => {
      if (!interactive) return;
      const coords = getEarthHitAtClient(e.clientX, e.clientY);
      if (!coords) return;
      autoRotateRef.current = false;
      setAutoRotate(false);
      const curAlt = goalOrbitRef.current.dist - GLOBE_RADIUS;
      const nextAlt = THREE.MathUtils.clamp(curAlt * 0.56, MIN_ALT, MAX_ALT);
      goalOrbitRef.current = {
        lat: THREE.MathUtils.clamp(coords.lat, -82, 82),
        lng: coords.lng,
        dist: GLOBE_RADIUS + nextAlt,
      };
    };

    const onWheel = (e: WheelEvent) => {
      if (!interactive) return;
      e.preventDefault();
      e.stopPropagation();
      autoRotateRef.current = false;
      setAutoRotate(false);

      const scaleUnit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 240 : 1;
      const rawDelta = e.deltaY * scaleUnit;
      const normDelta = THREE.MathUtils.clamp(rawDelta, -180, 180);
      const gain = e.ctrlKey ? 0.0085 : 0.0026;
      const curAlt = Math.max(MIN_ALT, goalOrbitRef.current.dist - GLOBE_RADIUS);
      const factor = Math.exp(normDelta * gain);
      const nextAlt = THREE.MathUtils.clamp(curAlt * factor, MIN_ALT, MAX_ALT);
      goalOrbitRef.current.dist = GLOBE_RADIUS + nextAlt;

      // Zoom-to-cursor: steer camera goal toward hovered point on Earth proportionally when zooming in
      if (normDelta < 0 && nextAlt < curAlt) {
        const cursorCoords = getEarthHitAtClient(e.clientX, e.clientY);
        if (cursorCoords) {
          const pull = THREE.MathUtils.clamp(((curAlt - nextAlt) / curAlt) * 0.48, 0.01, 0.22);
          goalOrbitRef.current.lat = THREE.MathUtils.clamp(
            goalOrbitRef.current.lat + (cursorCoords.lat - goalOrbitRef.current.lat) * pull,
            -82,
            82
          );
          goalOrbitRef.current.lng = wrapLng(
            goalOrbitRef.current.lng +
              shortestDeltaLng(goalOrbitRef.current.lng, cursorCoords.lng) * pull
          );
        }
      }
    };

    const dom = renderer.domElement;
    const onWindowBlur = () => releaseDrag();
    dom.style.touchAction = 'none';
    dom.style.overscrollBehavior = 'contain';
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('dblclick', onDoubleClick);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', releaseDrag);
    window.addEventListener('blur', onWindowBlur);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const startTime = performance.now();
    let lastTime = startTime;
    let lastTileSync = -1000;
    let rafId = 0;
    const projVec = new THREE.Vector3();
    const camDir = new THREE.Vector3();
    const northLookVec = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const eastVec = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    const placedBoxes: Array<{ x: number; y: number; w: number; h: number }> = [];

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      const smooth = 1 - Math.exp(-13 * dt);

      if (!isDragging && activePointers.size === 0) {
        if (Math.abs(velocity.lat) > 0.004 || Math.abs(velocity.lng) > 0.004) {
          const nextLng = wrapLng(camOrbitRef.current.lng + velocity.lng);
          const nextLat = THREE.MathUtils.clamp(camOrbitRef.current.lat + velocity.lat, -82, 82);
          camOrbitRef.current.lng = nextLng;
          camOrbitRef.current.lat = nextLat;
          goalOrbitRef.current.lng = nextLng;
          goalOrbitRef.current.lat = nextLat;
          const damping = Math.pow(0.02, dt);
          velocity.lat *= damping;
          velocity.lng *= damping;
        } else if (autoRotateRef.current) {
          const nextLng = wrapLng(
            camOrbitRef.current.lng + dt * (prefersReducedMotion ? 3.5 : 8.5)
          );
          camOrbitRef.current.lng = nextLng;
          goalOrbitRef.current.lng = nextLng;
        } else {
          const dLat = goalOrbitRef.current.lat - camOrbitRef.current.lat;
          const dLng = shortestDeltaLng(camOrbitRef.current.lng, goalOrbitRef.current.lng);
          camOrbitRef.current.lat = THREE.MathUtils.clamp(
            camOrbitRef.current.lat + dLat * smooth,
            -82,
            82
          );
          camOrbitRef.current.lng = wrapLng(camOrbitRef.current.lng + dLng * smooth);
        }
      }

      camOrbitRef.current.dist += (goalOrbitRef.current.dist - camOrbitRef.current.dist) * smooth;
      const curDist = camOrbitRef.current.dist;
      const curAlt = Math.max(MIN_ALT, curDist - GLOBE_RADIUS);

      // Tighten near-plane dynamically as camera descends toward street-level landmarks
      const desiredNear = THREE.MathUtils.clamp(curAlt * 0.08, 0.004, 0.5);
      if (Math.abs(camera.near - desiredNear) / camera.near > 0.12) {
        camera.near = desiredNear;
        camera.updateProjectionMatrix();
      }

      const camPos = latLngToVector3(
        camOrbitRef.current.lat,
        camOrbitRef.current.lng,
        curDist
      );
      camDir.copy(camPos).normalize();

      // Gentle proportional Google Earth horizon pitch when flying in close (<126 units)
      const tiltFrac = THREE.MathUtils.clamp((126 - curDist) / 26, 0, 1);
      eastVec.crossVectors(worldUp, camDir);
      if (eastVec.lengthSq() > 1e-6) {
        eastVec.normalize();
        northLookVec.crossVectors(camDir, eastVec).normalize();
      } else {
        northLookVec.set(0, 1, 0);
      }
      lookTarget.copy(northLookVec).multiplyScalar(tiltFrac * tiltFrac * curAlt * 0.28);

      camera.position.copy(camPos);
      camera.up.copy(northLookVec);
      camera.lookAt(lookTarget);
      camera.updateMatrixWorld();
      keyLight.position.copy(camPos).add(new THREE.Vector3(70, 95, 70));

      // Stream multi-resolution Google Earth satellite & label tiles
      if (now - lastTileSync > 90) {
        lastTileSync = now;
        tileManager.update(camPos, curDist);
      }

      // Fade out coarse 50m visited outlines at city/street zoom
      visitedBorderMat.opacity = THREE.MathUtils.clamp((curAlt - 2.0) / 5.0, 0, 1) * 0.62;

      // Orbital cloud drift & horizon limb haze fading smoothly when zoomed close
      if (!prefersReducedMotion) {
        cloudMesh.rotation.y += dt * 0.006;
      }
      const cloudFade = THREE.MathUtils.clamp((curDist - 180) / 80, 0, 1);
      cloudMat.opacity = cloudFade * 0.24;
      cloudMesh.visible = cloudFade > 0.01;
      limbMat.uniforms.uStrength.value = 0.08 + cloudFade * 0.48;

      // Dynamic LOD sizing for beacons, halos, spots & flight orbs down to street-level zoom
      const lodScale = THREE.MathUtils.clamp(curAlt / 185, 0.0028, 1.15);
      for (const item of markerMeshesRef.current) {
        item.mesh.scale.setScalar(item.baseScale * lodScale);
        item.halo.scale.setScalar(item.baseScale * 0.9 * lodScale);
      }
      for (const spotItem of spotMeshesRef.current) {
        spotItem.mesh.scale.setScalar(THREE.MathUtils.clamp(lodScale * 1.1, 0.0032, 1.15));
      }
      for (let i = 0; i < pulseOrbsRef.current.length; i++) {
        const orbItem = pulseOrbsRef.current[i];
        orbItem.mesh.scale.setScalar(THREE.MathUtils.clamp(lodScale * 1.05, 0.004, 1.15));
        if (!prefersReducedMotion) {
          const t = (elapsed * orbItem.speed + orbItem.offset) % 1;
          orbItem.curve.getPointAt(t, orbItem.mesh.position);
        }
      }

      // Project crisp clickable pills for the user's Visited Cities
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 520;
      placedBoxes.length = 0;

      const maxVisitedAtDist = curDist > 280 ? 10 : curDist > 210 ? 25 : 80;
      let shownVisited = 0;

      // When zoomed deep into a city (< 1.0 units alt ~64km), let local Tourist Spot pills take priority
      const showSpotLabels = showTouristSpots && curAlt < 6.5;

      const projectLabelPill = (
        el: HTMLButtonElement | undefined,
        worldPos: THREE.Vector3,
        text: string,
        yOffset: number
      ): boolean => {
        if (!el) return false;
        const facing = worldPos.clone().normalize().dot(camDir);
        if (facing < 0.24) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return false;
        }
        projVec.copy(worldPos).project(camera);
        if (projVec.z < -1 || projVec.z > 1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return false;
        }
        const sx = (projVec.x * 0.5 + 0.5) * w;
        const sy = (-projVec.y * 0.5 + 0.5) * h;
        if (sx < 24 || sx > w - 24 || sy < 18 || sy > h - 22) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return false;
        }
        const boxW = Math.min(132, text.length * 6.8 + 18);
        const boxH = 22;
        const overlaps = placedBoxes.some(
          (b) => Math.abs(b.x - sx) < (b.w + boxW) * 0.5 && Math.abs(b.y - sy) < (b.h + boxH) * 0.72
        );
        if (overlaps) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return false;
        }
        placedBoxes.push({ x: sx, y: sy, w: boxW, h: boxH });
        const edgeAlpha = THREE.MathUtils.clamp((facing - 0.24) / 0.22, 0, 1);
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${(sy - yOffset).toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = edgeAlpha.toFixed(2);
        el.style.pointerEvents = interactive ? 'auto' : 'none';
        return true;
      };

      if (showSpotLabels) {
        for (const spotItem of spotMeshesRef.current) {
          const el = spotLabelElsRef.current.get(spotItem.spot.id);
          projectLabelPill(el, spotItem.mesh.position, spotItem.spot.name, 9);
        }
      } else {
        for (const spotItem of spotMeshesRef.current) {
          const el = spotLabelElsRef.current.get(spotItem.spot.id);
          if (el) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
          }
        }
      }

      for (const item of markerMeshesRef.current) {
        const el = labelElsRef.current.get(item.dest.id);
        if (!el) continue;
        if (shownVisited >= maxVisitedAtDist) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        if (projectLabelPill(el, item.mesh.position, item.dest.name, 11)) {
          shownVisited++;
        }
      }

      // Throttled camera altitude & zoom slider sync
      const nextAltKm = simulatedAltitudeKm(curDist);
      const nextPct = distToZoomSlider(curDist);
      if (
        (nextAltKm >= 500 && Math.abs(nextAltKm - altitudeHudRef.current) >= 40) ||
        (nextAltKm < 500 && nextAltKm !== altitudeHudRef.current)
      ) {
        altitudeHudRef.current = nextAltKm;
        setAltitudeKm(nextAltKm);
      }
      if (Math.abs(nextPct - zoomPctHudRef.current) >= 1) {
        zoomPctHudRef.current = nextPct;
        setZoomPct(nextPct);
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('dblclick', onDoubleClick);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', releaseDrag);
      window.removeEventListener('blur', onWindowBlur);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      tileManager.dispose();
      earthTex.dispose();
      specTex.dispose();
      cloudTex.dispose();
      earthGeo.dispose();
      earthMat.dispose();
      visitedBorderGeo.dispose();
      visitedBorderMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      atmosGeo.dispose();
      atmosMat.dispose();
      limbGeo.dispose();
      limbMat.dispose();
      dimStars.geo.dispose();
      dimStars.mat.dispose();
      brightStars.geo.dispose();
      brightStars.mat.dispose();
      beaconGeo.dispose();
      ringGeo.dispose();
      spotGeo.dispose();
      orbGeo.dispose();
      renderer.dispose();
    };
  }, [
    destinations,
    journeys,
    touristSpots,
    visitedIso2Set,
    showFlights,
    showRoadTrips,
    showTouristSpots,
    interactive,
    theme,
  ]);

  const handleZoom = (direction: 'in' | 'out') => {
    autoRotateRef.current = false;
    setAutoRotate(false);
    const curAlt = Math.max(MIN_ALT, goalOrbitRef.current.dist - GLOBE_RADIUS);
    const nextAlt = THREE.MathUtils.clamp(
      direction === 'in' ? curAlt * 0.65 : curAlt * 1.54,
      MIN_ALT,
      MAX_ALT
    );
    goalOrbitRef.current.dist = GLOBE_RADIUS + nextAlt;
  };

  const handleZoomSlider = (pct: number) => {
    autoRotateRef.current = false;
    setAutoRotate(false);
    setZoomPct(pct);
    goalOrbitRef.current.dist = zoomSliderToDist(pct);
  };

  const handleResetView = () => {
    autoRotateRef.current = autoRotateDefault;
    setAutoRotate(autoRotateDefault);
    goalOrbitRef.current = { lat: 20, lng: 15, dist: DEFAULT_DIST };
  };

  if (webglUnsupported) {
    return (
      <div
        className={`glass-panel flex flex-col items-center justify-center rounded-3xl p-8 text-center ${heightClassName}`}
      >
        <p className="font-display text-lg font-semibold text-cyan-300">
          3D WebGL Preview Unavailable on This Device
        </p>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          Your travel telemetry ({destinations.length} destinations, {journeys.length} journeys)
          remains fully active across Insights, Timeline, Wrapped, and Achievements.
        </p>
      </div>
    );
  }

  return (
    <div
      style={{
        background:
          'radial-gradient(ellipse at 50% 45%, #0c1f3f 0%, #050d1e 56%, #02050c 100%)',
      }}
      className={`relative w-full overflow-hidden rounded-3xl overscroll-contain ${heightClassName}`}
    >
      <div
        ref={mountRef}
        aria-label="Interactive 3D Earth travel globe"
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* Google Earth-style Projected Visited City & Tourist Spot Pills */}
      {interactive && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {sortedLabelDestinations.map((dest) => (
            <button
              key={dest.id}
              type="button"
              ref={(el) => {
                if (el) labelElsRef.current.set(dest.id, el);
                else labelElsRef.current.delete(dest.id);
              }}
              onClick={() => {
                autoRotateRef.current = false;
                setAutoRotate(false);
                goalOrbitRef.current = {
                  lat: THREE.MathUtils.clamp(dest.coords.lat, -82, 82),
                  lng: dest.coords.lng,
                  dist: Math.min(goalOrbitRef.current.dist, 101.8),
                };
                onSelectDestination?.(dest);
              }}
              style={{ opacity: 0, left: 0, top: 0 }}
              className="absolute whitespace-nowrap rounded-full border border-sky-300/35 bg-[#050d1f]/85 px-2.5 py-0.5 text-[10px] font-semibold shadow-md backdrop-blur-md transition-colors hover:border-amber-300"
            >
              <span className="text-[#f8fafc]">{dest.name}</span>
            </button>
          ))}

          {showTouristSpots &&
            touristSpots.map((spot) => (
              <button
                key={`spot-${spot.id}`}
                type="button"
                ref={(el) => {
                  if (el) spotLabelElsRef.current.set(spot.id, el);
                  else spotLabelElsRef.current.delete(spot.id);
                }}
                onClick={() => {
                  const destCoords = destinations.find((d) => d.id === spot.destinationId)?.coords;
                  const target = spot.coords ?? destCoords;
                  if (target) {
                    autoRotateRef.current = false;
                    setAutoRotate(false);
                    goalOrbitRef.current = {
                      lat: THREE.MathUtils.clamp(target.lat, -82, 82),
                      lng: target.lng,
                      dist: Math.min(goalOrbitRef.current.dist, 100.28),
                    };
                  }
                  onSelectTouristSpot?.(spot);
                }}
                style={{ opacity: 0, left: 0, top: 0 }}
                className="absolute whitespace-nowrap rounded-full border border-teal-300/45 bg-[#051a1d]/90 px-2 py-0.5 text-[10px] font-semibold shadow-md backdrop-blur-md transition-colors hover:border-amber-300"
              >
                <span className="text-[#5eead4]">{spot.name}</span>
              </button>
            ))}
        </div>
      )}

      {interactive && (
        <div className="pointer-events-none absolute bottom-4 left-4 flex flex-wrap items-center gap-2 rounded-xl border border-sky-300/25 bg-[#050d1f]/80 px-3 py-1.5 text-[11px] shadow-lg backdrop-blur-md">
          <span className="inline-flex items-center gap-1 font-mono-telemetry text-[#cbd5e1]">
            <Compass className="h-3 w-3 text-[#38bdf8]" />
            Alt {altitudeKm.toLocaleString()} km
          </span>
          {hoverTelemetry && (
            <>
              <span className="text-[#64748b]">·</span>
              <span className="font-mono-telemetry text-[#f1f5f9]">
                {Math.abs(hoverTelemetry.lat).toFixed(2)}° {hoverTelemetry.lat >= 0 ? 'N' : 'S'},{' '}
                {Math.abs(hoverTelemetry.lng).toFixed(2)}° {hoverTelemetry.lng >= 0 ? 'E' : 'W'}
              </span>
              {hoverTelemetry.country && (
                <span className="font-semibold text-[#38bdf8]">· {hoverTelemetry.country}</span>
              )}
            </>
          )}
        </div>
      )}

      {interactive && (
        <div className="pointer-events-auto absolute bottom-4 right-4 flex items-center gap-1.5 rounded-2xl border border-sky-300/25 bg-[#050d1f]/80 p-1.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            aria-label={autoRotate ? 'Pause globe rotation' : 'Resume globe rotation'}
            title={autoRotate ? 'Pause rotation' : 'Play rotation'}
            className="rounded-xl p-2 text-[#e2e8f0] transition hover:bg-sky-400/20 hover:text-[#38bdf8]"
          >
            {autoRotate ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => handleZoom('out')}
            aria-label="Zoom out"
            title="Zoom out"
            className="rounded-xl p-2 text-[#e2e8f0] transition hover:bg-sky-400/20 hover:text-[#38bdf8]"
          >
            <Minus className="h-4 w-4" />
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={zoomPct}
            onChange={(e) => handleZoomSlider(Number(e.target.value))}
            aria-label="Globe zoom level"
            className="hidden w-20 cursor-pointer accent-sky-400 sm:block"
          />
          <button
            type="button"
            onClick={() => handleZoom('in')}
            aria-label="Zoom in"
            title="Zoom in"
            className="rounded-xl p-2 text-[#e2e8f0] transition hover:bg-sky-400/20 hover:text-[#38bdf8]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset camera view"
            title="Reset view"
            className="rounded-xl p-2 text-[#e2e8f0] transition hover:bg-sky-400/20 hover:text-[#38bdf8]"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
