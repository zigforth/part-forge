# MILES Part Forge

Browser-based 3D part designer using CSG (Constructive Solid Geometry) boolean operations. Describe a part in natural language and Claude generates parametric shapes. Export STL for 3D printing.

## Features

- CSG boolean operations (union, subtract, intersect) via Three.js + three-bvh-csg
- AI-assisted design — describe parts in natural language, Claude Opus generates shapes
- Conversational refinement ("make it a U-channel instead")
- Parametric templates (L-bracket, standoff, mounting plate, cable shroud, U-channel, fan grille)
- STL export for 3D printing
- Undo/redo, keyboard shortcuts
- Dark theme with amber/gold accents

## Tech Stack

- **Frontend:** React + TypeScript, Vite, Three.js, three-bvh-csg, Zustand (state)
- **Backend:** FastAPI (Python) — proxies Claude API for AI shape generation
- **AI:** Claude Opus (temperature=0) for deterministic parametric output
- **Deploy:** Docker on Alfred (192.168.1.132), nginx port 3100
- **Repo:** https://github.com/zigforth/part-forge

## Local Development

```bash
# Frontend (port 5173)
npm install
npm run dev

# Backend (port 8000, separate terminal)
export ANTHROPIC_API_KEY=...
uvicorn api.main:app --reload
```

Vite proxies `/api/` to localhost:8000 in dev mode.

## Deploy

```bash
ssh root@192.168.1.132
cd /mnt/nas/part-forge
docker-compose up -d --build
```

NAS mounted at `/mnt/nas` (persisted in fstab). `.env` with `ANTHROPIC_API_KEY` on Alfred.

## Project Structure

```
part-forge/
  src/
    engine/              # CSG engine, geometry, STL export, templates
    store/               # Zustand state (shapes, selection, undo/redo)
    components/          # Viewport, Toolbar, ShapeTree, ParamPanel, PromptBar
    theme/               # Design tokens (dark theme, amber accents)
    types/               # Shape, Operation, Template definitions
  api/
    main.py              # FastAPI + Claude system prompt
  docker-compose.yml
```

## Design

- All dimensions in mm, snapped to 0.5mm
- Shapes: box, cylinder, sphere, tube
- Operations: add (union), subtract (cut), intersect
- CSG order: all adds unioned, then subtracts cut, then intersects applied
- Keyboard: 1/2/3 view modes, R rotate, Del delete, Ctrl+Z undo

## Known Limitations

- AI inconsistent for complex parts — best workflow is AI rough shape + manual fine-tune
- No web worker for CSG yet (UI blocks on complex parts)
- No fillet/chamfer or measurement tools
- Public DNS blocked — needs Caddy reverse proxy when Xpenology VM ready
