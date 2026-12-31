import "@fontsource-variable/figtree";
import "@fontsource-variable/literata";
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/amiri/arabic-700.css";
import "@fontsource/noto-nastaliq-urdu/arabic-400.css";
import "./style.css";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BookOpen, Brain, Info, Video } from "lucide-react";
import { watchTouch } from "./shelf/haptics.js";
import Steps, { stepCount } from "./Steps.jsx";
import Course from "./Course.jsx";
import Memorise from "./Memorise.jsx";
import Classes from "./Classes.jsx";
import About from "./About.jsx";
import { useStudents } from "./Students.jsx";
import { useSync } from "./Sync.jsx";
import { lessons } from "./lessons/course.js";
import { cleanClass, nextLessons } from "./classes.js";
import { savedHomework } from "./homework.js";
import { WorkList } from "./Homework.jsx";
import { load, save, useSaved } from "./store.js";
import { clearSent, onReminder, setReminders } from "./phone.js";
import { quranMarks } from "./quran-marks.js";
import { Frame, Sky } from "./shelf/Frame.jsx";
import { PaperBook } from "./shelf/PaperReader.jsx";
import data from "./data/quran.json";
import { Arabic, Bar, Board } from "./ui.jsx";

// The open screen lives in the address, so the phone's back button works: #learn/qaida/3
const read = () => location.hash.slice(1).split("/").filter(Boolean).map(decodeURIComponent);
const visit = (...parts) => { location.hash = parts.filter((part) => part !== null && part !== undefined).join("/"); };

const paths = [["qaida", "Qaida", "ا ب ت", "Read the letters, then words"], ["tajweed", "Tajweed", "نّ", "Read the Quran correctly"], ["arabic", "Arabic", "كِتَاب", "Understand the words"]];
// The surahs of the app as one book. An ayah ends with its number, as in a mushaf.
const mushaf = {
  rtl: true, start: (place) => place.ayah,
  chapters: [...data.surahs].sort((a, b) => a.number - b.number).map(({ number, name, ayahs }) => ({
    title: name, holds: (place) => place.surah === number, place: (ayah) => ({ surah: number, ayah }),
    load: async () => [{ text: name, head: true, lang: "en", at: 1 }, ...(number === 1 ? [] : [{ text: quranMarks(data.surahs[0].ayahs[0].text), lang: "ar", at: 1 }]),
      ...ayahs.map(({ text }, i) => ({ text: `${quranMarks(text)} \u06dd${(i + 1).toLocaleString("ar-EG", { useGrouping: false })} `, lang: "ar", at: i + 1, runs: true }))],
  })),
};
function Book({ surah, ayah }) {
  const place = data.surahs.some(({ number }) => number === surah) ? { surah, ayah: ayah + 1 } : load("book", { surah: 1, ayah: 1 });
  return <PaperBook title="Al-Fatihah and Juz Amma" source={mushaf} start={place} onPlace={(now) => save("book", now)} close={() => visit("memorise")} />;
}
function Home({ classes, homework }) {
  const next = classes.map((item) => [nextLessons(item)[0], item]).filter(([at]) => at && at - Date.now() < 86400000).sort((a, b) => a[0] - b[0])[0];
  const todo = homework.filter(({ own, sent, reply, record, write }) => !own && (record || write) && (!sent || reply?.result === "again"));
  return (
    <>
      <Sky name="IlmMaktab" greeting="Assalamu alaikum" title="What will you learn today?">{next && <button className="nextClass" onClick={() => visit("classes", next[1].id)}><Video size={20} /><span><b>{next[1].name}</b><small>{new Date(next[0]).toLocaleString(undefined, { weekday: "long", hour: "2-digit", minute: "2-digit" })}</small></span></button>}</Sky>
      {!!todo.length && <><h2>Homework</h2><WorkList list={todo} go={(...parts) => visit("classes", ...parts)} /></>}
      {paths.map(([id, name, sample, about]) => {
        const of = id === "arabic" ? lessons.length : stepCount(id), done = load(id, []).length;
        return <button className="path" key={id} onClick={() => visit("learn", id)}><Board><Arabic className="big">{sample}</Arabic></Board><span><b>{name}</b><small>{about}</small><Bar label={name + " progress"} value={done} of={of} /><small>{done} of {of}</small></span></button>;
      })}
      <p className="note">IlmMaktab helps a child practise beside a teacher. It does not replace one.</p>
    </>
  );
}

function App() {
  const [[tab = "learn", first, second, third], set] = useState(read);
  const [saved, setClasses] = useSaved("classes", []);
  const [kept, setHomework] = useSaved("homework", []);
  const homework = kept.map(savedHomework).filter(Boolean);
  const classes = saved.map(cleanClass).filter(Boolean);
  const roster = useStudents(), sync = useSync(roster, saved, kept, { classes: (list) => { setClasses(list); setReminders(list.map(cleanClass).filter(Boolean), false).catch(() => {}); }, homework: setHomework });
  useEffect(() => {
    const change = () => { set(read()); document.querySelector("main").scrollTop = 0; };
    addEventListener("hashchange", change);
    clearSent();
    onReminder((id) => visit("classes", id));
    return () => removeEventListener("hashchange", change);
  }, []);
  const at = second === undefined ? null : Number(second);
  const go = (step) => (step === "home" ? visit("learn") : visit("learn", first, step));
  const tabs = [["learn", "Learn", BookOpen], ["memorise", "Memorise", Brain], ["classes", "Classes", Video], ["about", "About", Info]], here = tab === "book" ? "memorise" : tab;
  return (
    <Frame name="IlmMaktab" label="Main" home={tab === "learn" && !first} tabs={tabs} chosen={Math.max(0, tabs.findIndex(([id]) => id === here))} go={(id) => visit(id)}>
        {tab === "memorise" ? <Memorise surah={Number(first)} ayah={at || 0} go={(surah, ayah) => visit("memorise", surah, ayah)} read={(surah, ayah) => visit("book", surah, ayah)} />
          : tab === "book" ? <Book surah={Number(first)} ayah={at || 0} />
          : tab === "classes" ? <Classes classes={classes} setClasses={setClasses} homework={homework} setHomework={setHomework} roster={roster} sync={sync} open={first} id={second} answerId={third} go={(...parts) => visit("classes", ...parts)} />
          : tab === "about" ? <About sync={sync} />
          : first === "qaida" || first === "tajweed" ? <Steps key={first} kind={first} at={at} go={go} />
          : first === "arabic" ? <Course at={at} go={go} /> : <Home classes={classes} homework={homework} />}
    </Frame>
  );
}
watchTouch();
createRoot(document.getElementById("root")).render(<App />);
