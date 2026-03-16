# MILES Part Forge

Browser-based 3D part designer using CSG boolean operations. Exports STL for 3D printing.

## Architecture
- **Frontend**: Vite + React + TypeScript, Three.js, three-bvh-csg, Zustand, Tailwind CSS
- **API**: FastAPI (Python) — proxies Claude API for AI-assisted shape generation
- **Deploy**: Docker on Alfred (192.168.1.132), nginx on port 3100

## Key Directories
- `src/` — React frontend
- `src/engine/` — CSG, geometry builders, STL export, templates
- `src/store/` — Zustand state management
- `src/components/` — UI components (Viewport, Toolbar, ShapeTree, ParamPanel, PromptBar)
- `api/` — FastAPI backend for Claude AI prompt-to-shapes

## Dev
```
npm install && npm run dev     # Frontend on :5173
cd api && pip install -r requirements.txt && uvicorn main:app --reload  # API on :8000
```

## Deploy
```
docker-compose up -d --build   # Web on :3100, API internal
```
Requires `ANTHROPIC_API_KEY` in `.env`.

## Design
- Dark theme, amber/gold accents (#d4a017)
- All dimensions in mm, snapped to 0.5mm
- Shapes: box, cylinder, sphere, tube
- Operations: add (union), subtract (cut), intersect
- Templates: L-bracket, standoff, mounting plate, cable shroud, U-channel, fan grille
