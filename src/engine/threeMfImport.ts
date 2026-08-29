import * as THREE from 'three';
import { ThreeMFLoader } from 'three/examples/jsm/loaders/3MFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { measureGeometry, type Measured } from './modelMeasure';

export interface NamedModel extends Measured {
  /** Object name from the 3MF, or a positional fallback. */
  name: string;
}

/**
 * Strip a geometry down to position + normal, non-indexed.
 *
 * mergeGeometries refuses to merge geometries whose attribute sets differ, and Bambu
 * plates mix objects that do and don't carry uv/colour. Normalising first is what makes
 * a multi-mesh build item mergeable at all.
 */
function normalizeForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geo.index ? geo.toNonIndexed() : geo.clone();
  const position = flat.getAttribute('position');

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', position);
  const normal = flat.getAttribute('normal');
  if (normal) out.setAttribute('normal', normal);
  else out.computeVertexNormals();

  return out;
}

/** Collect every mesh under an object, baked into world space. */
function collectGeometries(root: THREE.Object3D): THREE.BufferGeometry[] {
  const geos: THREE.BufferGeometry[] = [];
  root.updateMatrixWorld(true);

  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const g = normalizeForMerge(mesh.geometry);
    g.applyMatrix4(mesh.matrixWorld);
    geos.push(g);
  });

  return geos;
}

/**
 * Parse a 3MF and return one model per build item.
 *
 * A Bambu plate holds several objects, so this is inherently multi-result — unlike STL,
 * which is always a single mesh. Names come from the 3MF metadata where present.
 */
export function parse3mf(data: ArrayBuffer): NamedModel[] {
  const group = new ThreeMFLoader().parse(data);
  group.updateMatrixWorld(true);

  // Build items are the group's direct children; fall back to the group itself
  // if the loader returned a flat single object.
  const items: THREE.Object3D[] = group.children.length > 0 ? group.children : [group];

  const models: NamedModel[] = [];
  const usedNames = new Map<string, number>();

  for (const item of items) {
    const geos = collectGeometries(item);
    if (geos.length === 0) continue;

    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!merged) continue;

    let name = item.name?.trim() || `object ${models.length + 1}`;
    const seen = usedNames.get(name) ?? 0;
    usedNames.set(name, seen + 1);
    if (seen > 0) name = `${name} (${seen + 1})`;

    try {
      models.push({ name, ...measureGeometry(merged) });
    } catch {
      // A build item with no measurable geometry is skipped rather than failing the file
    }
  }

  if (models.length === 0) {
    throw new Error('3MF parsed but contained no meshes');
  }

  return models;
}