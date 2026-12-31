import React, { useState } from "react";
import { ArrowLeft, Check, ChevronRight } from "lucide-react";
import { feel } from "./shelf/haptics.js";
import { afterMim, afterNun, alphabet, questions, tajweed } from "./lessons/tajweed.js";
import { qaida } from "./lessons/qaida.js";
import { lessonUrdu } from "./lessons/urdu.js";
import { useSaved } from "./store.js";
import Voice from "./Voice.jsx";
import Listen from "./Listen.jsx";
import { practice } from "./listen-items.js";
import scripts from "./data/listen.json";
import { Arabic, Bar, Board, Choice, mix, Mixed, Recorder } from "./ui.jsx";
import data from "./data/quran.json";

const Language = React.createContext("en");
/** A lesson sentence in English or Urdu. %1 and %2 take the values, and { } holds Arabic inside Urdu. */
function T({ as: Tag = "span", children, values = [], ...rest }) {
  const urdu = React.useContext(Language) === "ur" && lessonUrdu[children];
  const fill = (text, of = (value) => value) => text.replace(/%(\d)/g, (_, n) => of(values[n - 1]));
  if (!urdu) return <Tag {...rest}><Mixed>{fill(children)}</Mixed></Tag>;
  return <Tag {...rest} lang="ur" dir="rtl">{fill(urdu, (value) => lessonUrdu[value] || value).split(/\{([^}]*)\}/).map((part, i) => (i % 2 ? <Arabic key={i}>{part}</Arabic> : part))}</Tag>;
}

function Cells({ cells, wide, forms, signs, sounds }) {
  const [open, reveal] = useState(null);
  return (
    <div className={"cells" + (wide ? " wide" : "") + (forms ? " forms" : "") + (signs ? " signs" : "")} dir="rtl">
      {cells.map(({ ar, say, note, more }, i) => {
        if (!say && !note) return <div key={i}><Arabic>{ar}</Arabic></div>;
        const shown = sounds || open === i;
        return (
          <button key={i} aria-expanded={shown} onClick={() => reveal(open === i ? null : i)}>
            <Arabic>{ar}</Arabic>
            <small dir="ltr">{shown ? <>{say}{note && <T as="em">{note}</T>}{more && open === i && <T as="em">{more}</T>}</> : "?"}</small>
          </button>
        );
      })}
    </div>
  );
}

const Marked = ({ text, tone }) => <span className="marked" lang="ar" dir="rtl">{text.split(/\[([^\]]*)\]/).map((part, i) => <Arabic key={i} data-tone={i % 2 ? tone || "said" : undefined}>{part}</Arabic>)}</span>;
const Examples = ({ list, tone }) => (
  <ul className="examples">{list.map(({ surah, ayah, ar, say, note }) => (
    <li key={surah + ":" + ayah + ar}><Marked text={ar} tone={tone} /><small>{say && <span>{say}</span>}{note && <T as="em">{note}</T>}<span className="ref">{surah}:{ayah}</span></small></li>
  ))}</ul>
);

function Finder() {
  const [kind, setKind] = useState("nun"), [letter, pick] = useState("ب");
  const [name, how, tone] = (kind === "mim" ? afterMim : afterNun)(letter);
  return (
    <>
      <Choice label="Letter with a sukun" value={kind} onChange={setKind} options={[["nun", <T key="n">Nun or tanwin</T>], ["mim", <T key="m">Mim</T>]]} />
      <Board aria-live="polite"><Arabic className="big">{(kind === "mim" ? "مۡ" : "نۡ") + " + " + letter}</Arabic><T as="b" data-tone={tone || "said"}>{name}</T><T as="p">{how}</T></Board>
      <T as="h3">Next letter</T>
      <div className="cells finder" dir="rtl">{alphabet.map((item) => <button key={item} aria-pressed={item === letter} onClick={() => pick(item)}><Arabic>{item}</Arabic></button>)}</div>
    </>
  );
}

const ruleNames = [...new Set(questions.map(({ answer }) => answer))];
const paper = () => mix(questions).slice(0, 10).map((question) => ({ ...question, options: mix([question.answer, ...mix(ruleNames.filter((name) => name !== question.answer)).slice(0, 3)]) }));
function RuleQuiz() {
  const [list, deal] = useState(paper), [at, setAt] = useState(0), [picked, pick] = useState(null), [right, setRight] = useState(0);
  if (at === list.length) return <Board role="status"><T as="b" values={[right, list.length]}>You named %1 of %2.</T><button onClick={() => { deal(paper()); setAt(0); setRight(0); }}><T>Practise again</T></button></Board>;
  const { ar, answer, options, surah, ayah, tone } = list[at];
  return (
    <>
      <T as="small" values={[at + 1, list.length]}>Question %1 of %2</T>
      <Board><Marked text={ar} /><small>{surah}:{ayah}</small></Board>
      <div className="answers">{options.map((option) => <button key={option} disabled={!!picked} className={!picked ? "" : option === answer ? "right" : option === picked ? "wrong" : ""} onClick={() => { feel(option === answer ? "done" : "tap"); pick(option); if (option === answer) setRight(right + 1); }}><T>{option}</T></button>)}</div>
      <div role="status">{picked && (picked === answer ? <T as="p">Correct</T> : <T as="p" values={[answer]}>This is %1.</T>)}</div>
      {picked && <button className="main" onClick={() => { setAt(at + 1); pick(null); }}><T>Next question</T></button>}
    </>
  );
}

const courses = {
  qaida: { steps: qaida, title: "Learn to read the Quran", intro: "%1 steps, from single letters to Al-Fatihah.", next: "I can read this. Next step", advice: "The letters need to be heard. Read along with a teacher or a reciter you trust, and let them correct you. No teacher has reviewed these steps yet." },
  tajweed: { steps: tajweed, title: "Learn tajweed", intro: "%1 short lessons on reading the Quran correctly, in the reading of Hafs.", next: "Next lesson", advice: "Tajweed is learned by ear. Use these lessons beside a teacher. No teacher has reviewed them yet." },
};
export const stepCount = (kind) => courses[kind].steps.length;

/** The Qaida or the Tajweed lessons, with the finished steps remembered. `path` keeps the open step in the address. */
export default function Steps({ kind, at, go }) {
  const { steps, title, intro, next, advice } = courses[kind];
  const [done, setDone] = useSaved(kind, []), [language, setLanguage] = useSaved("language", "en"), [sounds, show] = useState(true);
  const [listening, listen] = useSaved("listen", false), [teacher, setTeacher] = useSaved(kind + "Ask", []), [open, unlock] = useState(null);
  const upNext = steps.findIndex((_, i) => !done.includes(i)), step = steps[at];
  const { list, rule } = React.useMemo(() => (step ? practice(kind, at, scripts) : { list: [] }), [kind, at, step]), locked = listening && list.length > 0 && open !== at;
  const finish = () => { setDone([...new Set([...done, at])]); go(at + 1 < steps.length ? at + 1 : null); };
  return (
    <Language.Provider value={language}>
      <button className="back" onClick={() => go(step ? null : "home")}><ArrowLeft size={18} /> {step ? <T>All steps</T> : "Learn"}</button>
      <Choice label="Lesson language" value={language} onChange={setLanguage} options={[["en", "English"], ["ur", "اردو", "ur"]]} />
      {!step ? <>
        <T as="h1">{title}</T>
        <T as="p" values={[steps.length]}>{intro}</T>
        <Bar label="Progress" value={done.length} of={steps.length} />
        <button className="main" onClick={() => go(Math.max(0, upNext))}>{upNext < 0 ? <T>Read again</T> : <T values={[steps[upNext].title]}>{done.length ? "Continue: %1" : "Start: %1"}</T>}</button>
        <ol className="list">{steps.map((item, i) => <li key={item.title}><button onClick={() => go(i)}><span className={"number" + (done.includes(i) ? " done" : "")}>{done.includes(i) ? <Check size={18} aria-label="Done" /> : i + 1}</span><span><T as="b">{item.title}</T><T as="small">{item.goal}</T>{teacher.includes(i) && <small className="ask">Ask your teacher to listen</small>}</span><ChevronRight size={18} /></button></li>)}</ol>
        <T as="p" className="note">{advice}</T>
      </> : <article key={at}>
        <T as="small" values={[at + 1, steps.length]}>Step %1 of %2</T>
        <T as="h1">{step.title}</T>
        <T as="p" className="goal">{step.goal}</T>
        {step.counts && <T as="p" className="counts">{step.counts}</T>}
        {step.notes.map((note) => <T as="p" key={note}>{note}</T>)}
        {(step.words || step.groups?.some(({ cells }) => cells.some(({ say }) => say))) && <label className="switch"><T>Show how it is read</T><input type="checkbox" role="switch" checked={sounds} onChange={() => show(!sounds)} /></label>}
        {step.groups?.map((group, i) => <section key={i}>{group.title && <T as="h3">{group.title}</T>}<Cells {...group} sounds={sounds} /></section>)}
        {step.words && <><T as="h3">From the Quran</T><Cells cells={step.words} wide sounds={sounds} /></>}
        {step.more && <details><T as="summary" values={[step.more.length]}>More practice: %1 words</T><Cells cells={step.more} wide sounds={sounds} /></details>}
        {step.examples && <><T as="h3">From the Quran</T><Examples list={step.examples} tone={step.tone} /></>}
        {step.parts?.map((part) => <section key={part.title}><T as="h3">{part.title}</T><Examples list={part.examples} tone={part.tone || step.tone} /></section>)}
        {step.finder && <Finder />}
        {step.quiz && <RuleQuiz />}
        {step.fatihah && <><T as="h3">Al-Fatihah</T><Board>{data.surahs[0].ayahs.map(({ text }, i) => <Arabic as="p" className="ayah" key={i}>{`${text} ﴿${(i + 1).toLocaleString("ar-EG")}﴾`}</Arabic>)}</Board></>}
        {!step.quiz && !step.finder && <Voice course={kind} step={step.title} />}
        {!step.quiz && !step.finder && <Recorder key={at} name={`${kind === "qaida" ? "Qaida" : "Tajweed"} step ${at + 1}`} />}
        {list.length > 0 && <>
          <h3>Read aloud</h3>
          <label className="switch"><span>The app listens (trial)</span><input type="checkbox" role="switch" checked={listening} onChange={() => { listen(!listening); unlock(null); }} /></label>
          {listening && <Listen key={at} list={list} rule={rule} onFail={() => unlock(at)} onEnd={(ask) => { unlock(at); setTeacher(ask ? [...new Set([...teacher, at])] : teacher.filter((one) => one !== at)); }} />}
          {locked && <p className="note">Finish reading aloud to open the next step, or switch listening off.</p>}
        </>}
        <button className="main" disabled={locked} onClick={finish}><Check size={19} /> <T>{at + 1 < steps.length ? next : "Finish"}</T></button>
      </article>}
    </Language.Provider>
  );
}
