import { create } from 'zustand';
import type * as THREE from 'three';
import type { LibraryAsset, PartSource } from '../types';
import { importModelFile, isSupportedModel, rejectionReason } from '../engine/modelImport';
import { thumbnailFor } from '../engine/thumbnail';

let nextAssetId = 1;
const genAssetId = () => `asset_${nextAssetId++}`;

export interface ImportFailure {
  fileName: string;
  reason: string;
}

interface LibraryStore {
  assets: LibraryAsset[];
  /** Parsed geometry, keyed by asset id. Kept out of LibraryAsset so that stays serializable. */
  geometries: Record<string, THREE.BufferGeometry>;
  importing: boolean;
  /** Files that couldn't be parsed, surfaced in the panel rather than swallowed. */
  failures: ImportFailure[];

  importFiles: (files: File[]) => Promise<void>;
  removeAsset: (id: string) => void;
  renameAsset: (id: string, name: string) => void;
  setUnits: (id: string, units: number) => void;
  setSource: (id: string, source: Partial<PartSource>) => void;
  addFailure: (fileName: string, reason: string) => void;
  clearFailures: () => void;
}

export const useLibraryStore = create<LibraryStore>((set, get) => ({
  assets: [],
  geometries: {},
  importing: false,
  failures: [],

  importFiles: async (files) => {
    const supported = files.filter((f) => isSupportedModel(f.name));
    const rejected: ImportFailure[] = files
      .filter((f) => !isSupportedModel(f.name))
      .map((f) => ({ fileName: f.name, reason: rejectionReason(f.name) }));

    if (supported.length === 0) {
      set((s) => ({ failures: [...s.failures, ...rejected] }));
      return;
    }

    set({ importing: true });

    const added: LibraryAsset[] = [];
    const geometries: Record<string, THREE.BufferGeometry> = {};
    const failures: ImportFailure[] = [...rejected];

    for (const file of supported) {
      try {
        // A 3MF plate yields many models; an STL yields one.
        const models = await importModelFile(file);
        for (const model of models) {
          const id = genAssetId();
          // Re-anchor to bottom-centre so "position" means where it sits, not
          // wherever the exporter happened to leave the origin.
          const { min, size } = model;
          model.geometry.translate(
            -(min.x + size.x / 2),
            -min.y,
            -(min.z + size.z / 2),
          );
          geometries[id] = model.geometry;
          added.push({
            id,
            name: model.name,
            fileName: file.name,
            size: model.size,
            units: model.units,
            unitsAxis: model.unitsAxis,
            unitsConfident: model.unitsConfident,
            volumeMm3: model.volumeMm3,
            triangles: model.triangles,
            thumbnail: thumbnailFor(model.geometry),
            source: {},
          });
        }
      } catch (e) {
        failures.push({
          fileName: file.name,
          reason: e instanceof Error ? e.message : 'Failed to parse',
        });
      }
    }

    set((s) => ({
      assets: [...s.assets, ...added],
      geometries: { ...s.geometries, ...geometries },
      failures: [...s.failures, ...failures],
      importing: false,
    }));
  },

  removeAsset: (id) => {
    get().geometries[id]?.dispose();
    set((s) => {
      const geometries = { ...s.geometries };
      delete geometries[id];
      return { assets: s.assets.filter((a) => a.id !== id), geometries };
    });
  },

  renameAsset: (id, name) =>
    set((s) => ({
      assets: s.assets.map((a) => (a.id === id ? { ...a, name } : a)),
    })),

  setUnits: (id, units) =>
    set((s) => ({
      assets: s.assets.map((a) =>
        a.id === id ? { ...a, units, unitsConfident: true } : a,
      ),
    })),

  setSource: (id, source) =>
    set((s) => ({
      assets: s.assets.map((a) =>
        a.id === id ? { ...a, source: { ...a.source, ...source } } : a,
      ),
    })),

  addFailure: (fileName, reason) =>
    set((s) => ({ failures: [...s.failures, { fileName, reason }] })),

  clearFailures: () => set({ failures: [] }),
}));