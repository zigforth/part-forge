import * as THREE from 'three';
import type { Shape, BoxParams, CylinderParams, SphereParams, TubeParams } from '../types';

export function buildGeometry(shape: Shape): THREE.BufferGeometry {
  const p = shape.params;
  let geo: THREE.BufferGeometry;

  switch (shape.type) {
    case 'box': {
      const { width, height, depth } = p as BoxParams;
      geo = new THREE.BoxGeometry(width, height, depth);
      break;
    }
    case 'cylinder': {
      const { radius, height, segments } = p as CylinderParams;
      geo = new THREE.CylinderGeometry(radius, radius, height, segments);
      break;
    }
    case 'sphere': {
      const { radius, segments } = p as SphereParams;
      geo = new THREE.SphereGeometry(radius, segments, segments);
      break;
    }
    case 'tube': {
      const { outerRadius, innerRadius, height, segments } = p as TubeParams;
      const outerGeo = new THREE.CylinderGeometry(outerRadius, outerRadius, height, segments);
      const innerGeo = new THREE.CylinderGeometry(innerRadius, innerRadius, height + 2, segments);
      // For tube, we'll handle the subtraction in CSG. Return outer here.
      // The inner will be created as a separate subtract operation in the CSG engine.
      geo = outerGeo;
      innerGeo.dispose();
      break;
    }
    default:
      geo = new THREE.BoxGeometry(10, 10, 10);
  }

  // Apply position and rotation
  const mat = new THREE.Matrix4();
  const euler = new THREE.Euler(
    THREE.MathUtils.degToRad(shape.rotation[0]),
    THREE.MathUtils.degToRad(shape.rotation[1]),
    THREE.MathUtils.degToRad(shape.rotation[2])
  );
  mat.compose(
    new THREE.Vector3(...shape.position),
    new THREE.Quaternion().setFromEuler(euler),
    new THREE.Vector3(1, 1, 1)
  );
  geo.applyMatrix4(mat);

  return geo;
}
