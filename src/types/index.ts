export interface BoxParams {
  width: number;
  height: number;
  depth: number;
}

export interface CylinderParams {
  radius: number;
  height: number;
  segments: number;
}

export interface SphereParams {
  radius: number;
  segments: number;
}

export interface TubeParams {
  outerRadius: number;
  innerRadius: number;
  height: number;
  segments: number;
}

export type ShapeParams = BoxParams | CylinderParams | SphereParams | TubeParams;

export type ShapeType = 'box' | 'cylinder' | 'sphere' | 'tube';
export type Operation = 'add' | 'subtract' | 'intersect';
export type ViewMode = 'combined' | 'individual' | 'wireframe';

export interface Shape {
  id: string;
  type: ShapeType;
  operation: Operation;
  label: string;
  params: ShapeParams;
  position: [number, number, number];
  rotation: [number, number, number];
  visible: boolean;
  locked: boolean;
}

export interface Template {
  name: string;
  description: string;
  shapes: Omit<Shape, 'id'>[];
}
