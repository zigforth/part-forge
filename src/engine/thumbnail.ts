import * as THREE from 'three';
import { colors } from '../theme/tokens';

const SIZE = 128;

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;

/** One hidden renderer reused for every thumbnail — contexts are a scarce resource. */
function ensureRig() {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(SIZE, SIZE);

  scene = new THREE.Scene();
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(1, 1.4, 1.2);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x8899cc, 0.5);
  fill.position.set(-1, -0.4, -0.8);
  scene.add(fill);
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));

  camera = new THREE.PerspectiveCamera(32, 1, 0.1, 10000);
}

/**
 * Render a small isometric-ish preview of a geometry to a PNG data URL.
 * Never throws — a thumbnail is decoration, not data.
 */
export function thumbnailFor(geometry: THREE.BufferGeometry): string | undefined {
  try {
    ensureRig();
    if (!renderer || !scene || !camera) return undefined;

    const mat = new THREE.MeshStandardMaterial({
      color: colors.amber,
      roughness: 0.55,
      metalness: 0.15,
    });
    const mesh = new THREE.Mesh(geometry, mat);
    scene.add(mesh);

    geometry.computeBoundingSphere();
    const sphere = geometry.boundingSphere;
    const r = sphere ? Math.max(sphere.radius, 1) : 1;
    const c = sphere ? sphere.center : new THREE.Vector3();

    camera.position.set(c.x + r * 1.9, c.y + r * 1.5, c.z + r * 1.9);
    camera.lookAt(c);

    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/png');

    scene.remove(mesh);
    mat.dispose(); // geometry belongs to the library — leave it alone

    return url;
  } catch {
    return undefined;
  }
}