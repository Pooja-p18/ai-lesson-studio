import { useEffect, useRef, useState } from "react";

const LANGS = ["English", "Hindi", "Tamil", "Kannada"];
const SPEAK = ["Standard", "Conversational", "Hinglish", "Tanglish"];
const STYLES = ["Whiteboard", "Hand-drawn", "Craft / Paper", "Doodle", "Educational Diagram"];
const AUD = ["Beginner", "Intermediate", "Advanced"];
const DUR = [30, 60, 120, 180];
const EXAMPLES = ["What is RAG?", "How does a CNN work?", "What is Gradient Descent?", "Explain Photosynthesis", "How does an API work?"];

// Same scene JSON, different look: this table is the (tiny) style engine.
const LOOK = {
  "Whiteboard": { bg: "#fff", card: "#fff", stroke: "#111", font: "Caveat", dash: false, shadow: false },
  "Hand-drawn": { bg: "#fffdf5", card: "#fffdf5", stroke: "#444", font: "Caveat", dash: true, shadow: false },
  "Craft / Paper": { bg: "#e8dcc4", card: "#fff9e8", stroke: "#b08a4a", font: "Manrope", dash: false, shadow: true },
  "Doodle": { bg: "#fff6d6", card: "#ffe9a8", stroke: "#e07a2f", font: "Caveat", dash: true, shadow: false },
  "Educational Diagram": { bg: "#f4f7fb", card: "#fff", stroke: "#3b6fb6", font: "Manrope", dash: false, shadow: false },
};

function SceneArt({ scene, style, k }) {
  const L = LOOK[style] || LOOK.Whiteboard;
  const box = (x, cls) => (
    <g className={cls}>
      <rect x={x} y="120" width="150" height="110" rx={L.dash ? 18 : 8} fill={L.card} stroke={L.stroke} strokeWidth="3"
        strokeDasharray={L.dash ? "8 5" : "0"} style={L.shadow ? { filter: "drop-shadow(4px 6px 0 rgba(0,0,0,.18))" } : {}} />
    </g>);
  return (
    <svg key={k} viewBox="0 0 640 360" width="100%" height="100%" style={{ background: L.bg }}>
      {box(60, "pop")}{box(245, "pop2")}{box(430, "pop3")}
      <g stroke={L.stroke} strokeWidth="3" fill="none" className="pop3">
        <path d="M212 175h30M397 175h30" /><path d="M236 168l8 7-8 7M421 168l8 7-8 7" />
      </g>
      <text x="320" y="70" textAnchor="middle" fontSize="34" fontWeight="700" fill={L.stroke} fontFamily={L.font} className="pop">{scene.on_screen_text}</text>
      <foreignObject x="40" y="260" width="560" height="90">
        <div style={{ font: "600 14px Manrope", color: "#444", textAlign: "center" }}>{scene.visual}</div>
      </foreignObject>
    </svg>);
}

export default function App() {
  const [topic, setTopic] = useState("Explain the Vanishing Gradient Problem in Neural Networks");
  const [o, setO] = useState({ language: "Hindi", speaking_style: "Hinglish", animation_style: "Craft / Paper", audience: "Beginner", duration: 60 });
  const [health, setHealth] = useState(null);
  const [lesson, setLesson] = useState(null);
  const [demo, setDemo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timer = useRef(null);

  useEffect(() => { fetch("/health").then(r => r.json()).then(setHealth).catch(() => setHealth(false)); }, []);
  const err = m => { setToast(m); setTimeout(() => setToast(""), 5000); };

  async function generate() {
    if (topic.trim().length < 3) return err("Enter a topic first.");
    setBusy(true); setPlaying(false);
    try {
      const r = await fetch("/api/generate-script", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, ...o }) });
      const d = await r.json();
      if (!r.ok) throw new Error(typeof d.detail === "string" ? d.detail : "Request failed.");
      setLesson(d.lesson); setDemo(d.demo); setCur(0);
    } catch (e) { err(e.message === "Failed to fetch" ? "Cannot reach the backend. Is it running on port 8000?" : e.message); }
    setBusy(false);
  }

  // Preview: advance scene when its duration elapses (no audio yet, so durations are the script's estimates).
  useEffect(() => {
    clearTimeout(timer.current);
    if (playing && lesson) timer.current = setTimeout(() => {
      if (cur < lesson.scenes.length - 1) setCur(cur + 1); else setPlaying(false);
    }, lesson.scenes[cur].duration * 1000);
    return () => clearTimeout(timer.current);
  }, [playing, cur, lesson]);

  const edit = (i, patch) => setLesson(l => ({ ...l, scenes: l.scenes.map((s, j) => j === i ? { ...s, ...patch } : s) }));
  const del = i => { setLesson(l => ({ ...l, scenes: l.scenes.filter((_, j) => j !== i) })); setCur(0); };
  const move = (i, d) => setLesson(l => { const s = [...l.scenes]; const j = i + d; if (j < 0 || j >= s.length) return l; [s[i], s[j]] = [s[j], s[i]]; return { ...l, scenes: s }; });
  const save = async () => {
    const r = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(lesson) });
    r.ok ? err("Project saved.") : err("Could not save the project.");
  };
  const Chips = ({ items, k }) => <div className="chips">{items.map(v => <button key={v} className={"chip" + (o[k] === v ? " on" : "")} onClick={() => setO({ ...o, [k]: v })}>{k === "duration" ? (v < 120 ? v + " sec" : v / 60 + " min") : v}</button>)}</div>;

  return (
    <div className="app">
      <aside>
        <h1>AI Lesson Studio</h1>
        {["Create", "My Projects", "Templates", "History", "Settings"].map((n, i) => <button key={n} className={i === 0 ? "on" : ""}>{n}</button>)}
        <div className="status">
             {health === null
             ? "Checking backend…"
             : health === false
             ? "Backend offline"
             : health.demo_mode
             ? "Demo Mode"
             : health.ollama_configured
             ? `Ollama connected · ${health.model}`
             : "Ollama not configured"}
        </div>
      </aside>
      <main>
        <h2>Create an animated lesson{health?.demo_mode && <span className="badge">Demo Mode</span>}</h2>
        <p className="sub">Turn any topic into a visual lesson with AI.</p>
        <label>What do you want to teach?</label>
        <textarea value={topic} onChange={e => setTopic(e.target.value)} placeholder="Explain the Vanishing Gradient Problem to a beginner..." />
        <div className="chips" style={{ marginTop: 8 }}>{EXAMPLES.map(x => <button key={x} className="chip" onClick={() => setTopic(x)}>{x}</button>)}</div>
        <label>Language</label><Chips items={LANGS} k="language" />
        <label>Speaking style</label><Chips items={SPEAK} k="speaking_style" />
        <label>Animation style</label><Chips items={STYLES} k="animation_style" />
        <label>Audience</label><Chips items={AUD} k="audience" />
        <label>Duration</label><Chips items={DUR} k="duration" />
        <button className="go" disabled={busy} onClick={generate}>{busy ? "Writing your lesson…" : "Generate Lesson"}</button>

        {lesson && <>
          <h2 style={{ marginTop: 36 }}>{lesson.title}{demo && <span className="badge">Demo data, no AI called</span>}</h2>
          <p className="sub">{lesson.scenes.length} scenes · {lesson.total_duration}s · {lesson.language}</p>
          <div className="stage"><SceneArt scene={lesson.scenes[cur]} style={o.animation_style} k={cur + String(playing)} /></div>
          <div className="row">
            <button className="chip" onClick={() => setCur(Math.max(0, cur - 1))}>Previous</button>
            <button className="chip on" onClick={() => setPlaying(!playing)}>{playing ? "Pause" : "Play"}</button>
            <button className="chip" onClick={() => setCur(Math.min(lesson.scenes.length - 1, cur + 1))}>Next</button>
            <button className="chip" onClick={() => { setCur(0); setPlaying(true); }}>Restart</button>
            <button className="chip" onClick={save}>Save project</button>
          </div>
          <div className="tl" style={{ margin: "14px 0" }}>{lesson.scenes.map((s, i) => <div key={i} className={i === cur ? "on" : ""} style={{ flex: s.duration }} onClick={() => setCur(i)}>Scene {i + 1}</div>)}</div>
          <h2 style={{ fontSize: 20 }}>Your Storyboard</h2>
          <div className="cards" style={{ marginTop: 10 }}>{lesson.scenes.map((s, i) => (
            <div className="card" key={i}><b>{i + 1}</b><div>
              <textarea value={s.narration} onChange={e => edit(i, { narration: e.target.value })} />
              <textarea value={s.visual} onChange={e => edit(i, { visual: e.target.value })} style={{ minHeight: 40, marginTop: 6 }} />
              <div className="row" style={{ marginTop: 6 }}>
                <small>Duration (s)</small><input type="number" min="3" max="60" value={s.duration} style={{ width: 60 }} onChange={e => edit(i, { duration: +e.target.value || 3 })} />
                <small>{s.animation}</small>
                <button className="chip" onClick={() => move(i, -1)}>Up</button><button className="chip" onClick={() => move(i, 1)}>Down</button>
                <button className="chip" onClick={() => del(i)}>Delete</button>
              </div></div></div>))}</div>
          <p className="sub" style={{ marginTop: 16 }}>Voiceover and MP4 export are not built yet. See the README roadmap.</p>
        </>}
      </main>
      {toast && <div className="toast">{toast}</div>}
    </div>);
}
