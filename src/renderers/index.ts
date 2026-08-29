import * as THREE from 'three';
import { renderAssembly } from './assembly';
import { renderPrint } from './print';
import { renderPart } from './part';
import type { RenderContext, SceneState } from './types';

export type { RenderContext, SceneState } from './types';

/** Dispose and detach everything in a group. */
export function clearGroup(g: THREE.Group) {
  while (g.children.length > 0) {
    const child = g.children[0] as THREE.Mesh;
    // Library geometries are shared across placements and rebuilds — the
    // library store owns their lifetime, so a scene teardown must not free them.
    if (!child.userData.sharedGeometry) child.geometry?.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else (child.material as THREE.Material).dispose();
    }
    g.remove(child);
  }
}

/**
 * Draw the scene for the current view mode.
 *
 * Assembly mode falls through to the part renderer when no assembly is loaded,
 * matching the original behaviour.
 */
export function renderScene(ctx: RenderContext, state: SceneState) {
  ctx.shaderUniforms.length = 0;
  clearGroup(ctx.meshGroup);
  clearGroup(ctx.assemblyGroup);

  if (state.viewMode === 'assembly' && state.assembly) {
    renderAssembly(ctx, state);
  } else if (state.viewMode === 'print') {
    renderPrint(ctx, state);
  } else {
    renderPart(ctx, state);
  }
}