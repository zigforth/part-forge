import { usePartStore } from '../store/usePartStore';
import ParamSlider from './ParamSlider';
import { colors, operationColors } from '../theme/tokens';
import type { Operation } from '../types';

const paramDefs: Record<string, { label: string; min: number; max: number; step: number }[]> = {
  box: [
    { label: 'Width', min: 0.5, max: 200, step: 0.5 },
    { label: 'Height', min: 0.5, max: 200, step: 0.5 },
    { label: 'Depth', min: 0.5, max: 200, step: 0.5 },
  ],
  cylinder: [
    { label: 'Radius', min: 0.5, max: 100, step: 0.5 },
    { label: 'Height', min: 0.5, max: 200, step: 0.5 },
    { label: 'Segments', min: 6, max: 64, step: 1 },
  ],
  sphere: [
    { label: 'Radius', min: 0.5, max: 100, step: 0.5 },
    { label: 'Segments', min: 6, max: 64, step: 1 },
  ],
  tube: [
    { label: 'Outer Radius', min: 1, max: 100, step: 0.5 },
    { label: 'Inner Radius', min: 0.5, max: 99, step: 0.5 },
    { label: 'Height', min: 0.5, max: 200, step: 0.5 },
    { label: 'Segments', min: 6, max: 64, step: 1 },
  ],
};

const paramKeys: Record<string, string[]> = {
  box: ['width', 'height', 'depth'],
  cylinder: ['radius', 'height', 'segments'],
  sphere: ['radius', 'segments'],
  tube: ['outerRadius', 'innerRadius', 'height', 'segments'],
};

const posLabels = ['X', 'Y', 'Z'];
const rotLabels = ['Pitch', 'Yaw', 'Roll'];
const operations: Operation[] = ['add', 'subtract', 'intersect'];
const opLabels: Record<Operation, string> = { add: 'Add', subtract: 'Subtract', intersect: 'Intersect' };

export default function ParamPanel() {
  const selectedId = usePartStore((s) => s.selectedId);
  const shapes = usePartStore((s) => s.shapes);
  const updateShape = usePartStore((s) => s.updateShape);
  const updateShapeParam = usePartStore((s) => s.updateShapeParam);
  const pushHistory = usePartStore((s) => s.pushHistory);

  const shape = shapes.find((s) => s.id === selectedId);

  if (!shape) {
    return (
      <div style={{ padding: 16, color: colors.textMuted, fontSize: 12, fontStyle: 'italic' }}>
        Select a shape to edit parameters
      </div>
    );
  }

  const defs = paramDefs[shape.type] || [];
  const keys = paramKeys[shape.type] || [];

  return (
    <div style={{ padding: 12, overflowY: 'auto' }}>
      {/* Label */}
      <input
        value={shape.label}
        onChange={(e) => updateShape(shape.id, { label: e.target.value })}
        style={{
          width: '100%',
          padding: '4px 6px',
          marginBottom: 12,
          background: colors.bgInput,
          border: `1px solid ${colors.border}`,
          color: colors.text,
          borderRadius: 3,
          fontSize: 13,
          fontFamily: 'JetBrains Mono, Fira Code, monospace',
        }}
      />

      {/* Operation */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 11, color: colors.textDim, marginBottom: 4 }}>Operation</div>
        <div style={{ display: 'flex', gap: 4 }}>
          {operations.map((op) => (
            <button
              key={op}
              onClick={() => { updateShape(shape.id, { operation: op }); pushHistory(); }}
              style={{
                flex: 1,
                padding: '4px 0',
                border: `1px solid ${shape.operation === op ? operationColors[op] : colors.border}`,
                background: shape.operation === op ? operationColors[op] + '22' : 'transparent',
                color: shape.operation === op ? operationColors[op] : colors.textDim,
                borderRadius: 3,
                fontSize: 11,
                cursor: 'pointer',
                fontFamily: 'JetBrains Mono, Fira Code, monospace',
              }}
            >
              {opLabels[op]}
            </button>
          ))}
        </div>
      </div>

      {/* Shape params */}
      <div style={{ fontSize: 11, color: colors.textDim, marginBottom: 4 }}>Dimensions</div>
      {defs.map((def, i) => (
        <ParamSlider
          key={keys[i]}
          label={def.label}
          value={(shape.params as unknown as Record<string, number>)[keys[i]]}
          min={def.min}
          max={def.max}
          step={def.step}
          unit={keys[i] === 'segments' ? '' : 'mm'}
          onChange={(v) => updateShapeParam(shape.id, keys[i], v)}
          onCommit={pushHistory}
        />
      ))}

      {/* Position */}
      <div style={{ fontSize: 11, color: colors.textDim, marginBottom: 4, marginTop: 12 }}>Position</div>
      {posLabels.map((label, i) => (
        <ParamSlider
          key={`pos-${i}`}
          label={label}
          value={shape.position[i]}
          min={-100}
          max={100}
          step={0.5}
          onChange={(v) => {
            const pos: [number, number, number] = [...shape.position];
            pos[i] = Math.round(v * 2) / 2;
            updateShape(shape.id, { position: pos });
          }}
          onCommit={pushHistory}
        />
      ))}

      {/* Rotation */}
      <div style={{ fontSize: 11, color: colors.textDim, marginBottom: 4, marginTop: 12 }}>Rotation</div>
      {rotLabels.map((label, i) => (
        <ParamSlider
          key={`rot-${i}`}
          label={label}
          value={shape.rotation[i]}
          min={0}
          max={360}
          step={1}
          unit="deg"
          onChange={(v) => {
            const rot: [number, number, number] = [...shape.rotation];
            rot[i] = v;
            updateShape(shape.id, { rotation: rot });
          }}
          onCommit={pushHistory}
        />
      ))}
    </div>
  );
}
