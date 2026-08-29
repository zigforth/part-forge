import * as THREE from 'three';
import { buildGeometry } from '../engine/geometry';
import { colors, operationColors } from '../theme/tokens';
import type { PrintBed } from '../types';
import type { RenderContext, SceneState } from './types';

const DEFAULT_BED: PrintBed = { x: 256, y: 256, z: 256 };

/** Print view — one part against its bed envelope, oversize shapes flagged red. */
export function renderPrint(ctx: RenderContext, state: SceneState) {
  const { meshGroup, assemblyGroup } = ctx;
  const { shapes, selectedId, assembly, activePartId } = state;

  meshGroup.visible = true;
  assemblyGroup.visible = false;

  // Bed comes from the active part when there is one, else the default envelope
  let bed = DEFAULT_BED;
  if (assembly && activePartId) {
    const part = assembly.parts.find((p) => p.id === activePartId);
    if (part) bed = part.printBed;
  }

  const bedGeo = new THREE.BoxGeometry(bed.x, bed.y, bed.z);
  const bedMat = new THREE.MeshBasicMaterial({
    color: colors.bedGhost,
    wireframe: true,
    opacity: 0.15,
    transparent: true,
  });
  const bedMesh = new THREE.Mesh(bedGeo, bedMat);
  bedMesh.position.set(0, bed.y / 2, 0);
  meshGroup.add(bedMesh);

  // Check if any shape exceeds bed bounds and warn
  for (const shape of shapes.filter((s) => s.visible)) {
    const geo = buildGeometry(shape);
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const exceeds =
      bb.max.x - bb.min.x > bed.x ||
      bb.max.y - bb.min.y > bed.y ||
      bb.max.z - bb.min.z > bed.z;

    const isSelected = shape.id === selectedId;

    if (exceeds) {
      // Red warning material
      const mat = new THREE.MeshPhongMaterial({
        color: colors.bedWarn,
        specular: 0x442222,
        shininess: 30,
        opacity: 0.7,
        transparent: true,
      });
      meshGroup.add(new THREE.Mesh(geo, mat));
    } else {
      const mat = new THREE.MeshPhongMaterial({
        color: isSelected ? colors.white : operationColors[shape.operation],
        specular: 0x554400,
        shininess: 40,
        opacity: isSelected ? 0.9 : 0.8,
        transparent: isSelected,
      });
      meshGroup.add(new THREE.Mesh(geo, mat));
    }
  }
}