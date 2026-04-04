/** Starfield background — 30k points with twinkle animation
 *  Ported from InfraGalaxy starfield.ts */

import * as THREE from 'three';
import { STAR_VERTEX, STAR_FRAGMENT } from './shaders';

export interface Starfield {
  points: THREE.Points;
  uniforms: Record<string, THREE.IUniform>;
}

export function createStarfield(count = 30000): Starfield {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const sizes = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    // Distribute in a large sphere shell
    const r = 400 + Math.random() * 1200;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);

    seeds[i] = Math.random();
    // Most stars small, few bright
    sizes[i] = Math.random() < 0.02 ? 2.0 + Math.random() * 1.5 : 0.4 + Math.random() * 0.8;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    uSizeMult: { value: 1.0 },
    uTwinkleSpeed: { value: 1.0 },
    uTwinkleAmount: { value: 0.3 },
    uOpacity: { value: 0.8 },
    uWarmth: { value: 1.0 },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader: STAR_VERTEX,
    fragmentShader: STAR_FRAGMENT,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);

  return { points, uniforms };
}

export function updateStarfield(starfield: Starfield, time: number): void {
  starfield.uniforms.uTime.value = time;
}
