import type * as THREE from 'three';
import type { Shape, ViewMode, Assembly } from '../types';

/**
 * The mutable scene handles a renderer draws into. The scene host owns these;
 * renderers only add to them (clearing is the host's job, via clearGroup).
 */
export interface RenderContext {
  /** Single-part group — combined / individual / wireframe / print all draw here. */
  meshGroup: THREE.Group;
  /** Assembly group — parts positioned in world space. */
  assemblyGroup: THREE.Group;
  /**
   * Shader uniforms needing a per-frame uTime update. Renderers push any
   * ShaderMaterial uniforms they create; the host's render loop drives them.
   */
  shaderUniforms: Array<{ uTime: THREE.IUniform }>;
}

/** The slice of store state renderers read. Kept explicit so renderers don't import the store. */
export interface SceneState {
  shapes: Shape[];
  viewMode: ViewMode;
  selectedId: string | null;
  assembly: Assembly | null;
  activePartId: string | null;
  /** Library geometries by asset id, for mesh parts. Owned by the library store — never disposed here. */
  meshGeometries: Record<string, THREE.BufferGeometry>;
}