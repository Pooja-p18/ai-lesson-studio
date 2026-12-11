## Current Project Progress

AI Lesson Studio currently supports AI-powered educational lesson script generation using a locally hosted language model.

### Implemented Features
- FastAPI backend with REST API endpoints.
- Local AI integration using Ollama.
- Qwen 2.5 3B model for lesson generation.
- Topic-based educational script generation.
- Structured JSON output with scene-wise narration and visual descriptions.
- Lesson validation using Pydantic.
- Project saving, retrieval, listing and deletion.
- FFmpeg availability check.

### Technology Stack
- **Frontend:** Node.js
- **Backend:** Python, FastAPI
- **AI Model Runtime:** Ollama
- **Language Model:** Qwen 2.5 3B

### Local Setup

1. Install [Ollama](https://ollama.com/).
2. Download the model:

   `ollama pull qwen2.5:3b`

3. Configure `backend/.env` using `backend/.env.example`.
4. Start the backend:

   `uvicorn app.main:app --reload --port 8000`

5. Open the API documentation at `http://localhost:8000/docs`.

### Development Roadmap
- Frontend and backend integration.
- Animated educational scene generation.
- AI voiceover generation.
- Caption generation.
- Final educational video rendering and export.

**Current status:** AI lesson script generation using local Ollama is implemented and tested. Animation, voiceover and final video generation are still under development.