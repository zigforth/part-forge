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
export type ViewMode = 'combined' | 'individual' | 'wireframe' | 'assembly' | 'print';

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

// --- Assembly types ---

export type JoinType = 'bolt' | 'tab' | 'magnet' | 'press-fit';

export interface PrintBed {
  x: number;
  y: number;
  z: number;
}

export interface Part {
  id: string;
  name: string;
  shapes: Shape[];
  /** Position of this part in assembly world space */
  position: [number, number, number];
  /** Rotation of this part in assembly world space (degrees) */
  rotation: [number, number, number];
  /** Print bed dimensions for this part (mm) */
  printBed: PrintBed;
}

export interface Join {
  id: string;
  partA: string;
  partB: string;
  type: JoinType;
  /** Connection points in world space */
  points: [number, number, number][];
}

export interface Assembly {
  id: string;
  name: string;
  parts: Part[];
  joins: Join[];
}
