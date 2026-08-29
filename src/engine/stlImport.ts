import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { measureGeometry, type Measured } from './modelMeasure';

/** Parse STL bytes (binary or ASCII — STLLoader sniffs) and measure the result. */
export function parseStl(data: ArrayBuffer): Measured {
  const geometry = new STLLoader().parse(data);
  return measureGeometry(geometry);
}