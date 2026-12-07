"""AI Lesson Studio backend (MVP slice): health, script generation (HF or demo), projects."""
import json, os, re, uuid, time
from pathlib import Path
import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ValidationError

load_dotenv()
HF_TOKEN = os.getenv("HF_TOKEN", "")          # never sent to the frontend
DEMO_MODE = os.getenv("DEMO_MODE", "true").lower() == "true"
HF_MODEL = os.getenv("HF_MODEL", "meta-llama/Llama-3.1-8B-Instruct")
HF_URL = "https://router.huggingface.co/v1/chat/completions"  # verify against current HF docs
PROJECTS = Path(__file__).resolve().parent.parent / "output" / "projects"
PROJECTS.mkdir(parents=True, exist_ok=True)
print("DEMO_MODE =", DEMO_MODE)


app = FastAPI(title="AI Lesson Studio")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"],
                   allow_methods=["*"], allow_headers=["*"])

# ---------- schemas ----------
class Scene(BaseModel):
    id: int
    duration: float = Field(gt=0, le=120)
    narration: str
    visual: str
    on_screen_text: str = ""
    animation: str = "fade_in"
    transition: str = "fade"

class Lesson(BaseModel):
    title: str
    language: str
    style: str
    total_duration: float = 0
    scenes: list[Scene] = Field(min_length=1)

class ScriptRequest(BaseModel):
    topic: str = Field(min_length=3, max_length=500)
    language: str = "English"
    speaking_style: str = "Conversational"
    animation_style: str = "Whiteboard"
    audience: str = "Beginner"
    duration: int = 60

# ---------- demo data (only used when DEMO_MODE=true) ----------
def demo_lesson(req: ScriptRequest) -> Lesson:
    rows = [
      ("Socho ek neural network hai: neurons ki layers, jo input se output tak data pass karti hain.", "Paper cards for input, hidden and output layers joined by paper arrows.", "Neural Network", 12),
      ("Training mein backpropagation error ko peeche ki taraf bhejta hai, taaki weights adjust ho sakein.", "Arrow slides backwards from output card to input card.", "Backpropagation", 12),
      ("Gradient basically ek signal hai jo batata hai weight ko kitna aur kis direction mein badalna hai.", "Sticky note with a slope and an arrow.", "Gradient = direction + size", 12),
      ("Problem yeh hai ki har layer pe gradient multiply hota hai, aur chhote numbers multiply karte rahe toh woh almost zero ho jaata hai.", "Cards shrink one by one from big to tiny.", "0.1 x 0.1 x 0.1 ...", 14),
      ("Isliye early layers ko almost koi signal nahi milta, aur network seekh nahi paata. Yehi vanishing gradient hai.", "First layer card fades while a 'stuck' label appears.", "Early layers stop learning", 10),
    ]
    scenes = [Scene(id=i+1, duration=d, narration=n, visual=v, on_screen_text=t,
                    animation="pop_in") for i, (n, v, t, d) in enumerate(rows)]
    return Lesson(title="Vanishing Gradient Problem", language=f"{req.language} ({req.speaking_style})",
                  style=req.animation_style, total_duration=sum(s.duration for s in scenes), scenes=scenes)

# ---------- Hugging Face service ----------
STYLE_NOTES = {"Hinglish": "Natural Hindi+English mix in Roman script.",
               "Tanglish": "Natural Tamil+English mix in Roman script."}

def build_prompt(r: ScriptRequest) -> str:
    return f"""Create an educational animated lesson as JSON ONLY (no markdown).
Topic: {r.topic}
Language: {r.language}. Speaking style: {r.speaking_style}. {STYLE_NOTES.get(r.speaking_style, '')}
Keep technical terms in English (Neural Network, Gradient, API, RAG...). Avoid formal textbook tone.
Audience: {r.audience}. Total duration about {r.duration} seconds. Animation style: {r.animation_style}.
Schema: {{"title":str,"language":str,"style":str,"total_duration":number,"scenes":[{{"id":int,"duration":number,"narration":str,"visual":str,"on_screen_text":str,"animation":str,"transition":str}}]}}
Use 4-7 scenes whose durations sum to about {r.duration}."""

def extract_json(text: str) -> dict:
    """Parse JSON, falling back to the outermost {...} block in the text."""
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", text, re.S)
        if not m:
            raise ValueError("no JSON found")
        return json.loads(m.group(0))

def call_hf(messages: list[dict]) -> str:
    if not HF_TOKEN:
        raise HTTPException(401, "HF_TOKEN is missing. Add it to backend/.env or enable DEMO_MODE.")
    try:
        r = httpx.post(HF_URL, headers={"Authorization": f"Bearer {HF_TOKEN}"}, timeout=90,
                       json={"model": HF_MODEL, "messages": messages, "max_tokens": 2000, "temperature": 0.6})
    except httpx.TimeoutException:
        raise HTTPException(504, "Hugging Face timed out. Try again.")
    except httpx.HTTPError:
        raise HTTPException(502, "Could not reach Hugging Face. Check your network.")
    if r.status_code in (401, 403): raise HTTPException(401, "Hugging Face rejected the token.")
    if r.status_code == 429: raise HTTPException(429, "Rate limit reached. Wait a moment and retry.")
    if r.status_code >= 400: raise HTTPException(502, f"Model unavailable ({r.status_code}). Try another HF_MODEL.")
    return r.json()["choices"][0]["message"]["content"]

def generate_lesson(req: ScriptRequest) -> Lesson:
    msgs = [{"role": "user", "content": build_prompt(req)}]
    out = call_hf(msgs)
    for attempt in range(2):  # one retry with a correction prompt
        try:
            lesson = Lesson(**extract_json(out))
            lesson.total_duration = sum(s.duration for s in lesson.scenes)
            return lesson
        except (ValueError, ValidationError):
            if attempt == 1: break
            out = call_hf(msgs + [{"role": "assistant", "content": out},
                {"role": "user", "content": "That was not valid for the schema. Return ONLY the corrected JSON."}])
    raise HTTPException(422, "The AI returned an invalid lesson. Please try again.")

# ---------- routes ----------
@app.get("/")
def root(): return {"app": "AI Lesson Studio"}

@app.get("/health")
def health():
    return {"status": "ok", "demo_mode": DEMO_MODE, "hf_configured": bool(HF_TOKEN),
            "model": HF_MODEL, "ffmpeg": bool(__import__("shutil").which("ffmpeg"))}

@app.post("/api/generate-script")
def generate_script(req: ScriptRequest):
    if req.language not in {"English", "Hindi", "Tamil", "Kannada"}:
        raise HTTPException(400, "Unsupported language.")
    lesson = demo_lesson(req) if DEMO_MODE else generate_lesson(req)
    return {"lesson": lesson, "demo": DEMO_MODE}

# Honest placeholders: these stages are not implemented yet, so say so.
for _p in ("generate-storyboard", "generate-animation", "generate-voiceover", "generate-video"):
    app.post(f"/api/{_p}")(lambda: (_ for _ in ()).throw(HTTPException(501, "Not implemented in this MVP.")))

def _path(pid: str) -> Path:
    if not re.fullmatch(r"[a-f0-9]{8}", pid): raise HTTPException(400, "Bad id.")
    return PROJECTS / f"{pid}.json"

@app.post("/api/projects")
def save_project(lesson: Lesson):
    pid = uuid.uuid4().hex[:8]
    _path(pid).write_text(json.dumps({"id": pid, "created": time.time(), "lesson": lesson.model_dump()}))
    return {"id": pid}

@app.get("/api/projects")
def list_projects():
    return [json.loads(p.read_text()) for p in sorted(PROJECTS.glob("*.json"), reverse=True)]

@app.get("/api/projects/{pid}")
def get_project(pid: str):
    p = _path(pid)
    if not p.exists(): raise HTTPException(404, "Project not found.")
    return json.loads(p.read_text())

@app.delete("/api/projects/{pid}")
def delete_project(pid: str):
    _path(pid).unlink(missing_ok=True); return {"deleted": pid}
