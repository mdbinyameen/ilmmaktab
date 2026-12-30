import React, { useEffect, useRef, useState } from "react";
import { Mic, Play, Send, Square, Trash2 } from "lucide-react";
import { quranMarks } from "./quran-marks.js";
import { shareFile } from "./phone.js";
import { Tabs } from "./shelf/Frame.jsx";

export const Arabic = ({ children, as: Tag = "span", ...rest }) => <Tag lang="ar" dir="rtl" {...rest}>{quranMarks(children)}</Tag>;
/** A sentence with the Arabic in it set in the Quran font. */
export const Mixed = ({ children }) => children.split(/([\u0600-\u06ff][\u0600-\u06ff\s]*[\u0600-\u06ff]|[\u0600-\u06ff])/).map((part, i) => (i % 2 ? <Arabic key={i}>{part}</Arabic> : part));
/** The page a letter, an ayah or a class is shown on. */
export const Board = ({ children, className = "", ...rest }) => <div className={"board " + className} {...rest}>{children}</div>;
export const Bar = ({ value, of, label }) => <div className="bar" role="progressbar" aria-label={label} aria-valuemin="0" aria-valuemax={of} aria-valuenow={value}><i style={{ width: (100 * value) / of + "%" }} /></div>;
export const Choice = Tabs;
export const mix = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

/** A sum a young child cannot do, before anything leaves the phone or a class changes. */
export function GrownUp({ why, onPass, onClose }) {
  const [[a, b]] = useState(() => [6 + Math.floor(Math.random() * 4), 12 + Math.floor(Math.random() * 7)]);
  const [answer, set] = useState(""), [wrong, setWrong] = useState(false), box = useRef(null);
  useEffect(() => { box.current.showModal(); }, []);
  return (
    <dialog ref={box} className="gate" onClose={onClose} aria-labelledby="gate">
      <form onSubmit={(event) => { event.preventDefault(); if (Number(answer) === a * b) onPass(); else { setWrong(true); set(""); } }}>
        <h2 id="gate">Ask a grown-up</h2>
        <p>{why}</p>
        <label>What is {a} × {b}?<input inputMode="numeric" autoComplete="off" value={answer} onChange={(event) => set(event.target.value)} /></label>
        {wrong && <p role="alert">That is not right. Try again.</p>}
        <button className="main">Continue</button>
        <button type="button" onClick={onClose}>Cancel</button>
      </form>
    </dialog>
  );
}

/** Records the child reading. The recording stays in memory until a grown-up sends it. With `onKeep` the page keeps it instead, `keep` being the one it has. */
export function Recorder({ name, keep, onKeep, minutes = 3 }) {
  const [state, set] = useState(keep ? "done" : "ready"), [sound, setSound] = useState(() => keep && { blob: keep, url: URL.createObjectURL(keep) }), [error, setError] = useState(""), [gate, ask] = useState(false);
  const recorder = useRef(null), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; if (recorder.current?.state === "recording") recorder.current.stop(); }; }, []);
  useEffect(() => () => { if (sound) URL.revokeObjectURL(sound.url); }, [sound]);
  async function start() {
    setError("");
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { setError("The microphone is off for IlmMaktab. Allow it in the phone's settings, then try again."); return; }
    const chunks = [], tape = (recorder.current = new MediaRecorder(stream, { audioBitsPerSecond: 48000 })), end = setTimeout(() => tape.state === "recording" && tape.stop(), minutes * 60000);
    tape.ondataavailable = ({ data }) => chunks.push(data);
    tape.onstop = () => {
      clearTimeout(end);
      stream.getTracks().forEach((track) => track.stop());
      if (!alive.current) return;
      const blob = new Blob(chunks, { type: tape.mimeType });
      setSound({ blob, url: URL.createObjectURL(blob) });
      set("done");
      onKeep?.(blob);
    };
    tape.start();
    set("on");
    if (!alive.current) tape.stop();
  }
  async function send() {
    ask(false);
    const kind = /mp4/.test(sound.blob.type) ? "m4a" : /ogg/.test(sound.blob.type) ? "ogg" : "webm";
    try { await shareFile(`IlmMaktab ${name}.${kind}`.replace(/[/:]/g, "-"), sound.blob, name); } catch (problem) { if (!/cancel/i.test(problem?.message)) setError("The recording could not be sent. Try again."); }
  }
  return (
    <section className="recorder" aria-label="Record yourself">
      {state !== "on" && <button className="record" onClick={start}><Mic size={20} /> {sound ? "Record again" : "Record yourself"}</button>}
      {state === "on" && <button className="record on" onClick={() => recorder.current.stop()}><Square size={18} /> Stop</button>}
      {state === "done" && sound && <>
        <audio controls src={sound.url} aria-label="Your recording" />
        <div className="row">{!onKeep && <button onClick={() => ask(true)}><Send size={18} /> Send to teacher</button>}<button onClick={() => { setSound(null); set("ready"); onKeep?.(null); }}><Trash2 size={18} /> Delete</button></div>
      </>}
      {state === "on" && <p role="status">Recording. It stops by itself after {minutes} minutes.</p>}
      {error && <p role="alert">{error}</p>}
      {gate && <GrownUp why="This opens the phone's share menu, so the recording can go to the teacher." onPass={send} onClose={() => ask(false)} />}
    </section>
  );
}
