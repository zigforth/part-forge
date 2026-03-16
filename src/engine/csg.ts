import * as THREE from 'three';
import { ADDITION, SUBTRACTION, INTERSECTION, Evaluator, Brush } from 'three-bvh-csg';
import type { Shape } from '../types';
import { buildGeometry } from './geometry';

const evaluator = new Evaluator();

export function computeCSG(shapes: Shape[]): THREE.BufferGeometry | null {
  const visible = shapes.filter((s) => s.visible);
  if (visible.length === 0) return null;

  const addShapes = visible.filter((s) => s.operation === 'add');
  const subtractShapes = visible.filter((s) => s.operation === 'subtract');
  const intersectShapes = visible.filter((s) => s.operation === 'intersect');

  if (addShapes.length === 0) return null;

  // Union all add shapes
  let result: Brush | null = null;
  for (const shape of addShapes) {
    const geo = buildGeometry(shape);
    const brush = new Brush(geo);
    brush.updateMatrixWorld();

    if (!result) {
      result = brush;
    } else {
      const res: Brush = evaluator.evaluate(result, brush, ADDITION);
      result = new Brush(res.geometry);
      result.updateMatrixWorld();
    }
  }

  if (!result) return null;

  // Apply subtractions
  for (const shape of subtractShapes) {
    const geo = buildGeometry(shape);
    const brush = new Brush(geo);
    brush.updateMatrixWorld();

    const res: Brush = evaluator.evaluate(result, brush, SUBTRACTION);
    result = new Brush(res.geometry);
    result.updateMatrixWorld();
  }

  // Apply intersections
  for (const shape of intersectShapes) {
    const geo = buildGeometry(shape);
    const brush = new Brush(geo);
    brush.updateMatrixWorld();

    const res: Brush = evaluator.evaluate(result, brush, INTERSECTION);
    result = new Brush(res.geometry);
    result.updateMatrixWorld();
  }

  return result.geometry;
}
