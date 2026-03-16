import { colors } from '../theme/tokens';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (value: number) => void;
  onCommit?: () => void;
}

export default function ParamSlider({ label, value, min, max, step, unit = 'mm', onChange, onCommit }: Props) {
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: colors.textDim, marginBottom: 2 }}>
        <span>{label}</span>
        <span>{unit}</span>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          onMouseUp={onCommit}
          onTouchEnd={onCommit}
          style={{ flex: 1, accentColor: colors.amber }}
        />
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            if (!isNaN(v)) onChange(v);
          }}
          onBlur={onCommit}
          style={{
            width: 56,
            padding: '2px 4px',
            background: colors.bgInput,
            border: `1px solid ${colors.border}`,
            color: colors.text,
            borderRadius: 3,
            fontSize: 12,
            fontFamily: 'JetBrains Mono, Fira Code, monospace',
            textAlign: 'right',
          }}
        />
      </div>
    </div>
  );
}
