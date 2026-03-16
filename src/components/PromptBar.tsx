import { useState } from 'react';
import { usePartStore } from '../store/usePartStore';
import { colors } from '../theme/tokens';

export default function PromptBar() {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadShapes = usePartStore((s) => s.loadShapes);

  const handleSubmit = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim() }),
      });

      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `Error ${res.status}`);
      }

      const data = await res.json();
      if (data.shapes && Array.isArray(data.shapes)) {
        loadShapes(data.shapes);
        setPrompt('');
      } else {
        throw new Error('Invalid response from AI');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      display: 'flex',
      gap: 8,
      padding: '8px 12px',
      background: colors.bgPanel,
      borderBottom: `1px solid ${colors.border}`,
      fontFamily: 'JetBrains Mono, Fira Code, monospace',
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        color: colors.amber,
        fontSize: 12,
        whiteSpace: 'nowrap',
      }}>
        AI
      </div>
      <input
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
        placeholder="Describe a part... e.g. '120mm fan grille with 4 M3 screw holes'"
        disabled={loading}
        style={{
          flex: 1,
          padding: '6px 10px',
          background: colors.bgInput,
          border: `1px solid ${colors.border}`,
          color: colors.text,
          borderRadius: 4,
          fontSize: 12,
          fontFamily: 'JetBrains Mono, Fira Code, monospace',
          outline: 'none',
        }}
      />
      <button
        onClick={handleSubmit}
        disabled={loading || !prompt.trim()}
        style={{
          padding: '6px 14px',
          background: loading ? colors.bgInput : colors.amber + '22',
          border: `1px solid ${colors.amber}`,
          color: colors.amber,
          borderRadius: 4,
          fontSize: 12,
          cursor: loading ? 'wait' : 'pointer',
          fontFamily: 'JetBrains Mono, Fira Code, monospace',
          opacity: loading || !prompt.trim() ? 0.5 : 1,
        }}
      >
        {loading ? 'Generating...' : 'Generate'}
      </button>
      {error && (
        <div style={{ color: colors.red, fontSize: 11, alignSelf: 'center' }}>{error}</div>
      )}
    </div>
  );
}
