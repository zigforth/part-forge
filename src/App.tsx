import { useEffect, useRef, useState } from 'react';
import Toolbar from './components/Toolbar';
import PromptBar from './components/PromptBar';
import Viewport from './components/Viewport';
import ShapeTree from './components/ShapeTree';
import AssemblyTree from './components/AssemblyTree';
import LibraryPanel from './components/LibraryPanel';
import ParamPanel from './components/ParamPanel';
import { usePartStore } from './store/usePartStore';
import { colors } from './theme/tokens';

const RAIL_MIN = 220;
const RAIL_MAX = 640;
const RAIL_KEY = 'pf.railWidth';

export default function App() {
  const [railWidth, setRailWidth] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(RAIL_KEY));
      if (Number.isFinite(saved) && saved >= RAIL_MIN && saved <= RAIL_MAX) return saved;
    } catch {
      // storage unavailable — fall through to the default
    }
    return 280;
  });
  const railWidthRef = useRef(railWidth);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return;

      const store = usePartStore.getState();

      if (e.key === '1') store.setViewMode('combined');
      if (e.key === '2') store.setViewMode('individual');
      if (e.key === '3') store.setViewMode('wireframe');
      if (e.key === '4' && store.assembly) {
        if (store.viewMode === 'print') store.saveShapesToActivePart();
        store.setViewMode('assembly');
      }
      if (e.key === 'g' || e.key === 'G') store.toggleGrid();
      if (e.key === 'Delete' && store.selectedId) store.deleteShape(store.selectedId);
      if (e.key === 'r' || e.key === 'R') {
        if (store.selectedId) {
          const shape = store.shapes.find((s) => s.id === store.selectedId);
          if (shape) {
            const rot: [number, number, number] = [...shape.rotation];
            rot[1] = (rot[1] + 90) % 360;
            store.updateShape(shape.id, { rotation: rot });
            store.pushHistory();
          }
        }
      }
      if (e.ctrlKey && e.key === 'z' && !e.shiftKey) { e.preventDefault(); store.undo(); }
      if (e.ctrlKey && e.key === 'Z') { e.preventDefault(); store.redo(); }
      if (e.ctrlKey && (e.key === 'd' || e.key === 'D')) {
        e.preventDefault();
        if (store.selectedId) store.duplicateShape(store.selectedId);
      }
      if (e.ctrlKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        const json = store.exportJSON();
        const blob = new Blob([json], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'part-design.json';
        link.click();
        URL.revokeObjectURL(link.href);
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      width: '100vw',
      background: colors.bg,
      color: colors.text,
      fontFamily: 'JetBrains Mono, Fira Code, monospace',
      overflow: 'hidden',
    }}>
      <Toolbar />
      <PromptBar />
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* minWidth 0 — without it the canvas's pixel width sets the flex minimum
            and the rail can never grow */}
        <div style={{ flex: 1, minWidth: 0, position: 'relative', overflow: 'hidden' }}>
          <Viewport />
        </div>
        <div
          onPointerDown={(e) => {
            // Window-level listeners, not pointer capture — the drag has to keep
            // working while the cursor crosses the WebGL canvas or leaves the window.
            e.preventDefault();
            const startX = e.clientX;
            const startW = railWidth;
            const prevSelect = document.body.style.userSelect;
            document.body.style.userSelect = 'none'; // no text selection mid-drag

            const onMove = (ev: PointerEvent) => {
              const w = Math.min(RAIL_MAX, Math.max(RAIL_MIN, startW + (startX - ev.clientX)));
              railWidthRef.current = w;
              setRailWidth(w);
            };
            const onUp = () => {
              window.removeEventListener('pointermove', onMove);
              window.removeEventListener('pointerup', onUp);
              window.removeEventListener('pointercancel', onUp);
              document.body.style.userSelect = prevSelect;
              try {
                localStorage.setItem(RAIL_KEY, String(railWidthRef.current));
              } catch {
                // storage unavailable — width just won't persist
              }
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onUp);
          }}
          title="drag to resize"
          style={{
            width: 8,
            cursor: 'col-resize',
            flexShrink: 0,
            background: colors.border,
            touchAction: 'none',
          }}
        />
        <div style={{
          width: railWidth,
          display: 'flex',
          flexDirection: 'column',
          background: colors.bgPanel,
          flexShrink: 0,
        }}>
          <div style={{ flex: 1, overflowY: 'auto', borderBottom: `1px solid ${colors.border}` }}>
            <LibraryPanel />
            <AssemblyTree />
            <ShapeTree />
          </div>
          <div style={{ flex: 1, overflowY: 'auto' }}>
            <ParamPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
