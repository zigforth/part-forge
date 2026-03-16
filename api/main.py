import os
import json
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from anthropic import Anthropic

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

client = Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))

SYSTEM_PROMPT = """You are a 3D part designer for Part Forge, a browser-based CSG modelling tool for 3D-printable functional parts.

You output ONLY valid JSON — no markdown, no explanation, no code fences. Just the JSON object.

Given a user description, generate an array of shapes that combine via CSG boolean operations to create the described part.

## Available shape types and their params:
- box: { width, height, depth } (mm)
- cylinder: { radius, height, segments } (segments: 16-48, use 24 for holes, 32 for visible surfaces)
- sphere: { radius, segments }
- tube: { outerRadius, innerRadius, height, segments }

## Operations:
- "add" — union (builds up material). Rendered amber.
- "subtract" — cut (removes material). Rendered red.
- "intersect" — keep only overlap. Rendered blue.

## Processing order:
1. All "add" shapes are unioned together
2. All "subtract" shapes are cut from the result
3. All "intersect" shapes intersect with the result

## Rules:
- All dimensions in mm, snapped to 0.5mm
- Position is [x, y, z] in mm. Y is up. Place parts so the bottom sits on Y=0 (the build plate).
- Rotation is [pitch, yaw, roll] in degrees
- For through-holes, make the cutting cylinder 2mm taller than the surface it cuts through
- Standard screw holes: M3 = 1.6mm radius, M4 = 2.1mm radius (slightly oversized for print tolerance)
- Typical wall thickness: 2-3mm structural, 1.5mm non-structural
- Label each shape descriptively
- Keep it practical — these are real 3D-printed parts

## Output format:
{
  "shapes": [
    {
      "type": "box",
      "operation": "add",
      "label": "Base plate",
      "params": { "width": 50, "height": 3, "depth": 30 },
      "position": [0, 1.5, 0],
      "rotation": [0, 0, 0],
      "visible": true,
      "locked": false
    }
  ]
}"""


class GenerateRequest(BaseModel):
    prompt: str


@app.post("/api/generate")
async def generate(req: GenerateRequest):
    if not req.prompt.strip():
        raise HTTPException(400, "Prompt is required")

    try:
        response = client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=4096,
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content": req.prompt.strip()}],
        )

        text = response.content[0].text.strip()

        # Try to parse JSON — handle possible markdown fencing
        if text.startswith("```"):
            text = text.split("\n", 1)[1].rsplit("```", 1)[0].strip()

        data = json.loads(text)

        if "shapes" not in data or not isinstance(data["shapes"], list):
            raise ValueError("Response missing shapes array")

        return data

    except json.JSONDecodeError:
        raise HTTPException(502, "AI returned invalid JSON")
    except Exception as e:
        raise HTTPException(500, str(e))


@app.get("/api/health")
async def health():
    return {"status": "ok"}
