import * as THREE from 'three';
import { ADDITION, SUBTRACTION, INTERSECTION, Evaluator, Brush } from 'three-bvh-csg';
import type { Shape } from '../types';
import { buildGeometry } from './geometry';

const evaluator = new Evaluator();

const opMap = {
  add: ADDITION,
  subtract: SUBTRACTION,
  intersect: INTERSECTION,
} as const;

export function computeCSG(shapes: Shape[]): THREE.BufferGeometry | null {
  const visible = shapes.filter((s) => s.visible);
  if (visible.length === 0) return null;

  // Process in order: first shape is the base, then apply operations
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
      const newResult = evaluator.evaluate(result, brush, ADDITION);
      result = new Brush(newResult.geometry);
      result.updateMatrixWorld();
    }
  }

  if (!result) return null;

  // Apply subtractions
  for (const shape of subtractShapes) {
    const geo = buildGeometry(shape);
    const brush = new Brush(geo);
    brush.updateMatrixWorld();

    const newResult = evaluator.evaluate(result, brush, SUBTRACTION);
    result = new Brush(newResult.geometry);
    result.updateMatrixWorld();
  }

  // Apply intersections
  for (const shape of intersectShapes) {
    const geo = buildGeometry(shape);
    const brush = new Brush(geo);
    brush.updateMatrixWorld();

    const newResult = evaluator.evaluate(result, brush, INTERSECTION);
    result = new Brush(newResult.geometry);
    result.updateMatrixWorld();
  }

  return result.geometry;
}
