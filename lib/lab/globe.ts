import { geoContains } from "d3-geo";
import { feature } from "topojson-client";
import * as THREE from "three";
import landTopo from "world-atlas/land-110m.json";

const topology = landTopo as unknown as Parameters<typeof feature>[0];
const landObject = (landTopo as unknown as { objects: { land: Parameters<typeof feature>[1] } })
  .objects.land;
const land = feature(topology, landObject) as unknown as Parameters<typeof geoContains>[0];

export function isLand(lon: number, lat: number): boolean {
  return geoContains(land, [lon, lat]);
}

export function latLonToXyz(lat: number, lon: number, radius: number): [number, number, number] {
  const phi = (lat * Math.PI) / 180;
  const lambda = (lon * Math.PI) / 180;
  const cosPhi = Math.cos(phi);

  return [
    radius * cosPhi * Math.cos(lambda),
    radius * Math.sin(phi),
    radius * cosPhi * Math.sin(lambda),
  ];
}

const geometryCache = new Map<number, THREE.BufferGeometry>();

export function getGlobeGeometry(pointCount: number): THREE.BufferGeometry {
  const cached = geometryCache.get(pointCount);
  if (cached) return cached;

  const positions = new Float32Array(pointCount * 3);
  const landMask = new Float32Array(pointCount);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const radius = 1.55;

  for (let i = 0; i < pointCount; i++) {
    const y = 1 - (i / Math.max(1, pointCount - 1)) * 2;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const x = Math.cos(theta) * ring;
    const z = Math.sin(theta) * ring;

    const lat = (Math.asin(y) * 180) / Math.PI;
    const lon = (Math.atan2(z, x) * 180) / Math.PI;

    positions[i * 3] = x * radius;
    positions[i * 3 + 1] = y * radius;
    positions[i * 3 + 2] = z * radius;
    landMask[i] = isLand(lon, lat) ? 1 : 0;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aLand", new THREE.BufferAttribute(landMask, 1));
  geometry.computeBoundingSphere();

  geometryCache.set(pointCount, geometry);
  return geometry;
}

export function disposeGlobeGeometryCache(): void {
  geometryCache.forEach((geometry) => geometry.dispose());
  geometryCache.clear();
}
