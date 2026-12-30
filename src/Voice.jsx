import React, { useEffect, useState } from "react";
import { Mic, Send } from "lucide-react";
import { toAddress, toBlob, voiceFile, voiceKey, work } from "./homework.js";
import { shareFile } from "./phone.js";
import { load, save } from "./store.js";
import { GrownUp, Recorder } from "./ui.jsx";

/** A teacher's own reading of one step or surah. The app has no recordings of its own, so this is heard only once a teacher sends it. */
export default function Voice({ course, step }) {
  const [voice, set] = useState(null), [url, setUrl] = useState(""), [making, make] = useState(false), [gate, ask] = useState(""), [name, setName] = useState(() => load("teacher", "")), [error, setError] = useState("");
  const key = voiceKey({ course, step });
  useEffect(() => { let active = true; work.get(key).then((found) => active && set(found || null), () => {}); return () => { active = false; }; }, [key]);
  useEffect(() => { if (!voice) return setUrl(""); const made = URL.createObjectURL(toBlob(voice.sound)); setUrl(made); return () => URL.revokeObjectURL(made); }, [voice]);
  async function keep(blob) {
    try {
      if (!blob) { await work.remove(key); set(null); return; }
      const next = { course, step, teacher: name.trim() || "Teacher", sound: (await toAddress(blob)).replace(/;\s+/g, ";") };
      await work.put(key, next); set(next);
    } catch { setError("The phone has no room to save this recording."); }
  }
  async function send() {
    ask("");
    if (!name.trim()) return setError("Write your name, so the students know whose voice it is.");
    try { await shareFile(`${name.trim()} ${step}.ilmmaktab`.replace(/[^\p{L}\p{N}\p{M} .-]/gu, ""), voiceFile({ ...voice, teacher: name.trim() }), step); } catch (problem) { if (!/cancel|abort/i.test(problem?.message + problem?.name)) setError("The recording could not be sent. Try again."); }
  }
  return (
    <section className="voice" aria-label="Teacher's reading">
      {voice && !making && <><b>Listen to {voice.teacher}</b><audio controls src={url || undefined} aria-label={voice.teacher + "'s reading"} /></>}
      {!making ? <button onClick={() => ask("make")}><Mic size={18} /> {voice ? "Change this recording" : "Teachers: record this for your students"}</button> : <>
        <label>Teacher's name<input maxLength="60" value={name} onChange={(event) => { setName(event.target.value); save("teacher", event.target.value); }} /></label>
        <Recorder keep={voice && toBlob(voice.sound)} onKeep={keep} minutes={10} />
        <div className="row"><button disabled={!voice} onClick={() => ask("send")}><Send size={18} /> Send to students</button><button onClick={() => make(false)}>Done</button></div>
      </>}
      {error && <p role="alert">{error}</p>}
      {gate && <GrownUp why={gate === "make" ? "Only a teacher should record the reading that students learn from." : "This opens the phone's share menu, so your recording can go to the class."} onClose={() => ask("")} onPass={() => { if (gate === "send") return send(); ask(""); make(true); }} />}
    </section>
  );
}
