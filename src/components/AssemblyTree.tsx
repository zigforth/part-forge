import { useState } from 'react';
import { usePartStore } from '../store/usePartStore';
import { colors } from '../theme/tokens';
import type { JoinType } from '../types';

const joinIcons: Record<JoinType, string> = {
  bolt: '⊕',
  tab: '⊞',
  magnet: '◈',
  'press-fit': '⊚',
};

export default function AssemblyTree() {
  const assembly = usePartStore((s) => s.assembly);
  const activePartId = usePartStore((s) => s.activePartId);
  const setActivePart = usePartStore((s) => s.setActivePart);
  const addPart = usePartStore((s) => s.addPart);
  const removePart = usePartStore((s) => s.removePart);
  const updatePart = usePartStore((s) => s.updatePart);
  const removeJoin = usePartStore((s) => s.removeJoin);
  const viewMode = usePartStore((s) => s.viewMode);
  const [newPartName, setNewPartName] = useState('');

  if (!assembly) return null;

  return (
    <div style={{ overflowY: 'auto', padding: 8 }}>
      <div style={{ fontSize: 11, color: colors.textMuted, padding: '4px 8px', marginBottom: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span>ASSEMBLY: {assembly.name}</span>
        <span style={{ color: colors.textDim }}>{assembly.parts.length} parts</span>
      </div>

      {/* Parts list */}
      {assembly.parts.map((part) => {
        const isActive = part.id === activePartId;
        return (
          <div
            key={part.id}
            onClick={() => setActivePart(part.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 8px',
              marginBottom: 2,
              borderRadius: 4,
              cursor: 'pointer',
              background: isActive ? colors.amber + '18' : 'transparent',
              border: `1px solid ${isActive ? colors.amber + '44' : 'transparent'}`,
              fontSize: 12,
              color: colors.text,
              fontFamily: 'JetBrains Mono, Fira Code, monospace',
            }}
          >
            <span style={{ color: isActive ? colors.amber : colors.textDim, fontWeight: 'bold', width: 14 }}>
              {isActive ? '▸' : '○'}
            </span>
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {part.name}
            </span>
            <span style={{ color: colors.textMuted, fontSize: 10 }}>
              {part.shapes.length}sh
            </span>
            <div style={{ display: 'flex', gap: 2 }} onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => removePart(part.id)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: colors.red,
                  cursor: 'pointer',
                  padding: '0 3px',
                  fontSize: 12,
                  fontFamily: 'JetBrains Mono, Fira Code, monospace',
                }}
                title="Remove part"
              >
                ×
              </button>
            </div>
          </div>
        );
      })}

      {/* Add part input */}
      <div style={{ display: 'flex', gap: 4, padding: '4px 8px', marginTop: 4 }}>
        <input
          value={newPartName}
          onChange={(e) => setNewPartName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && newPartName.trim()) {
              addPart(newPartName.trim());
              setNewPartName('');
            }
          }}
          placeholder="New part name..."
          style={{
            flex: 1,
            background: colors.bgInput,
            border: `1px solid ${colors.border}`,
            color: colors.text,
            padding: '3px 6px',
            borderRadius: 3,
            fontSize: 11,
            fontFamily: 'JetBrains Mono, Fira Code, monospace',
            outline: 'none',
          }}
        />
        <button
          onClick={() => {
            if (newPartName.trim()) {
              addPart(newPartName.trim());
              setNewPartName('');
            }
          }}
          style={{
            background: colors.amber + '22',
            border: `1px solid ${colors.amber}`,
            color: colors.amber,
            padding: '3px 8px',
            borderRadius: 3,
            cursor: 'pointer',
            fontSize: 11,
            fontFamily: 'JetBrains Mono, Fira Code, monospace',
          }}
        >
          +
        </button>
      </div>

      {/* Joins section */}
      {assembly.joins.length > 0 && (
        <>
          <div style={{ fontSize: 11, color: colors.textMuted, padding: '8px 8px 4px', marginTop: 8, borderTop: `1px solid ${colors.border}` }}>
            JOINS
          </div>
          {assembly.joins.map((join) => {
            const partA = assembly.parts.find((p) => p.id === join.partA);
            const partB = assembly.parts.find((p) => p.id === join.partB);
            return (
              <div
                key={join.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 8px',
                  fontSize: 11,
                  color: colors.joinCyan,
                  fontFamily: 'JetBrains Mono, Fira Code, monospace',
                }}
              >
                <span>{joinIcons[join.type]}</span>
                <span style={{ flex: 1, color: colors.textDim }}>
                  {partA?.name || '?'} ↔ {partB?.name || '?'}
                </span>
                <span style={{ color: colors.textMuted, fontSize: 10 }}>{join.type}</span>
                <button
                  onClick={() => removeJoin(join.id)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: colors.red,
                    cursor: 'pointer',
                    padding: '0 3px',
                    fontSize: 12,
                    fontFamily: 'JetBrains Mono, Fira Code, monospace',
                  }}
                >
                  ×
                </button>
              </div>
            );
          })}
        </>
      )}

      {/* Hint */}
      {viewMode === 'assembly' && (
        <div style={{ padding: '8px', marginTop: 8, fontSize: 10, color: colors.textMuted, fontStyle: 'italic' }}>
          Double-click a part in the viewport to edit it. Press Escape to return to assembly view.
        </div>
      )}
    </div>
  );
}
