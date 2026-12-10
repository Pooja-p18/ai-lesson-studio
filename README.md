# AI Lesson Studio
Turn any idea into an engaging animated lesson. This is a **working MVP slice**: UI, FastAPI backend, Hugging Face script generation, Demo Mode, editable storyboard, animated SVG preview (3+ looks), and project saving.

## Architecture
React (Vite) -> FastAPI (`backend/app/main.py`) -> Hugging Face chat API -> Pydantic-validated scene JSON -> SVG preview in the browser. The HF token lives only in `backend/.env`.

## Prerequisites
Python 3.10+, Node 18+, (later) FFmpeg.

## Backend
```
cd backend
python -m venv venv
venv\Scripts\activate        # Windows   |  source venv/bin/activate  (Mac/Linux)
pip install -r requirements.txt
copy .env.example .env       # or cp
uvicorn app.main:app --reload --port 8000
```
## Frontend
```
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

## Test Demo Mode
Keep `DEMO_MODE=true` in `.env`. Click Generate Lesson: you get the 5-scene Vanishing Gradient lesson (labelled "Demo data, no AI called").

## Test real AI
1. Create a token at huggingface.co/settings/tokens (permission to call Inference Providers).
2. In `.env`: `HF_TOKEN=hf_...`, `DEMO_MODE=false`, and set `HF_MODEL` to a chat model listed in the current Inference Providers docs.
3. Restart uvicorn.

## Troubleshooting
- "Cannot reach the backend": start uvicorn on port 8000.
- 401: token missing/invalid. 429: rate limit. "Model unavailable": change `HF_MODEL`.
- Check `http://localhost:8000/health`.

## Not built yet (roadmap)
Voiceover (`/api/generate-voiceover`), audio-driven timing, FFmpeg MP4 render, per-scene regenerate, Tanglish/Hinglish TTS support check, progress/job polling, Tailwind/Lucide, separate service/animation modules. Those endpoints return HTTP 501 on purpose.

### Recent Progress

- Set up Ollama for local AI model execution.
- Exploring Qwen 2.5 for locally generated educational content.
- Working towards replacing cloud-based inference with local model inference.
- Next: Integrate Ollama with the FastAPI backend and implement AI-powered scene generation.