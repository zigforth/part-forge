# MILES Part Forge

Browser-based 3D part designer using CSG boolean operations. Exports STL for 3D printing.
AI-assisted design via Claude API — describe a part in natural language, get parametric shapes.

## Architecture
- **Frontend**: Vite + React + TypeScript, Three.js, three-bvh-csg, Zustand
- **API**: FastAPI (Python) — proxies Claude API (Opus) for AI shape generation
- **Deploy**: Docker on Alfred (192.168.1.132), nginx on port 3100
- **Repo**: https://github.com/zigforth/part-forge

## Key Directories
- `src/` — React frontend
- `src/engine/` — CSG engine, geometry builders, STL export, parametric templates
- `src/store/` — Zustand state (shapes, selection, undo/redo, view modes)
- `src/components/` — Viewport, Toolbar, ShapeTree, ParamPanel, PromptBar
- `src/theme/` — Design tokens (dark theme, amber accents)
- `src/types/` — Shape, Operation, Template type definitions
- `api/` — FastAPI backend with Claude system prompt for shape generation

## Dev (on AJ's PC — z:/ is NAS at 192.168.1.69)
```
# Node.js path needs: export PATH="$PATH:/c/Program Files/nodejs"
# Python at: /c/Users/andre/AppData/Local/Programs/Python/Python311/python.exe
npm install && npm run dev                    # Frontend on :5173
export ANTHROPIC_API_KEY=... && uvicorn api.main:app --reload  # API on :8000
```
Vite proxies /api/ to localhost:8000 in dev mode.

## Deploy (Alfred — 192.168.1.132)
```
ssh root@192.168.1.132
cd /mnt/nas/part-forge
docker-compose up -d --build    # Use docker-compose not "docker compose"
```
- NAS mounted at /mnt/nas (persisted in fstab)
- .env with ANTHROPIC_API_KEY on Alfred
- Web on :3100, API internal (privileged mode needed for socket permissions)
- API container uses `privileged: true` due to Proxmox Docker socket restrictions

## DNS / Public Access (NOT YET WORKING)
- A record created: partforge.madlads.com.au → public IP
- Blocked: port 443 forwarded to NAS for Oscar Death Race
- Plan: set up Caddy reverse proxy when Xpenology VM is ready (see memory)
- Non-standard ports won't work from AJ's office (firewall blocks them)

## AI Prompt System
- Uses Claude Opus (claude-opus-4-6) with temperature=0 for deterministic output
- Conversational — supports refinement ("no that's an L, make it a U")
- Frontend sends conversation history + current shapes for context
- System prompt includes 4 worked examples with position math
- AI is decent for simple structured parts but not reliable for complex geometry
- Best workflow: AI generates rough shape, user fine-tunes with sliders

## Design
- Dark theme, amber/gold accents (#d4a017), monospace fonts
- All dimensions in mm, snapped to 0.5mm
- Shapes: box, cylinder, sphere, tube
- Operations: add (union), subtract (cut), intersect
- CSG processing: all adds unioned, then subtracts cut, then intersects applied
- Templates: L-bracket, standoff, mounting plate, cable shroud, U-channel, fan grille
- Keyboard shortcuts: 1/2/3 view modes, R rotate, Del delete, Ctrl+Z undo, etc.

## Known Issues / Future Work
- AI shape generation inconsistent for complex parts — needs validation pass or higher-level primitives
- Toolbar clips on narrow screens (Load/Clear buttons hidden)
- No web worker for CSG yet (UI blocks on complex parts)
- No measurement/ruler tools
- No fillet/chamfer
- Needs proper HTTPS via Caddy when Xpenology VM is set up
