import { create } from 'zustand';
import type { Shape, ShapeType, Operation, ViewMode, ShapeParams } from '../types';

let nextId = 1;
const genId = () => `shape_${nextId++}`;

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
}));
