import * as THREE from 'three';
import { computeCSG } from '../engine/csg';
import { buildGeometry } from '../engine/geometry';
import { colors, operationColors } from '../theme/tokens';
import type { RenderContext, SceneState } from './types';

/**
 * Single-part editing modes: combined, individual, wireframe.
 *
 * Also the fall-through for viewMode 'assembly' with no assembly loaded — it sets
 * group visibility and draws nothing, which is what the original did.
 */
export function renderPart(ctx: RenderContext, state: SceneState) {
  const { meshGroup, assemblyGroup } = ctx;
  const { shapes, viewMode, selectedId } = state;

  meshGroup.visible = true;
  assemblyGroup.visible = false;

  if (viewMode === 'combined' || viewMode === 'wireframe') {
    try {
      const geo = computeCSG(shapes);
      if (geo) {
        if (viewMode === 'combined') {
          const mat = new THREE.MeshStandardMaterial({
            color: colors.amber,
            roughness: 0.4,
            metalness: 0.3,
          });
          meshGroup.add(new THREE.Mesh(geo, mat));

          // Edge overlay — amber edges glow with bloom
          const edges = new THREE.EdgesGeometry(geo, 15);
          const line = new THREE.LineSegments(
            edges,
            new THREE.LineBasicMaterial({
              color: 0xd4a017,
              opacity: 0.6,
              transparent: true,
            }),
          );
          meshGroup.add(line);
        } else {
          const wireMat = new THREE.MeshBasicMaterial({
            color: colors.amber,
            wireframe: true,
            opacity: 0.6,
            transparent: true,
          });
          meshGroup.add(new THREE.Mesh(geo, wireMat));
        }
      }
    } catch (e) {
      console.warn('CSG computation failed:', e);
    }

    if (viewMode === 'wireframe') {
      for (const shape of shapes.filter((s) => s.visible)) {
        const geo = buildGeometry(shape);
        const mat = new THREE.MeshBasicMaterial({
          color: operationColors[shape.operation],
          wireframe: true,
          opacity: 0.2,
          transparent: true,
        });
        meshGroup.add(new THREE.Mesh(geo, mat));
      }
    }
  } else if (viewMode === 'individual') {
    for (const shape of shapes.filter((s) => s.visible)) {
      const geo = buildGeometry(shape);
      const isSelected = shape.id === selectedId;
      const mat = new THREE.MeshPhongMaterial({
        color: isSelected ? colors.white : operationColors[shape.operation],
        specular: 0x222222,
        shininess: 30,
        opacity: isSelected ? 0.9 : shape.operation === 'add' ? 0.6 : 0.4,
        transparent: true,
        depthWrite: false,
      });
      meshGroup.add(new THREE.Mesh(geo, mat));
    }
  }
}