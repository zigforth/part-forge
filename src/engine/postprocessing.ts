/** Post-processing pipeline — bloom + tone mapping
 *  Ported from InfraGalaxy bloom setup */

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export interface PostProcessing {
  composer: EffectComposer;
  bloom: UnrealBloomPass;
}

export function createPostProcessing(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
): PostProcessing {
  // Enable tone mapping for cinematic look
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(size.x, size.y),
    0.4,   // strength
    0.5,   // radius
    0.35,  // threshold
  );
  composer.addPass(bloom);

  return { composer, bloom };
}

export function resizePostProcessing(pp: PostProcessing, width: number, height: number): void {
  pp.composer.setSize(width, height);
}
