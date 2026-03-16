import { usePartStore } from '../store/usePartStore';
import { colors, operationColors } from '../theme/tokens';

const opIcons: Record<string, string> = {
  add: '+',
  subtract: '−',
  intersect: '∩',
};

const typeIcons: Record<string, string> = {
  box: '▬',
  cylinder: '●',
  sphere: '◉',
  tube: '◎',
};

export default function ShapeTree() {
  const shapes = usePartStore((s) => s.shapes);
  const selectedId = usePartStore((s) => s.selectedId);
  const setSelected = usePartStore((s) => s.setSelected);
  const updateShape = usePartStore((s) => s.updateShape);
  const deleteShape = usePartStore((s) => s.deleteShape);
  const moveShape = usePartStore((s) => s.moveShape);

  return (
    <div style={{ overflowY: 'auto', padding: 8 }}>
      <div style={{ fontSize: 11, color: colors.textMuted, padding: '4px 8px', marginBottom: 4 }}>
        SHAPE TREE
      </div>
      {shapes.length === 0 && (
        <div style={{ padding: '12px 8px', color: colors.textMuted, fontSize: 12, fontStyle: 'italic' }}>
          Add a shape or load a template to begin
        </div>
      )}
      {shapes.map((shape, idx) => {
        const isSelected = shape.id === selectedId;
        return (
          <div
            key={shape.id}
            onClick={() => setSelected(shape.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 8px',
              marginBottom: 2,
              borderRadius: 4,
              cursor: 'pointer',
              background: isSelected ? colors.amber + '18' : 'transparent',
              border: `1px solid ${isSelected ? colors.amber + '44' : 'transparent'}`,
              fontSize: 12,
              color: shape.visible ? colors.text : colors.textMuted,
              fontFamily: 'JetBrains Mono, Fira Code, monospace',
            }}
          >
            {/* Operation indicator */}
            <span style={{ color: operationColors[shape.operation], fontWeight: 'bold', width: 14, textAlign: 'center' }}>
              {opIcons[shape.operation]}
            </span>
            {/* Type icon */}
            <span style={{ width: 14, textAlign: 'center', fontSize: 10 }}>
              {typeIcons[shape.type]}
            </span>
            {/* Label */}
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {shape.label}
            </span>
            {/* Controls */}
            <div style={{ display: 'flex', gap: 2 }} onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => moveShape(shape.id, -1)}
                disabled={idx === 0}
                style={tinyBtn(idx === 0)}
                title="Move up"
              >↑</button>
              <button
                onClick={() => moveShape(shape.id, 1)}
                disabled={idx === shapes.length - 1}
                style={tinyBtn(idx === shapes.length - 1)}
                title="Move down"
              >↓</button>
              <button
                onClick={() => updateShape(shape.id, { visible: !shape.visible })}
                style={tinyBtn(false)}
                title={shape.visible ? 'Hide' : 'Show'}
              >{shape.visible ? '◉' : '○'}</button>
              <button
                onClick={() => deleteShape(shape.id)}
                style={{ ...tinyBtn(false), color: colors.red }}
                title="Delete"
              >×</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function tinyBtn(disabled: boolean): React.CSSProperties {
  return {
    background: 'transparent',
    border: 'none',
    color: disabled ? colors.textMuted : colors.textDim,
    cursor: disabled ? 'default' : 'pointer',
    padding: '0 3px',
    fontSize: 12,
    fontFamily: 'JetBrains Mono, Fira Code, monospace',
    opacity: disabled ? 0.3 : 1,
  };
}
