import React, { useEffect, useRef, useState } from "react";
import { ChevronRight, Mic, Square } from "lucide-react";
import { notice } from "./listen-notice.js";
import { useSaved } from "./store.js";
import { Arabic, Bar, Board, mix } from "./ui.jsx";

const TRIES = 3, ROUND = 5, LONGEST = 15000, QUIET = 1300;
let worker, number = 0;
const waiting = new Map();
/** Asks the worker whether a recording matches one of the readings. */
function check(sound, readings) {
  if (!worker) {
    worker = new Worker(new URL("./listen-worker.js", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => { const job = waiting.get(data.id); waiting.delete(data.id); if (data.error) job?.fail(new Error(data.error)); else job?.done(data.result); };
    worker.onerror = () => { waiting.forEach(({ fail }) => fail(new Error("worker"))); waiting.clear(); worker.terminate(); worker = undefined; };
  }
  return new Promise((done, fail) => { waiting.set(++number, { done, fail }); worker.postMessage({ id: number, sound, readings }, [sound.buffer]); });
}

/** Records until the child is quiet, or taps Stop. The sound stays in memory and is dropped after the check. */
async function record(onStop) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } });
  const chunks = [], tape = new MediaRecorder(stream), room = new AudioContext(), meter = room.createAnalyser(), wave = new Float32Array(meter.fftSize);
  room.createMediaStreamSource(stream).connect(meter);
  const begun = Date.now();
  let loudest = 0, spoke = 0;
  const watch = setInterval(() => {
    meter.getFloatTimeDomainData(wave);
    const now = Math.sqrt(wave.reduce((sum, value) => sum + value * value, 0) / wave.length);
    loudest = Math.max(loudest, now);
    if (now > 0.01 && now > loudest / 6) spoke = Date.now();
    if (Date.now() - begun > LONGEST || (spoke && Date.now() - spoke > QUIET)) stop();
  }, 100);
  const stop = () => { if (tape.state === "recording") tape.stop(); };
  tape.ondataavailable = ({ data }) => chunks.push(data);
  tape.onstop = async () => {
    clearInterval(watch); room.close(); stream.getTracks().forEach((track) => track.stop());
    try { onStop((await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await new Blob(chunks, { type: tape.mimeType }).arrayBuffer())).getChannelData(0).slice()); } catch { onStop(new Float32Array(0)); }
  };
  tape.start();
  return stop;
}

export const Notice = () => notice.map(({ lang, text }) => <p key={lang} lang={lang} dir={lang === "en" ? undefined : "rtl"}>{text}</p>);

/** Practice that listens. A match opens the next word. After three tries the child may go on, and the teacher is asked to listen.
    `onEnd(ask)` ends the round, and `onFail` tells the page that listening does not work here, so nothing stays locked. */
export default function Listen({ list, rule, onEnd, onFail }) {
  const [round] = useState(() => mix(list).slice(0, ROUND)), [at, setAt] = useState(0), [tries, setTries] = useState(0), [state, set] = useState("ready"), [result, setResult] = useState(null), [error, setError] = useState(""), [ask, setAsk] = useState([]), [read, setRead] = useSaved("listenNotice", false);
  const stop = useRef(null), alive = useRef(true), item = round[at];
  useEffect(() => { alive.current = true; return () => { alive.current = false; stop.current?.(); }; }, []);
  const fail = (text) => { set("ready"); setError(text); onFail(); };
  async function start() {
    setError(""); setResult(null); set("starting");
    try {
      stop.current = await record(async (sound) => {
        if (!alive.current) return;
        set("checking");
        try {
          const answer = sound.length ? await check(sound, item.readings) : { ok: false, quiet: true, advice: "" };
          if (!alive.current) return;
          setResult(answer); set("ready");
          // Silence is not a try.
          if (!answer.ok && !answer.quiet) setTries((count) => count + 1);
        } catch { if (alive.current) fail("Listening does not work on this phone. You can go on without it."); }
      });
      if (alive.current) set("on"); else stop.current();
    } catch { if (alive.current) fail("The microphone is off for IlmMaktab. Allow it in the phone's settings, or go on without listening."); }
  }
  function next(skipped) {
    const asked = skipped ? [...ask, item.text] : ask;
    setAsk(asked); setTries(0); setResult(null); setAt(at + 1);
    if (at + 1 === round.length) onEnd(asked.length > 0);
  }
  if (!read) return <section className="listen" aria-label="Before you start"><Board><b>Before you start</b><Notice /><button className="main" onClick={() => setRead(true)}>I understand</button></Board></section>;
  if (!item) return <Board role="status"><b>{ask.length ? "Read these to your teacher" : "Your reading matched every time"}</b>{ask.map((text) => <Arabic as="p" className="ayah" key={text}>{text}</Arabic>)}{ask.length === 0 && <p>Your teacher may still hear things that the app cannot.</p>}</Board>;
  return (
    <section className="listen" aria-label="Read aloud">
      <Bar label="Practice" value={at} of={round.length} />
      <Board><Arabic as="p" className="ayah">{item.text}</Arabic>{item.ref && <small>{item.ref}</small>}</Board>
      <div role="status">
        {state === "on" && <p>Read it aloud. The app stops when you are quiet.</p>}
        {state === "checking" && <p>Checking…</p>}
        {result?.ok && <p className="found">It matches.</p>}
        {result?.quiet && <p>Nothing was heard. Hold the phone closer and read again.</p>}
        {result && !result.ok && !result.quiet && <p>{result.advice ? `Try again. ${result.advice}` : "That was not clear enough to match. Read it again slowly."}</p>}
      </div>
      {error && <p role="alert">{error}</p>}
      {result?.ok ? <button className="main" onClick={() => next(false)}>{at + 1 < round.length ? "Next" : "Finish practice"} <ChevronRight size={18} /></button>
        : state === "on" ? <button className="record on" onClick={() => stop.current()}><Square size={18} /> Stop</button>
          : <button className="record" disabled={state !== "ready"} onClick={start}><Mic size={20} /> Read aloud</button>}
      {tries >= TRIES && !result?.ok && state === "ready" && <button className="second" onClick={() => next(true)}>Go on, and ask my teacher</button>}
      <p className="note">{rule ? "The app compares the sounds with the lesson." : "The app hears the letters and vowels here, but not the rule of this lesson. Your teacher listens for that."} It can be wrong. The sound stays on this phone and is not kept.</p>
    </section>
  );
}
