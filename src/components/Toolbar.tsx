import { useRef } from 'react';
import { usePartStore } from '../store/usePartStore';
import { computeCSG } from '../engine/csg';
import { exportSTL } from '../engine/stlExport';
import { templates } from '../engine/templates';
import { colors } from '../theme/tokens';
import type { ShapeType, ViewMode } from '../types';

const shapeTypes: { type: ShapeType; label: string }[] = [
  { type: 'box', label: 'Box' },
  { type: 'cylinder', label: 'Cylinder' },
  { type: 'sphere', label: 'Sphere' },
  { type: 'tube', label: 'Tube' },
];

const partViewModes: { mode: ViewMode; label: string; key: string }[] = [
  { mode: 'combined', label: 'Combined', key: '1' },
  { mode: 'individual', label: 'Individual', key: '2' },
  { mode: 'wireframe', label: 'Wireframe', key: '3' },
];

export default function Toolbar() {
  const addShape = usePartStore((s) => s.addShape);
  const loadShapes = usePartStore((s) => s.loadShapes);
  const clearAll = usePartStore((s) => s.clearAll);
  const shapes = usePartStore((s) => s.shapes);
  const viewMode = usePartStore((s) => s.viewMode);
  const setViewMode = usePartStore((s) => s.setViewMode);
  const toggleGrid = usePartStore((s) => s.toggleGrid);
  const exportJSON = usePartStore((s) => s.exportJSON);
  const importJSON = usePartStore((s) => s.importJSON);
  const undo = usePartStore((s) => s.undo);
  const redo = usePartStore((s) => s.redo);
  const assembly = usePartStore((s) => s.assembly);
  const createAssembly = usePartStore((s) => s.createAssembly);
  const exportAssemblyJSON = usePartStore((s) => s.exportAssemblyJSON);
  const importAssemblyJSON = usePartStore((s) => s.importAssemblyJSON);
  const saveShapesToActivePart = usePartStore((s) => s.saveShapesToActivePart);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const assemblyFileInputRef = useRef<HTMLInputElement>(null);

  const handleExportSTL = () => {
    const geo = computeCSG(shapes);
    if (geo) exportSTL(geo);
  };

  const handleSaveJSON = () => {
    const json = exportJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'part-design.json';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const handleLoadJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => importJSON(reader.result as string);
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveAssembly = () => {
    const json = exportAssemblyJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${assembly?.name || 'assembly'}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const handleLoadAssembly = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => importAssemblyJSON(reader.result as string);
    reader.readAsText(file);
    e.target.value = '';
  };

  const isAssemblyMode = viewMode === 'assembly' || viewMode === 'print';

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      padding: '0 12px',
      height: 48,
      background: colors.bgPanel,
      borderBottom: `1px solid ${colors.border}`,
      fontFamily: 'JetBrains Mono, Fira Code, monospace',
      fontSize: 12,
      flexShrink: 0,
      overflowX: 'auto',
    }}>
      {/* Logo */}
      <span style={{ color: colors.amber, fontWeight: 'bold', fontSize: 14, marginRight: 8 }}>
        PART FORGE
      </span>

      <Divider />

      {/* Add shapes */}
      {shapeTypes.map(({ type, label }) => (
        <ToolBtn key={type} onClick={() => addShape(type)}>+ {label}</ToolBtn>
      ))}

      <Divider />

      {/* Templates dropdown */}
      <select
        onChange={(e) => {
          if (e.target.value) {
            loadShapes(templates[e.target.value].shapes);
            e.target.value = '';
          }
        }}
        defaultValue=""
        style={{
          background: colors.bgInput,
          border: `1px solid ${colors.border}`,
          color: colors.text,
          padding: '4px 6px',
          borderRadius: 3,
          fontSize: 11,
          fontFamily: 'JetBrains Mono, Fira Code, monospace',
          cursor: 'pointer',
        }}
      >
        <option value="" disabled>Templates</option>
        {Object.entries(templates).map(([key, t]) => (
          <option key={key} value={key}>{t.name}</option>
        ))}
      </select>

      <Divider />

      {/* View modes */}
      {!isAssemblyMode && partViewModes.map(({ mode, label, key }) => (
        <ToolBtn
          key={mode}
          active={viewMode === mode}
          onClick={() => setViewMode(mode)}
        >
          [{key}] {label}
        </ToolBtn>
      ))}

      {/* Assembly mode toggle */}
      {assembly && (
        <>
          <ToolBtn
            active={viewMode === 'assembly'}
            onClick={() => {
              if (viewMode === 'print') saveShapesToActivePart();
              setViewMode('assembly');
            }}
          >
            Assembly
          </ToolBtn>
          {viewMode === 'print' && (
            <ToolBtn
              active
              onClick={() => {}}
            >
              Print View
            </ToolBtn>
          )}
        </>
      )}

      {!assembly && (
        <ToolBtn onClick={() => createAssembly('New Assembly')} accent>
          New Assembly
        </ToolBtn>
      )}

      <ToolBtn onClick={toggleGrid}>Grid</ToolBtn>

      <Divider />

      {/* Undo/Redo */}
      <ToolBtn onClick={undo}>Undo</ToolBtn>
      <ToolBtn onClick={redo}>Redo</ToolBtn>

      <div style={{ flex: 1 }} />

      {/* Export/Save/Load/Clear */}
      <ToolBtn onClick={handleExportSTL} accent>Export STL</ToolBtn>
      {assembly ? (
        <>
          <ToolBtn onClick={handleSaveAssembly}>Save Assembly</ToolBtn>
          <ToolBtn onClick={() => assemblyFileInputRef.current?.click()}>Load Assembly</ToolBtn>
        </>
      ) : (
        <>
          <ToolBtn onClick={handleSaveJSON}>Save</ToolBtn>
          <ToolBtn onClick={() => fileInputRef.current?.click()}>Load</ToolBtn>
        </>
      )}
      <ToolBtn onClick={clearAll} danger>Clear</ToolBtn>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={handleLoadJSON}
        style={{ display: 'none' }}
      />
      <input
        ref={assemblyFileInputRef}
        type="file"
        accept=".json"
        onChange={handleLoadAssembly}
        style={{ display: 'none' }}
      />
    </div>
  );
}

function Divider() {
  return <div style={{ width: 1, height: 24, background: colors.border, margin: '0 4px' }} />;
}

function ToolBtn({ children, onClick, active, accent, danger }: {
  children: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  accent?: boolean;
  danger?: boolean;
}) {
  let bg: string = 'transparent';
  let color: string = colors.text;
  let border: string = 'transparent';

  if (active) { bg = colors.amber + '22'; border = colors.amber; color = colors.amber; }
  if (accent) { bg = colors.amber + '22'; color = colors.amber; }
  if (danger) { color = colors.red; }

  return (
    <button
      onClick={onClick}
      style={{
        background: bg,
        border: `1px solid ${border}`,
        color,
        padding: '4px 8px',
        borderRadius: 3,
        cursor: 'pointer',
        fontSize: 11,
        fontFamily: 'JetBrains Mono, Fira Code, monospace',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </button>
  );
}
