import { useState, useRef } from 'react';
import { usePartStore } from '../store/usePartStore';
import { colors } from '../theme/tokens';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export default function PromptBar() {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<Message[]>([]);
  const loadShapes = usePartStore((s) => s.loadShapes);
  const shapes = usePartStore((s) => s.shapes);
  const viewMode = usePartStore((s) => s.viewMode);
  const assembly = usePartStore((s) => s.assembly);
  const activePartId = usePartStore((s) => s.activePartId);
  const inputRef = useRef<HTMLInputElement>(null);

  const activePart = assembly?.parts.find((p) => p.id === activePartId);
  const isAssemblyView = viewMode === 'assembly';
  const isPrintView = viewMode === 'print';

  const handleSubmit = async () => {
    if (!prompt.trim() || loading) return;
    const userMsg = prompt.trim();
    setLoading(true);
    setError(null);
    setPrompt('');

    try {
      // Only send history + current shapes when refining (conversation mode)
      // Fresh prompts get no history = clean slate, deterministic results
      const isRefining = history.length > 0;
      const currentShapes = isRefining
        ? shapes.map(({ id, ...rest }) => rest)
        : [];

      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: userMsg,
          history: isRefining ? history : [],
          current_shapes: currentShapes,
        }),
      });

      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `Error ${res.status}`);
      }

      const data = await res.json();
      if (data.shapes && Array.isArray(data.shapes)) {
        loadShapes(data.shapes);

        // Add to conversation history
        setHistory((prev) => [
          ...prev,
          { role: 'user', content: userMsg },
          { role: 'assistant', content: JSON.stringify(data) },
        ]);
      } else {
        throw new Error('Invalid response from AI');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate');
      // Don't clear the message on error so they can retry
      setPrompt(userMsg);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleClear = () => {
    setHistory([]);
    setError(null);
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      background: colors.bgPanel,
      borderBottom: `1px solid ${colors.border}`,
      fontFamily: 'JetBrains Mono, Fira Code, monospace',
    }}>
      {/* Conversation context indicator */}
      {history.length > 0 && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '4px 12px',
          fontSize: 11,
          color: colors.textDim,
          borderBottom: `1px solid ${colors.border}`,
        }}>
          <span style={{ color: colors.amber }}>↩</span>
          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {history.length / 2} turn{history.length > 2 ? 's' : ''} — reply to refine, or
          </span>
          <button
            onClick={handleClear}
            style={{
              background: 'transparent',
              border: 'none',
              color: colors.textMuted,
              cursor: 'pointer',
              fontSize: 11,
              fontFamily: 'JetBrains Mono, Fira Code, monospace',
              textDecoration: 'underline',
            }}
          >
            start fresh
          </button>
        </div>
      )}

      {/* Input row */}
      <div style={{ display: 'flex', gap: 8, padding: '8px 12px', alignItems: 'center' }}>
        <div style={{
          color: colors.amber,
          fontSize: 12,
          whiteSpace: 'nowrap',
        }}>
          AI
        </div>
        <input
          ref={inputRef}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
          placeholder={
            history.length > 0
              ? "Refine... e.g. 'no that's an L, make it a U' or 'add mounting holes'"
              : isPrintView && activePart
                ? `Design ${activePart.name}... e.g. 'vertex connector with 3 bolt holes'`
                : isAssemblyView
                  ? "Describe a new part to add to the assembly..."
                  : "Describe a part... e.g. '120mm fan grille with 4 M3 screw holes'"
          }
          disabled={loading}
          style={{
            flex: 1,
            padding: '6px 10px',
            background: colors.bgInput,
            border: `1px solid ${history.length > 0 ? colors.amber + '44' : colors.border}`,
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
          {loading ? 'Thinking...' : history.length > 0 ? 'Refine' : 'Generate'}
        </button>
        {error && (
          <div style={{ color: colors.red, fontSize: 11, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
