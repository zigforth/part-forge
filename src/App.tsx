import { useEffect } from 'react';
import Toolbar from './components/Toolbar';
import PromptBar from './components/PromptBar';
import Viewport from './components/Viewport';
import ShapeTree from './components/ShapeTree';
import AssemblyTree from './components/AssemblyTree';
import ParamPanel from './components/ParamPanel';
import { usePartStore } from './store/usePartStore';
import { colors } from './theme/tokens';

export default function App() {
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
        <div style={{ flex: 1, position: 'relative' }}>
          <Viewport />
        </div>
        <div style={{
          width: 280,
          display: 'flex',
          flexDirection: 'column',
          borderLeft: `1px solid ${colors.border}`,
          background: colors.bgPanel,
          flexShrink: 0,
        }}>
          <div style={{ flex: 1, overflowY: 'auto', borderBottom: `1px solid ${colors.border}` }}>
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
