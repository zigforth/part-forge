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

interface PartBase {
  id: string;
  name: string;
  /** Position of this part in assembly world space */
  position: [number, number, number];
  /** Rotation of this part in assembly world space (degrees) */
  rotation: [number, number, number];
  /** Print bed dimensions for this part (mm) */
  printBed: PrintBed;
}

/** A part built from CSG shapes in the editor — the original Part Forge behaviour. */
export interface ShapePart extends PartBase {
  kind: 'shapes';
  shapes: Shape[];
}

/** A part backed by an imported mesh from the rack library. */
export interface MeshPart extends PartBase {
  kind: 'mesh';
  /** Key into the library store; the geometry lives there, shared across placements. */
  assetId: string;
  /** Bounding size snapshot (mm) so the part can render a ghost if the asset is gone. */
  sizeMm: { x: number; y: number; z: number };
}

export type Part = ShapePart | MeshPart;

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

// --- Rack library types ---

/** Where a library part came from, so the print register still means something later. */
export interface PartSource {
  url?: string;
  author?: string;
  /** Material, infill, supports, orientation — free text, filled in as you print. */
  printNotes?: string;
}

/**
 * An imported STL in the rack library. Metadata only and safe to serialize —
 * the geometry itself is held separately in the library store.
 */
export interface LibraryAsset {
  id: string;
  /** Editable display name. Defaults to the filename. */
  name: string;
  fileName: string;
  /** Bounding-box extent in mm. */
  size: { x: number; y: number; z: number };
  /** Rack units tall, auto-derived at import and overridable. */
  units: number;
  /** Which axis was read as the rack-face height. */
  unitsAxis: 'x' | 'y' | 'z';
  /** False when the height didn't land near a whole U — the UI should ask. */
  unitsConfident: boolean;
  /** Solid volume in mm³, for the filament estimate. */
  volumeMm3: number;
  triangles: number;
  /** Small PNG data URL rendered at import. Absent if the render failed. */
  thumbnail?: string;
  source: PartSource;
}
