import { create } from 'zustand';
import type { Shape, ShapeType, Operation, ViewMode, ShapeParams, Assembly, Part, Join, JoinType, PrintBed } from '../types';

let nextId = 1;
const genId = () => `shape_${nextId++}`;

let nextPartId = 1;
const genPartId = () => `part_${nextPartId++}`;

let nextJoinId = 1;
const genJoinId = () => `join_${nextJoinId++}`;

let nextAssemblyId = 1;
const genAssemblyId = () => `assembly_${nextAssemblyId++}`;

const DEFAULT_PRINT_BED: PrintBed = { x: 256, y: 256, z: 256 };

const defaultParams: Record<ShapeType, ShapeParams> = {
  box: { width: 20, height: 10, depth: 20 },
  cylinder: { radius: 5, height: 10, segments: 32 },
  sphere: { radius: 8, segments: 24 },
  tube: { outerRadius: 6, innerRadius: 4, height: 10, segments: 32 },
};

const defaultLabels: Record<ShapeType, string> = {
  box: 'Box',
  cylinder: 'Cylinder',
  sphere: 'Sphere',
  tube: 'Tube',
};

interface PartStore {
  shapes: Shape[];
  selectedId: string | null;
  viewMode: ViewMode;
  showGrid: boolean;
  showAxes: boolean;
  csgStale: number;

  history: Shape[][];
  historyIndex: number;

  addShape: (type: ShapeType, op?: Operation) => void;
  updateShape: (id: string, updates: Partial<Shape>) => void;
  updateShapeParam: (id: string, param: string, value: number) => void;
  deleteShape: (id: string) => void;
  duplicateShape: (id: string) => void;
  moveShape: (id: string, direction: -1 | 1) => void;
  setSelected: (id: string | null) => void;
  setViewMode: (mode: ViewMode) => void;
  toggleGrid: () => void;
  toggleAxes: () => void;
  loadShapes: (shapes: Omit<Shape, 'id'>[]) => void;
  clearAll: () => void;

  undo: () => void;
  redo: () => void;
  pushHistory: () => void;

  exportJSON: () => string;
  importJSON: (json: string) => void;

  // Assembly
  assembly: Assembly | null;
  activePartId: string | null;

  createAssembly: (name: string) => void;
  addPart: (name: string) => void;
  /** Place a library mesh in the assembly, creating the assembly if none exists. */
  addMeshPart: (
    name: string,
    assetId: string,
    sizeMm: { x: number; y: number; z: number },
    position: [number, number, number],
  ) => void;
  removePart: (id: string) => void;
  setActivePart: (id: string | null) => void;
  updatePart: (id: string, updates: Partial<Pick<Part, 'name' | 'position' | 'rotation' | 'printBed'>>) => void;
  saveShapesToActivePart: () => void;
  loadShapesFromPart: (partId: string) => void;
  addJoin: (partA: string, partB: string, type: JoinType, points: [number, number, number][]) => void;
  removeJoin: (id: string) => void;
  exportAssemblyJSON: () => string;
  importAssemblyJSON: (json: string) => void;
}

export const usePartStore = create<PartStore>((set, get) => ({
  shapes: [],
  selectedId: null,
  viewMode: 'combined',
  showGrid: true,
  showAxes: true,
  csgStale: 0,

  history: [[]],
  historyIndex: 0,

  addShape: (type, op = 'add') => {
    const shape: Shape = {
      id: genId(),
      type,
      operation: op,
      label: defaultLabels[type],
      params: { ...defaultParams[type] },
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      visible: true,
      locked: false,
    };
    set((s) => {
      const shapes = [...s.shapes, shape];
      return { shapes, selectedId: shape.id, csgStale: s.csgStale + 1 };
    });
    get().pushHistory();
  },

  updateShape: (id, updates) => {
    set((s) => ({
      shapes: s.shapes.map((sh) => (sh.id === id ? { ...sh, ...updates } : sh)),
      csgStale: s.csgStale + 1,
    }));
  },

  updateShapeParam: (id, param, value) => {
    // Snap to 0.5mm increments
    const snapped = Math.round(value * 2) / 2;
    set((s) => ({
      shapes: s.shapes.map((sh) =>
        sh.id === id ? { ...sh, params: { ...sh.params, [param]: snapped } } : sh
      ),
      csgStale: s.csgStale + 1,
    }));
  },

  deleteShape: (id) => {
    set((s) => ({
      shapes: s.shapes.filter((sh) => sh.id !== id),
      selectedId: s.selectedId === id ? null : s.selectedId,
      csgStale: s.csgStale + 1,
    }));
    get().pushHistory();
  },

  duplicateShape: (id) => {
    const shape = get().shapes.find((sh) => sh.id === id);
    if (!shape) return;
    const newShape: Shape = {
      ...shape,
      id: genId(),
      label: `${shape.label} copy`,
      position: [shape.position[0] + 5, shape.position[1], shape.position[2]],
    };
    set((s) => ({
      shapes: [...s.shapes, newShape],
      selectedId: newShape.id,
      csgStale: s.csgStale + 1,
    }));
    get().pushHistory();
  },

  moveShape: (id, direction) => {
    set((s) => {
      const idx = s.shapes.findIndex((sh) => sh.id === id);
      if (idx < 0) return s;
      const newIdx = idx + direction;
      if (newIdx < 0 || newIdx >= s.shapes.length) return s;
      const shapes = [...s.shapes];
      [shapes[idx], shapes[newIdx]] = [shapes[newIdx], shapes[idx]];
      return { shapes, csgStale: s.csgStale + 1 };
    });
    get().pushHistory();
  },

  setSelected: (id) => set({ selectedId: id }),
  setViewMode: (mode) => set({ viewMode: mode }),
  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
  toggleAxes: () => set((s) => ({ showAxes: !s.showAxes })),

  loadShapes: (shapeDefs) => {
    const shapes: Shape[] = shapeDefs.map((s) => ({
      ...s,
      id: genId(),
    }));
    set((st) => ({
      shapes,
      selectedId: shapes.length > 0 ? shapes[0].id : null,
      csgStale: st.csgStale + 1,
    }));
    get().pushHistory();
  },

  clearAll: () => {
    set((s) => ({ shapes: [], selectedId: null, csgStale: s.csgStale + 1 }));
    get().pushHistory();
  },

  pushHistory: () => {
    set((s) => {
      const newHistory = s.history.slice(0, s.historyIndex + 1);
      newHistory.push(JSON.parse(JSON.stringify(s.shapes)));
      // Keep max 50 history entries
      if (newHistory.length > 50) newHistory.shift();
      return { history: newHistory, historyIndex: newHistory.length - 1 };
    });
  },

  undo: () => {
    set((s) => {
      if (s.historyIndex <= 0) return s;
      const newIndex = s.historyIndex - 1;
      const shapes = JSON.parse(JSON.stringify(s.history[newIndex]));
      return { shapes, historyIndex: newIndex, selectedId: null, csgStale: s.csgStale + 1 };
    });
  },

  redo: () => {
    set((s) => {
      if (s.historyIndex >= s.history.length - 1) return s;
      const newIndex = s.historyIndex + 1;
      const shapes = JSON.parse(JSON.stringify(s.history[newIndex]));
      return { shapes, historyIndex: newIndex, selectedId: null, csgStale: s.csgStale + 1 };
    });
  },

  exportJSON: () => {
    const { shapes } = get();
    return JSON.stringify({ version: 1, shapes }, null, 2);
  },

  importJSON: (json) => {
    try {
      const data = JSON.parse(json);
      if (data.shapes && Array.isArray(data.shapes)) {
        set((s) => ({ shapes: data.shapes, selectedId: null, csgStale: s.csgStale + 1 }));
        get().pushHistory();
      }
    } catch {
      console.error('Failed to import JSON');
    }
  },

  // --- Assembly ---
  assembly: null,
  activePartId: null,

  createAssembly: (name) => {
    set({
      assembly: {
        id: genAssemblyId(),
        name,
        parts: [],
        joins: [],
      },
      activePartId: null,
      viewMode: 'assembly',
    });
  },

  addPart: (name) => {
    const part: Part = {
      id: genPartId(),
      kind: 'shapes',
      name,
      shapes: [],
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      printBed: { ...DEFAULT_PRINT_BED },
    };
    set((s) => {
      if (!s.assembly) return s;
      return {
        assembly: {
          ...s.assembly,
          parts: [...s.assembly.parts, part],
        },
      };
    });
  },

  addMeshPart: (name, assetId, sizeMm, position) => {
    const part: Part = {
      id: genPartId(),
      kind: 'mesh',
      name,
      assetId,
      sizeMm,
      position,
      rotation: [0, 0, 0],
      printBed: { ...DEFAULT_PRINT_BED },
    };
    set((s) => {
      // Dropping the first part into an empty scene shouldn't require setting
      // up an assembly by hand first.
      const assembly = s.assembly ?? {
        id: genAssemblyId(),
        name: 'rack',
        parts: [],
        joins: [],
      };
      return {
        assembly: { ...assembly, parts: [...assembly.parts, part] },
        activePartId: part.id,
        viewMode: 'assembly',
      };
    });
  },

  removePart: (id) => {
    set((s) => {
      if (!s.assembly) return s;
      return {
        assembly: {
          ...s.assembly,
          parts: s.assembly.parts.filter((p) => p.id !== id),
          joins: s.assembly.joins.filter((j) => j.partA !== id && j.partB !== id),
        },
        activePartId: s.activePartId === id ? null : s.activePartId,
      };
    });
  },

  setActivePart: (id) => {
    const state = get();
    // Save current shapes to the previously active part before switching
    if (state.activePartId && state.assembly) {
      get().saveShapesToActivePart();
    }
    if (id) {
      // Load shapes from the target part
      get().loadShapesFromPart(id);
    }
    set({ activePartId: id });
  },

  updatePart: (id, updates) => {
    set((s) => {
      if (!s.assembly) return s;
      return {
        assembly: {
          ...s.assembly,
          parts: s.assembly.parts.map((p) =>
            p.id === id ? { ...p, ...updates } : p
          ),
        },
      };
    });
  },

  saveShapesToActivePart: () => {
    set((s) => {
      if (!s.assembly || !s.activePartId) return s;
      return {
        assembly: {
          ...s.assembly,
          parts: s.assembly.parts.map((p) =>
            p.id === s.activePartId && p.kind === 'shapes'
              ? { ...p, shapes: JSON.parse(JSON.stringify(s.shapes)) }
              : p
          ),
        },
      };
    });
  },

  loadShapesFromPart: (partId) => {
    const state = get();
    if (!state.assembly) return;
    const part = state.assembly.parts.find((p) => p.id === partId);
    // Mesh parts have no shapes to edit — leave the editor untouched
    if (!part || part.kind !== 'shapes') return;
    const shapes: Shape[] = part.shapes.map((s) => ({ ...s, id: genId() }));
    set((s) => ({
      shapes,
      selectedId: shapes.length > 0 ? shapes[0].id : null,
      csgStale: s.csgStale + 1,
    }));
  },

  addJoin: (partA, partB, type, points) => {
    const join: Join = {
      id: genJoinId(),
      partA,
      partB,
      type,
      points,
    };
    set((s) => {
      if (!s.assembly) return s;
      return {
        assembly: {
          ...s.assembly,
          joins: [...s.assembly.joins, join],
        },
      };
    });
  },

  removeJoin: (id) => {
    set((s) => {
      if (!s.assembly) return s;
      return {
        assembly: {
          ...s.assembly,
          joins: s.assembly.joins.filter((j) => j.id !== id),
        },
      };
    });
  },

  exportAssemblyJSON: () => {
    const state = get();
    // Save current shapes to active part first
    if (state.activePartId) {
      get().saveShapesToActivePart();
    }
    return JSON.stringify({ version: 1, assembly: get().assembly }, null, 2);
  },

  importAssemblyJSON: (json) => {
    try {
      const data = JSON.parse(json);
      if (data.assembly) {
        // Files saved before mesh parts existed have no kind discriminant
        data.assembly.parts = (data.assembly.parts ?? []).map(
          (p: Record<string, unknown>) => (p.kind ? p : { ...p, kind: 'shapes' }),
        );
        set({
          assembly: data.assembly,
          activePartId: null,
          viewMode: 'assembly',
          shapes: [],
          selectedId: null,
        });
      }
    } catch {
      console.error('Failed to import assembly JSON');
    }
  },
}));
