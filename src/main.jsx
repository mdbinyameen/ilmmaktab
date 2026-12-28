import "@fontsource-variable/figtree";
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/amiri/arabic-700.css";
import "@fontsource/noto-nastaliq-urdu/arabic-400.css";
import "./style.css";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BookOpen, Brain, Info, Video } from "lucide-react";
import Steps, { stepCount } from "./Steps.jsx";
import Course from "./Course.jsx";
import Memorise from "./Memorise.jsx";
import Classes from "./Classes.jsx";
import About from "./About.jsx";
import { lessons } from "./lessons/course.js";
import { cleanClass, nextLessons } from "./classes.js";
import { load, useSaved } from "./store.js";
import { onReminder } from "./phone.js";
import { Arabic, Bar, Board } from "./ui.jsx";

// The open screen lives in the address, so the phone's back button works: #learn/qaida/3
const read = () => location.hash.slice(1).split("/").filter(Boolean).map(decodeURIComponent);
const visit = (...parts) => { location.hash = parts.filter((part) => part !== null && part !== undefined).join("/"); };

const paths = [["qaida", "Qaida", "ا ب ت", "Read the letters, then words"], ["tajweed", "Tajweed", "نّ", "Read the Quran correctly"], ["arabic", "Arabic", "كِتَاب", "Understand the words"]];
function Home({ classes }) {
  const next = classes.map((item) => [nextLessons(item)[0], item]).filter(([at]) => at && at - Date.now() < 86400000).sort((a, b) => a[0] - b[0])[0];
  return (
    <>
      <h1 className="brand">IlmMaktab</h1>
      {next && <button className="nextClass" onClick={() => visit("classes", next[1].id)}><Video size={20} /><span><b>{next[1].name}</b><small>{new Date(next[0]).toLocaleString(undefined, { weekday: "long", hour: "2-digit", minute: "2-digit" })}</small></span></button>}
      {paths.map(([id, name, sample, about]) => {
        const of = id === "arabic" ? lessons.length : stepCount(id), done = load(id, []).length;
        return <button className="path" key={id} onClick={() => visit("learn", id)}><Board><Arabic className="big">{sample}</Arabic></Board><span><b>{name}</b><small>{about}</small><Bar label={name + " progress"} value={done} of={of} /><small>{done} of {of}</small></span></button>;
      })}
      <p className="note">IlmMaktab helps a child practise beside a teacher. It does not replace one.</p>
    </>
  );
}

function App() {
  const [[tab = "learn", first, second], set] = useState(read);
  const [saved, setClasses] = useSaved("classes", []);
  const classes = saved.map(cleanClass).filter(Boolean);
  useEffect(() => {
    const change = () => { set(read()); document.querySelector("main").scrollTop = 0; };
    addEventListener("hashchange", change);
    onReminder((id) => visit("classes", id));
    return () => removeEventListener("hashchange", change);
  }, []);
  const at = second === undefined ? null : Number(second);
  const go = (step) => (step === "home" ? visit("learn") : visit("learn", first, step));
  return (
    <>
      <main>
        {tab === "memorise" ? <Memorise surah={Number(first)} ayah={at || 0} go={(surah, ayah) => visit("memorise", surah, ayah)} />
          : tab === "classes" ? <Classes classes={classes} setClasses={setClasses} open={first} go={(id) => visit("classes", id)} />
          : tab === "about" ? <About />
          : first === "qaida" || first === "tajweed" ? <Steps key={first} kind={first} at={at} go={go} />
          : first === "arabic" ? <Course at={at} go={go} /> : <Home classes={classes} />}
      </main>
      <nav aria-label="Main">{[["learn", "Learn", BookOpen], ["memorise", "Memorise", Brain], ["classes", "Classes", Video], ["about", "About", Info]].map(([id, name, Icon]) => <button key={id} aria-current={tab === id ? "page" : undefined} onClick={() => visit(id)}><Icon size={22} />{name}</button>)}</nav>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
