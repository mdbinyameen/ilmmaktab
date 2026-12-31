import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Check, ChevronRight, FileUp, Plus, RotateCcw, Send, Trash2, Video } from "lucide-react";
import Wheel from "./shelf/Wheel.jsx";
import data from "./data/quran.json";
import { answerFile, homeworkText, largestFile, mostPages, readAnswer, readVoice, replyText, results, toAddress, toBlob, videoLink, voiceKey, work } from "./homework.js";
import { ownerOf } from "./roster.js";
import { lessonPlace } from "./plans.js";
import { openMeeting, shareFile, shareWords } from "./phone.js";
import { load, save } from "./store.js";
import { Arabic, Board, GrownUp, Recorder } from "./ui.jsx";
import WritingPad, { Paper } from "./WritingPad.jsx";

const day = (due) => new Date(due + "T12:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
const surahOf = (number) => data.surahs.find((surah) => surah.number === number);
export const statusOf = ({ own, reply, sent, due, record, write }) => (!record && !write ? "Class recording" : own ? (due ? "For " + day(due) : "Set by you") : reply ? results[reply.result] : sent ? "Sent to your teacher" : due ? "For " + day(due) : "To do");
const failed = (problem, notify) => { if (!/cancel|abort/i.test(problem?.message + problem?.name)) notify("That did not work. Try again."); };

export const WorkList = ({ list, go }) => <ul className="list">{list.map((one) => <li key={one.id}><button onClick={() => go("work", one.id)}><span className={"number" + (one.reply?.result === "good" ? " done" : "")}>{one.reply?.result === "good" ? <Check size={18} /> : <PenMark />}</span><span><b dir="auto">{one.title}</b><small>{one.className ? one.className + ", " : ""}{statusOf(one)}</small></span><ChevronRight size={18} /></button></li>)}</ul>;
const PenMark = () => <span aria-hidden="true" className="nib">✎</span>;

/** A teacher writes the homework once and sends it to the class chat. */
export function SetWork({ item, start, onSave, onClose }) {
  const [form, set] = useState({ title: "", task: "", copy: "", due: "", video: "", surah: "", from: 1, to: 1, record: true, write: false, ...start }), [error, setError] = useState("");
  const field = (key) => ({ value: form[key], onChange: (event) => set({ ...form, [key]: event.target.value }) });
  const surah = surahOf(Number(form.surah)), count = surah?.ayahs.length || 1;
  function submit(event) {
    event.preventDefault();
    if (!form.title.trim()) return setError("Give the homework a title.");
    if (form.video.trim() && !videoLink(form.video)) return setError("Use a Zoom, Google Drive or YouTube link.");
    if (!form.record && !form.write && !form.video.trim()) return setError("Choose recording, writing or both, or add a class recording.");
    const from = Number(form.from), to = Number(form.to);
    if (surah && !(from >= 1 && from <= to && to <= count)) return setError(`${surah.name} has ${count} ayahs. Check the numbers.`);
    onSave({ id: crypto.randomUUID(), classId: item.id, className: item.name, teacher: item.teacher, title: form.title, task: form.task, copy: form.write ? form.copy : "", due: form.due, video: form.video, ayahs: surah ? { surah: surah.number, from, to } : null, record: form.record, write: form.write, lesson: start?.lesson, own: true });
  }
  return (
    <form className="form" onSubmit={submit}>
      <button type="button" className="back" onClick={onClose}><ArrowLeft size={18} /> Cancel</button>
      <h1>Homework or class recording</h1>
      <label>Title<input {...field("title")} maxLength="80" placeholder="Read Al-Ikhlas aloud" /></label>
      <label>What to do<textarea rows="4" maxLength="1000" dir="auto" {...field("task")} /></label>
      <label>Ayahs to read (optional)<Wheel {...field("surah")} onChange={(event) => set({ ...form, surah: event.target.value, from: 1, to: surahOf(Number(event.target.value))?.ayahs.length || 1 })}><option value="">None</option>{data.surahs.map(({ number, name }) => <option key={number} value={number}>{number}. {name}</option>)}</Wheel></label>
      {surah && <div className="row"><label>From ayah<input type="number" min="1" max={count} {...field("from")} /></label><label>To ayah<input type="number" min="1" max={count} {...field("to")} /></label></div>}
      <fieldset><legend>Students answer by</legend>
        <label className="switch">Recording their voice<input type="checkbox" checked={form.record} onChange={(event) => set({ ...form, record: event.target.checked })} /></label>
        <label className="switch">Writing on the screen<input type="checkbox" checked={form.write} onChange={(event) => set({ ...form, write: event.target.checked })} /></label>
      </fieldset>
      {form.write && <label>Words to trace and copy (optional)<input {...field("copy")} maxLength="120" dir="auto" /></label>}
      <label>Link to a class recording (optional)<input inputMode="url" autoCapitalize="none" autoComplete="off" {...field("video")} placeholder="Zoom, Google Drive or YouTube" /></label>
      {form.video && <p className="found">Share a recording that shows or names children only if every parent has agreed.</p>}
      <label>For (optional)<input type="date" {...field("due")} /></label>
      {error && <p role="alert">{error}</p>}
      <button className="main">Save homework</button>
    </form>
  );
}

function Task({ homework }) {
  const { ayahs, task, due, teacher, lesson } = homework, place = lesson && lessonPlace(lesson), surah = ayahs && surahOf(ayahs.surah), list = surah?.ayahs.slice(ayahs.from - 1, ayahs.to) || [];
  return (
    <>
      <h1 dir="auto">{homework.title}</h1>
      <p><small>{[homework.className, teacher && "with " + teacher, due && "for " + day(due)].filter(Boolean).join(", ")}</small></p>
      {task && <p className="task" dir="auto">{task}</p>}
      {place && <button className="second" onClick={() => { location.hash = place; }}><BookOpen size={19} /> Open the lesson</button>}
      {homework.video && <button className="second" onClick={() => openMeeting(homework.video)}><Video size={19} /> Watch the class again</button>}
      {!!list.length && <Board><small>{surah.name} {ayahs.from}{ayahs.to > ayahs.from ? " to " + ayahs.to : ""}</small>{list.map(({ text }, i) => <Arabic as="p" className="ayah" key={i}>{text}</Arabic>)}</Board>}
      {ayahs && !list.length && <p>Surah {ayahs.surah}, ayah {ayahs.from} to {ayahs.to}. Read it from your Quran.</p>}
    </>
  );
}

/** The student's side. Work is saved on the phone after every change, so nothing is lost before it is sent. */
function Do({ homework, update, notify }) {
  const [draft, set] = useState(null), [student, name] = useState(() => load("student", "")), [asking, ask] = useState(false), [error, setError] = useState("");
  const key = "draft/" + homework.id, saving = useRef(Promise.resolve());
  useEffect(() => { let active = true; work.get(key).then((found) => active && set(found || {}), () => active && set({})); return () => { active = false; }; }, [key]);
  if (!draft) return <p role="status">Opening your work…</p>;
  const pages = draft.pages?.length ? draft.pages : [{ id: 1, picture: "" }];
  const change = (part) => {
    set((old) => {
      const next = { ...old, ...part };
      saving.current = saving.current.then(() => work.put(key, next)).catch(() => notify("The phone has no room to save this work."));
      return next;
    });
  };
  const write = (id, picture) => set((old) => {
    const next = { ...old, pages: (old.pages?.length ? old.pages : pages).map((page) => (page.id === id ? { id, picture } : page)) };
    saving.current = saving.current.then(() => work.put(key, next)).catch(() => notify("The phone has no room to save this work."));
    return next;
  });
  const written = pages.map(({ picture }) => picture).filter(Boolean), words = (draft.words || "").trim();
  function check() {
    setError(!student.trim() ? "Write your name, so your teacher knows whose work this is." : !draft.sound && !written.length && !words ? "Record or write something first." : "");
    if (student.trim() && (draft.sound || written.length || words)) ask(true);
  }
  async function send() {
    ask(false);
    const now = Date.now();
    try {
      const file = answerFile({ id: homework.answerId, homework, student, words, sent: now, sound: draft.sound ? (await toAddress(draft.sound)).replace(/;\s+/g, ";") : "", pages: written });
      await shareFile(`${student.trim()} ${homework.title}.ilmmaktab`.replace(/[^\p{L}\p{N}\p{M} .-]/gu, ""), file, homework.title);
      update({ ...homework, sent: now });
    } catch (problem) { failed(problem, notify); }
  }
  return (
    <>
      {homework.reply && <Board className={homework.reply.result === "good" ? "soon" : ""}><b>{results[homework.reply.result]}</b>{homework.reply.words && <p className="task" dir="auto">{homework.reply.words}</p>}<small>From your teacher</small></Board>}
      {homework.record && <section><h2>Record</h2><Recorder keep={draft.sound || null} onKeep={(sound) => change({ sound })} minutes={10} /></section>}
      {homework.write && <section><h2>Write</h2>
        {pages.map(({ id, picture }, i) => <WritingPad key={id} copy={homework.copy} page={picture} label={"Writing page " + (i + 1)} onChange={(next) => write(id, next)} />)}
        {pages.length < mostPages && <button className="second" onClick={() => change({ pages: [...pages, { id: Math.max(...pages.map((page) => page.id)) + 1, picture: "" }] })}><Plus size={18} /> Add a page</button>}
        <label className="typed">Or type your answer<textarea rows="3" dir="auto" maxLength="3000" value={draft.words || ""} onChange={(event) => change({ words: event.target.value })} /></label>
      </section>}
      <label className="typed">Your name<input maxLength="60" autoComplete="off" value={student} onChange={(event) => { name(event.target.value); save("student", event.target.value); }} /></label>
      {error && <p role="alert">{error}</p>}
      <button className="main" onClick={check}><Send size={19} /> {homework.sent ? "Send again" : "Send to teacher"}</button>
      <p className="note">{homework.sent ? "You sent this on " + new Date(homework.sent).toLocaleDateString(undefined, { day: "numeric", month: "long" }) + ". " : ""}Your work stays on this phone until you send it or delete the homework.</p>
      {asking && <GrownUp why="This opens the phone's share menu, so the work can go to the teacher. The file holds the child's name, voice and writing." onPass={send} onClose={() => ask(false)} />}
    </>
  );
}

const Listen = ({ address, label }) => {
  const [url, set] = useState("");
  useEffect(() => { const made = URL.createObjectURL(toBlob(address)); set(made); return () => URL.revokeObjectURL(made); }, [address]);
  return url && <audio controls src={url} aria-label={label} />;
};
/** One student's work, with the teacher's words back to them. */
function Answer({ answer, homework, students, noted, onMark, onDelete, onClose, notify }) {
  const [words, set] = useState(answer.reply?.words || ""), [result, choose] = useState(answer.reply?.result || "");
  async function reply() {
    const made = { id: answer.id, result, words };
    try { const marked = { ...answer, reply: made }; await onMark(marked); await noted(marked); await shareWords(homework.title, replyText(homework, made)); } catch (problem) { failed(problem, notify); }
  }
  return (
    <>
      <button className="back" onClick={onClose}><ArrowLeft size={18} /> {homework.title}</button>
      <h1>{answer.student}</h1>
      <p><small>Sent {new Date(answer.sent).toLocaleString(undefined, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</small></p>
      {!!students.length && <label>Student<Wheel aria-label="Whose work this is" value={ownerOf(students, answer)?.id || ""} onChange={({ target }) => noted(answer, students.find(({ id }) => id === target.value) || null)}><option value="">Not in my list</option>{students.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</Wheel></label>}
      {answer.sound && <Listen address={answer.sound} label={answer.student + "'s recording"} />}
      {answer.pages.map((page, i) => <Paper key={i} copy={homework.copy}><img src={page} alt={"Writing page " + (i + 1)} /></Paper>)}
      {answer.words && <p className="task card" dir="auto">{answer.words}</p>}
      <h2>Your feedback</h2>
      <div className="row">{[["good", Check], ["again", RotateCcw]].map(([id, Icon]) => <button key={id} aria-pressed={result === id} onClick={() => choose(id)}><Icon size={18} /> {results[id]}</button>)}</div>
      <label className="typed">Words for the student (optional)<textarea rows="4" dir="auto" maxLength="600" value={words} onChange={(event) => set(event.target.value)} /></label>
      <button className="main" disabled={!result} onClick={reply}><Send size={19} /> Send feedback</button>
      <button className="second" onClick={onDelete}><Trash2 size={18} /> Delete this work</button>
    </>
  );
}

/** Opens files from students and teachers. Work finds its own homework, and a reading its own step. */
export function OpenWork({ onDone, onAnswer, notify }) {
  const [asking, ask] = useState(false), input = useRef(null);
  async function take(event) {
    const files = [...event.target.files];
    event.target.value = "";
    let last = null, bad = 0, voices = 0;
    for (const file of files) {
      const text = file.size <= largestFile ? await file.text().catch(() => "") : "", answer = readAnswer(text), voice = readVoice(text);
      if (voice) { try { await work.put(voiceKey(voice), voice); voices++; continue; } catch { notify("The phone has no room to save this recording."); return; } }
      if (!answer) { bad++; continue; }
      const key = `answer/${answer.homework.id}/${answer.id}`;
      try { await work.put(key, answer); await onAnswer(answer); last = answer; } catch { notify("The phone has no room to save this work."); return; }
    }
    if (bad) notify(bad === 1 ? "One file is not from IlmMaktab, or it is damaged." : `${bad} files are not from IlmMaktab, or they are damaged.`);
    else if (voices) notify(voices === 1 ? "Saved. Hear your teacher on that lesson's page." : `Saved ${voices} recordings. Hear them on their lesson pages.`);
    if (last) onDone(last);
  }
  return (
    <>
      <button className="second" onClick={() => ask(true)}><FileUp size={19} /> Open a file you were sent</button>
      <input ref={input} type="file" multiple hidden aria-label="IlmMaktab files" onChange={take} />
      {asking && <GrownUp why="Open only files from a teacher or a student you know." onClose={() => ask(false)} onPass={() => { ask(false); input.current.click(); }} />}
    </>
  );
}

export function Work({ homework, answerId, go, back, update, remove, onOpened, students, noted, notify }) {
  const [answers, set] = useState([]), [asked, ask] = useState(null), [seen, look] = useState(0);
  useEffect(() => { let active = true; if (homework.own) work.answers(homework.id).then((list) => active && set(list), () => notify("The students' work could not be opened.")); return () => { active = false; }; }, [homework.id, answerId, seen]);
  const answer = useMemo(() => answers.find(({ id }) => id === answerId), [answers, answerId]);
  const key = (one) => `answer/${homework.id}/${one.id}`;
  if (homework.own && answer) return <Answer key={answer.id} {...{ answer, homework, noted, notify }} students={students.filter((one) => one.classId === homework.classId || one.work.some(({ answer: id }) => id === answer.id))} onClose={() => go("work", homework.id)}
    onMark={async (marked) => { await work.put(key(marked), marked); look(seen + 1); }} onDelete={() => work.remove(key(answer)).then(() => go("work", homework.id), (problem) => failed(problem, notify))} />;
  const actions = {
    send: ["The message holds the homework and any class recording link. Send it only to this class.", () => shareWords(homework.title, homeworkText(homework)).catch((problem) => failed(problem, notify))],
    delete: [homework.own ? "This removes the homework and every student's work you opened for it from this phone. It cannot be undone." : "This removes the homework, the recording and the writing from this phone. It cannot be undone.", remove],
  };
  return (
    <>
      <button className="back" onClick={back}><ArrowLeft size={18} /> Classes</button>
      <Task homework={homework} />
      {homework.own && <button className="main" onClick={() => ask("send")}><Send size={19} /> Send to the class</button>}
      {!homework.record && !homework.write ? null : homework.own ? <>
        <h2>Students' work</h2>
        {answers.length ? <ul className="list">{answers.map((one) => <li key={one.id}><button onClick={() => go("work", homework.id, one.id)}><span className={"number" + (one.reply ? " done" : "")}>{one.reply ? <Check size={18} /> : <PenMark />}</span><span><b>{one.student}</b><small>{one.reply ? results[one.reply.result] : "Waiting for your feedback"}</small></span><ChevronRight size={18} /></button></li>)}</ul>
          : <p>Nothing opened yet. Students send you a file. Save it on this phone, then open it here.</p>}
        <OpenWork notify={notify} onAnswer={noted} onDone={(last) => { look(seen + 1); onOpened(last); }} />
      </> : <Do key={homework.id} {...{ homework, update, notify }} />}
      <button className="quiet" onClick={() => ask("delete")}><Trash2 size={18} /> Delete homework</button>
      {asked && <GrownUp why={actions[asked][0]} onClose={() => ask(null)} onPass={() => { ask(null); actions[asked][1](); }} />}
    </>
  );
}
