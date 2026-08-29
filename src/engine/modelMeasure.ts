import * as THREE from 'three';
import { deriveUnits, type Axis } from './rackGrid';

/** Everything the library needs to know about an imported mesh. */
export interface Measured {
  /** Parsed geometry, untouched — the placer decides the anchor, not the importer. */
  geometry: THREE.BufferGeometry;
  /** Bounding-box extent in mm. */
  size: { x: number; y: number; z: number };
  /** Bounding-box corner in the file's own coordinates. */
  min: { x: number; y: number; z: number };
  units: number;
  unitsAxis: Axis;
  unitsConfident: boolean;
  /** Solid volume in mm³ — feeds the filament estimate. Meaningless if the mesh isn't closed. */
  volumeMm3: number;
  triangles: number;
}

/**
 * Signed-tetrahedron volume: sum p1 · (p2 × p3) / 6 over every triangle.
 * Only correct for a closed, consistently-wound mesh — which a printable model should be.
 */
export function meshVolumeMm3(geo: THREE.BufferGeometry): number {
  const pos = geo.getAttribute('position');
  if (!pos) return 0;
  const index = geo.getIndex();
  const triangles = index ? index.count / 3 : pos.count / 3;

  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const p3 = new THREE.Vector3();
  const cross = new THREE.Vector3();
  let total = 0;

  for (let t = 0; t < triangles; t++) {
    const a = index ? index.getX(t * 3) : t * 3;
    const b = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const c = index ? index.getX(t * 3 + 2) : t * 3 + 2;

    p1.fromBufferAttribute(pos, a);
    p2.fromBufferAttribute(pos, b);
    p3.fromBufferAttribute(pos, c);

    cross.crossVectors(p2, p3);
    total += p1.dot(cross) / 6;
  }

  return Math.abs(total);
}

/** Measure a geometry: bounds, rack units, volume, triangle count. */
export function measureGeometry(geometry: THREE.BufferGeometry): Measured {
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox;
  if (!bb) throw new Error('Model has no geometry to measure');

  const size = {
    x: bb.max.x - bb.min.x,
    y: bb.max.y - bb.min.y,
    z: bb.max.z - bb.min.z,
  };

  if (size.x === 0 && size.y === 0 && size.z === 0) {
    throw new Error('Model contains no vertices');
  }

  const fit = deriveUnits(size);
  const pos = geometry.getAttribute('position');
  const index = geometry.getIndex();

  return {
    geometry,
    size,
    min: { x: bb.min.x, y: bb.min.y, z: bb.min.z },
    units: fit.units,
    unitsAxis: fit.axis,
    unitsConfident: fit.confident,
    volumeMm3: meshVolumeMm3(geometry),
    triangles: index ? index.count / 3 : pos ? pos.count / 3 : 0,
  };
}