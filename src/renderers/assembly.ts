import * as THREE from 'three';
import { computeCSG } from '../engine/csg';
import {
  PART_GLOW_VERTEX,
  PART_GLOW_FRAGMENT,
  PART_HALO_VERTEX,
  PART_HALO_FRAGMENT,
  JOIN_VERTEX,
  JOIN_FRAGMENT,
} from '../engine/shaders';
import { colors } from '../theme/tokens';
import type { Part } from '../types';
import type { RenderContext, SceneState } from './types';

/** Apply a part's world transform and tag it for raycast hit-testing. */
function placePart(mesh: THREE.Mesh, part: Part) {
  mesh.position.set(...part.position);
  mesh.rotation.set(
    part.rotation[0] * Math.PI / 180,
    part.rotation[1] * Math.PI / 180,
    part.rotation[2] * Math.PI / 180,
  );
  mesh.userData.partId = part.id;
}

/**
 * Resolve a part to drawable geometry.
 *
 * Shape parts CSG their shapes (a fresh geometry the scene owns); mesh parts borrow the
 * library's geometry (shared — flagged so clearGroup leaves it alone), falling back to a
 * ghost box at the recorded size when the asset has been removed.
 */
function geometryForPart(
  part: Part,
  state: SceneState,
): { geo: THREE.BufferGeometry; shared: boolean; ghost: boolean } | null {
  if (part.kind === 'mesh') {
    const libGeo = state.meshGeometries[part.assetId];
    if (libGeo) return { geo: libGeo, shared: true, ghost: false };
    const ghost = new THREE.BoxGeometry(part.sizeMm.x, part.sizeMm.y, part.sizeMm.z);
    ghost.translate(0, part.sizeMm.y / 2, 0); // match the bottom-centre anchor of real assets
    return { geo: ghost, shared: false, ghost: true };
  }
  if (part.shapes.length === 0) return null;
  const geo = computeCSG(part.shapes);
  return geo ? { geo, shared: false, ghost: false } : null;
}

/** Assembly view — every part drawn at its world-space transform, active one highlighted. */
export function renderAssembly(ctx: RenderContext, state: SceneState) {
  const { meshGroup, assemblyGroup, shaderUniforms } = ctx;
  const { assembly, activePartId } = state;
  if (!assembly) return;

  meshGroup.visible = false;
  assemblyGroup.visible = true;

  for (const part of assembly.parts) {
    try {
      const resolved = geometryForPart(part, state);
      if (!resolved) continue;
      const { geo, shared, ghost } = resolved;

      const isActive = part.id === activePartId;
      // A ghost (mesh part whose asset was removed) reads as a warning, active or not
      const partColor = new THREE.Color(
        ghost ? colors.bedWarn : isActive ? colors.amber : colors.partInactive,
      );

      if (isActive) {
        // Active part: Fresnel glow material
        const uniforms = {
          uColor: { value: partColor },
          uTime: { value: 0 },
          uIntensity: { value: 1.0 },
          uBreathRate: { value: 3.8 },
        };
        const mat = new THREE.ShaderMaterial({
          vertexShader: PART_GLOW_VERTEX,
          fragmentShader: PART_GLOW_FRAGMENT,
          uniforms,
          transparent: true,
        });
        shaderUniforms.push(uniforms);

        const mesh = new THREE.Mesh(geo, mat);
        mesh.userData.sharedGeometry = shared;
        placePart(mesh, part);
        assemblyGroup.add(mesh);

        // Halo around active part
        const haloGeo = geo.clone();
        const haloUniforms = {
          uColor: { value: partColor },
          uTime: { value: 0 },
          uPower: { value: 2.2 },
          uAlpha: { value: 0.15 },
        };
        const haloMat = new THREE.ShaderMaterial({
          vertexShader: PART_HALO_VERTEX,
          fragmentShader: PART_HALO_FRAGMENT,
          uniforms: haloUniforms,
          transparent: true,
          side: THREE.BackSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        shaderUniforms.push(haloUniforms);
        const haloMesh = new THREE.Mesh(haloGeo, haloMat);
        haloMesh.scale.multiplyScalar(1.08);
        haloMesh.position.copy(mesh.position);
        haloMesh.rotation.copy(mesh.rotation);
        haloMesh.userData.partId = part.id; // grabbing the glow grabs the part
        assemblyGroup.add(haloMesh);
      } else {
        // Inactive part: semi-transparent standard material.
        // Mesh parts stay solider than shape parts — a rack of 0.3-alpha frames
        // with depthWrite off turns to mush once real geometry is in the scene.
        const isMesh = part.kind === 'mesh';
        const mat = new THREE.MeshStandardMaterial({
          color: partColor,
          roughness: 0.6,
          metalness: 0.2,
          opacity: isMesh ? 0.85 : 0.3,
          transparent: true,
          depthWrite: isMesh,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.userData.sharedGeometry = shared;
        placePart(mesh, part);
        assemblyGroup.add(mesh);
      }
    } catch (e) {
      console.warn(`CSG failed for part ${part.name}:`, e);
    }
  }

  // Render join points
  for (const join of assembly.joins) {
    const joinColor = new THREE.Color(colors.joinCyan);
    for (const point of join.points) {
      const joinGeo = new THREE.SphereGeometry(2, 16, 16);
      const joinUniforms = {
        uColor: { value: joinColor },
        uTime: { value: 0 },
      };
      const joinMat = new THREE.ShaderMaterial({
        vertexShader: JOIN_VERTEX,
        fragmentShader: JOIN_FRAGMENT,
        uniforms: joinUniforms,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      shaderUniforms.push(joinUniforms);
      const joinMesh = new THREE.Mesh(joinGeo, joinMat);
      joinMesh.position.set(...point);
      assemblyGroup.add(joinMesh);
    }
  }
}