import { useRef, useState } from 'react';
import { useLibraryStore } from '../store/useLibraryStore';
import { isSupportedModel } from '../engine/modelImport';
import { RACK_UNIT_MM } from '../engine/rackGrid';
import { colors } from '../theme/tokens';

const mono = 'JetBrains Mono, Fira Code, monospace';

function mm(v: number) {
  return v.toFixed(1);
}

/** Depth-first collect of every file under an entry. readEntries hands back ≤100 per call. */
async function walkEntry(entry: FileSystemEntry, out: File[]): Promise<void> {
  if (entry.isFile) {
    const file = await new Promise<File>((resolve, reject) =>
      (entry as FileSystemFileEntry).file(resolve, reject),
    );
    out.push(file);
  } else if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    let batch: FileSystemEntry[];
    do {
      batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
        reader.readEntries(resolve, reject),
      );
      for (const child of batch) await walkEntry(child, out);
    } while (batch.length > 0);
  }
}

/** Files from a drop, walking any dropped folders. Flags whether a folder was involved. */
async function filesFromDrop(dt: DataTransfer): Promise<{ files: File[]; hadFolder: boolean }> {
  const entries = Array.from(dt.items ?? [])
    .map((item) => item.webkitGetAsEntry?.())
    .filter((e): e is FileSystemEntry => e != null);

  const hadFolder = entries.some((e) => e.isDirectory);
  if (!hadFolder) return { files: Array.from(dt.files), hadFolder: false };

  const files: File[] = [];
  for (const entry of entries) await walkEntry(entry, files);
  return { files, hadFolder: true };
}

export default function LibraryPanel() {
  const assets = useLibraryStore((s) => s.assets);
  const importing = useLibraryStore((s) => s.importing);
  const failures = useLibraryStore((s) => s.failures);
  const importFiles = useLibraryStore((s) => s.importFiles);
  const removeAsset = useLibraryStore((s) => s.removeAsset);
  const setUnits = useLibraryStore((s) => s.setUnits);
  const addFailure = useLibraryStore((s) => s.addFailure);
  const clearFailures = useLibraryStore((s) => s.clearFailures);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    void importFiles(Array.from(list));
  };

  // Folder paths filter silently — a parts folder is full of previews and CAD
  // source, and a rejection card for every one of them is just noise.
  const handleFolderFiles = (files: File[], label: string) => {
    const supported = files.filter((f) => isSupportedModel(f.name));
    if (supported.length === 0) {
      addFailure(label, 'No .stl or .3mf files found');
      return;
    }
    void importFiles(supported);
  };

  return (
    <div style={{ overflowY: 'auto', padding: 8, fontFamily: mono }}>
      <div style={{ fontSize: 11, color: colors.textMuted, padding: '4px 8px', marginBottom: 4 }}>
        RACK LIBRARY
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void filesFromDrop(e.dataTransfer).then(({ files, hadFolder }) => {
            if (hadFolder) handleFolderFiles(files, 'dropped folder');
            else if (files.length > 0) void importFiles(files);
          });
        }}
        onClick={() => fileInputRef.current?.click()}
        style={{
          padding: '14px 8px',
          marginBottom: 8,
          borderRadius: 4,
          border: `1px dashed ${dragging ? colors.amber : colors.borderLight}`,
          background: dragging ? colors.amber + '18' : colors.bgInput,
          color: dragging ? colors.amber : colors.textDim,
          fontSize: 11,
          textAlign: 'center',
          cursor: 'pointer',
        }}
      >
        {importing ? 'Reading…' : 'Drop .stl or .3mf files here, or click to browse'}
      </div>
      <button
        onClick={() => folderInputRef.current?.click()}
        style={{
          width: '100%',
          marginBottom: 8,
          background: colors.bgInput,
          border: `1px solid ${colors.border}`,
          color: colors.textDim,
          borderRadius: 4,
          fontSize: 11,
          padding: '6px 8px',
          cursor: 'pointer',
          fontFamily: mono,
        }}
      >
        select folder…
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".stl,.3mf"
        multiple
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
        style={{ display: 'none' }}
      />
      {/* webkitdirectory isn't in React's TS attributes — set it on the element directly */}
      <input
        ref={(el) => {
          folderInputRef.current = el;
          if (el) el.setAttribute('webkitdirectory', '');
        }}
        type="file"
        multiple
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length > 0) handleFolderFiles(files, 'selected folder');
          e.target.value = '';
        }}
        style={{ display: 'none' }}
      />

      {/* Parse failures */}
      {failures.length > 0 && (
        <div
          style={{
            marginBottom: 8,
            padding: '8px',
            borderRadius: 4,
            border: `1px solid ${colors.red}44`,
            background: colors.red + '14',
            fontSize: 11,
            color: colors.text,
          }}
        >
          {failures.map((f, i) => (
            <div key={i} style={{ marginBottom: 4 }}>
              <span style={{ color: colors.red }}>✕</span> {f.fileName} — {f.reason}
            </div>
          ))}
          <button
            onClick={clearFailures}
            style={{
              marginTop: 4,
              background: 'transparent',
              border: `1px solid ${colors.border}`,
              color: colors.textDim,
              borderRadius: 3,
              fontSize: 10,
              padding: '2px 8px',
              cursor: 'pointer',
              fontFamily: mono,
            }}
          >
            dismiss
          </button>
        </div>
      )}

      {assets.length === 0 && failures.length === 0 && (
        <div style={{ padding: '12px 8px', color: colors.textMuted, fontSize: 12, fontStyle: 'italic' }}>
          Import rack parts to build a print list
        </div>
      )}

      {assets.length > 0 && (
        <div style={{ padding: '2px 8px 6px', color: colors.textMuted, fontSize: 10, fontStyle: 'italic' }}>
          drag a part into the viewport to place it
        </div>
      )}

      {assets.map((asset) => (
        <div
          key={asset.id}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData('application/x-partforge-asset', asset.id);
            e.dataTransfer.effectAllowed = 'copy';
          }}
          style={{
            padding: '8px',
            marginBottom: 4,
            borderRadius: 4,
            border: `1px solid ${colors.border}`,
            background: colors.bgLight,
            fontSize: 12,
            color: colors.text,
            cursor: 'grab',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            {/* U badge */}
            <span
              style={{
                flexShrink: 0,
                padding: '1px 6px',
                borderRadius: 3,
                fontSize: 11,
                fontWeight: 'bold',
                color: asset.unitsConfident ? colors.joinCyan : colors.bedWarn,
                border: `1px solid ${asset.unitsConfident ? colors.joinCyan : colors.bedWarn}66`,
              }}
              title={
                asset.unitsConfident
                  ? `${asset.units}U on the ${asset.unitsAxis.toUpperCase()} axis`
                  : 'Height does not land near a whole rack unit — set it manually'
              }
            >
              {asset.unitsConfident ? `${asset.units}U` : '?U'}
            </span>
            <span
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                flex: 1,
              }}
              title={asset.fileName}
            >
              {asset.name}
            </span>
            <button
              onClick={() => removeAsset(asset.id)}
              title="Remove"
              style={{
                background: 'transparent',
                border: 'none',
                color: colors.textMuted,
                cursor: 'pointer',
                fontSize: 13,
                lineHeight: 1,
                padding: 0,
              }}
            >
              ×
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {asset.thumbnail && (
              <img
                src={asset.thumbnail}
                alt=""
                draggable={false}
                style={{
                  width: 44,
                  height: 44,
                  flexShrink: 0,
                  borderRadius: 3,
                  border: `1px solid ${colors.border}`,
                  background: colors.bgInput,
                }}
              />
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 11, color: colors.textDim }}>
                {mm(asset.size.x)} × {mm(asset.size.y)} × {mm(asset.size.z)} mm
              </div>
              <div style={{ fontSize: 10, color: colors.textMuted }}>
                {asset.triangles.toLocaleString()} tris · {(asset.volumeMm3 / 1000).toFixed(1)} cm³
              </div>
            </div>
          </div>
          {/* One 3MF plate becomes many assets, so name the file they came from */}
          {asset.name !== asset.fileName.replace(/\.(stl|3mf)$/i, '') && (
            <div
              style={{
                fontSize: 10,
                color: colors.textMuted,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={asset.fileName}
            >
              from {asset.fileName}
            </div>
          )}

          {!asset.unitsConfident && (
            <div style={{ marginTop: 6, fontSize: 10, color: colors.textDim }}>
              <span style={{ color: colors.bedWarn }}>
                {mm(asset.size[asset.unitsAxis])} mm isn&apos;t a whole {RACK_UNIT_MM} mm unit.
              </span>
              <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                <span>Set U:</span>
                <input
                  type="number"
                  min={1}
                  defaultValue={asset.units || 1}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    if (!Number.isNaN(v) && v >= 1) setUnits(asset.id, v);
                  }}
                  style={{
                    width: 48,
                    background: colors.bgInput,
                    border: `1px solid ${colors.border}`,
                    color: colors.text,
                    borderRadius: 3,
                    fontSize: 10,
                    padding: '1px 4px',
                    fontFamily: mono,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}