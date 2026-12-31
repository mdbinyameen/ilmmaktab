import React, { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, CalendarPlus, ChevronRight, Copy, Pencil, Plus, Send, Trash2, UserRound, Video } from "lucide-react";
import { calendar, cleanClass, joinLink, nextLessons, readInvite, readShared, shareText } from "./classes.js";
import { cleanReply, readHomework, readReply, savedHomework, work } from "./homework.js";
import { OpenWork, SetWork, Work, WorkList } from "./Homework.jsx";
import Plans from "./Plans.jsx";
import Students, { Lesson, MarkList, StudentList } from "./Students.jsx";
import { drop } from "./merge.js";
import { noteWork, ownerOf } from "./roster.js";
import { countPage } from "./usage.jsx";
import { allowOnTime, openMeeting, setReminders, shareFile, shareWords } from "./phone.js";
import { Board, Choice, GrownUp } from "./ui.jsx";

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], week = [1, 2, 3, 4, 5, 6, 0];
const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
const when = (at) => new Date(at).toLocaleString(undefined, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const spaced = (id) => id.replace(/^(\d{3})(\d{3,4})(\d+)$/, "$1 $2 $3");
const blank = () => ({ id: crypto.randomUUID(), name: "", teacher: "", link: "", meetingId: "", passcode: "", days: [], date: "", time: "17:00", minutes: 30, zone: here, own: true });

function Edit({ item, onSave, onClose }) {
  const [form, set] = useState(item), [invite, setInvite] = useState(""), [weekly, setWeekly] = useState(!item.date), [error, setError] = useState("");
  const field = (key) => ({ value: form[key], onChange: (event) => set({ ...form, [key]: event.target.value }) });
  function paste(text) {
    setInvite(text);
    const found = readInvite(text);
    // A new invite replaces the whole old meeting, so an old passcode is never left behind.
    if (found.link || found.meetingId) set({ ...form, ...found });
  }
  function submit(event) {
    event.preventDefault();
    const ready = cleanClass({ ...form, minutes: Number(form.minutes), meetingId: form.meetingId.replace(/\D/g, ""), days: weekly ? form.days : [], date: weekly ? "" : form.date });
    if (ready) return onSave(ready);
    setError(!form.name.trim() ? "Give the class a name." : weekly && !form.days.length ? "Choose at least one day." : !weekly && !form.date ? "Choose the date." : "Paste the Zoom or Google Meet invite, or type the meeting ID.");
  }
  return (
    <form className="form" onSubmit={submit}>
      <button type="button" className="back" onClick={onClose}><ArrowLeft size={18} /> Cancel</button>
      <h1>{item.name ? "Change class" : "New class"}</h1>
      <label>Class name<input {...field("name")} maxLength="60" placeholder="Qaida, Monday group" /></label>
      <label>Teacher (optional)<input {...field("teacher")} maxLength="60" /></label>
      <label>Paste the Zoom or Google Meet invite<textarea rows="4" value={invite} onChange={(event) => paste(event.target.value)} /></label>
      <label>Meeting ID<input inputMode="numeric" {...field("meetingId")} /></label>
      <label>Passcode<input autoComplete="off" autoCapitalize="none" {...field("passcode")} /></label>
      {form.link && <p className="found">The link opens {new URL(form.link).hostname}.</p>}
      <Choice label="How often" options={[["week", "Every week"], ["once", "One date"]]} value={weekly ? "week" : "once"} onChange={(id) => setWeekly(id === "week")} />
      {weekly ? <div className="days" role="group" aria-label="Days">{week.map((day) => <button type="button" key={day} aria-pressed={form.days.includes(day)} onClick={() => set({ ...form, days: form.days.includes(day) ? form.days.filter((x) => x !== day) : [...form.days, day] })}>{dayNames[day]}</button>)}</div>
        : <label>Date<input type="date" {...field("date")} /></label>}
      <div className="row"><label>Starts at<input type="time" {...field("time")} /></label><label>Minutes<input type="number" min="5" max="240" {...field("minutes")} /></label></div>
      {Number(form.minutes) > 40 && <p className="found">A free Zoom meeting ends after 40 minutes.</p>}
      <p className="found">Times are in {form.zone.replace(/_/g, " ")}. Students elsewhere see their own time.</p>
      {error && <p role="alert">{error}</p>}
      <button className="main">Save class</button>
    </form>
  );
}

function Paste({ onSave, onWork, onReply, homework, onClose }) {
  const [text, set] = useState(""), found = text && readShared(text), task = text && readHomework(text), reply = text && readReply(text);
  const answered = reply && homework.find(({ answerId }) => answerId === reply.id);
  return (
    <>
      <button className="back" onClick={onClose}><ArrowLeft size={18} /> Cancel</button>
      <h1>Paste from teacher</h1>
      <p>Copy the whole message your teacher sent, then paste it here. It can be a class, homework or feedback.</p>
      <label>Teacher's message<textarea rows="6" value={text} onChange={(event) => set(event.target.value)} /></label>
      {text && !found && !task && !reply && <p role="alert">This is not a complete IlmMaktab message. Copy the whole message and try again. For a plain Zoom invite, choose New class.</p>}
      {task && <Board><b dir="auto">{task.title}</b><p>From your teacher{task.className && " for " + task.className}</p><button className="main" onClick={() => onWork(task)}>Add this</button></Board>}
      {answered && <Board><b dir="auto">{answered.title}</b><p>Your teacher sent feedback.</p><button className="main" onClick={() => onReply(answered, reply)}>Read the feedback</button></Board>}
      {reply && !answered && <p role="alert">This feedback is for work that was sent from another phone.</p>}
      {found && <Board><b>{found.name}</b>{found.teacher && <p>With {found.teacher}</p>}<p>{nextLessons(found)[0] ? "Next: " + when(nextLessons(found)[0]) : "This class has already finished."}</p><p>Opens {new URL(joinLink(found)).hostname}. Add it only if you know the person who sent it.</p><button className="main" onClick={() => onSave(found)}>Add this class</button></Board>}
    </>
  );
}

function Class({ item, homework, students, go, onEdit, onDelete, onClose, notify }) {
  const [now, tick] = useState(Date.now()), [asked, ask] = useState(null);
  useEffect(() => { const timer = setInterval(() => tick(Date.now()), 15000); return () => clearInterval(timer); }, []);
  const [next] = nextLessons(item, now), soon = next && next - now < 15 * 60000;
  const copy = (text, what) => navigator.clipboard.writeText(text).then(() => notify(what + " copied."), () => notify("Could not copy. Press and hold it to copy."));
  const run = (action) => action().catch((problem) => { if (!/cancel|abort/i.test(problem?.message + problem?.name)) notify("That did not work. Try again."); });
  const actions = {
    set: ["Only the teacher sets homework.", () => go("set", item.id)],
    plan: ["Only the teacher chooses a course.", () => go("plan", item.id)],
    share: ["The message holds the meeting link and passcode. Send it only to this class.", () => run(() => shareWords(item.name, shareText(item)))],
    edit: ["Only a teacher or parent should change a class.", onEdit],
    delete: [`This removes ${item.name} and its reminders from this phone. Its students stay under My students. It cannot be undone.`, onDelete],
  };
  return (
    <>
      <button className="back" onClick={onClose}><ArrowLeft size={18} /> All classes</button>
      <h1>{item.name}</h1>
      {item.teacher && <p>With {item.teacher}</p>}
      <Board className={soon ? "soon" : ""}>
        <b>{!next ? "No more lessons" : next <= now ? "The class is on now" : soon ? `Starts in ${Math.ceil((next - now) / 60000)} min` : when(next)}</b>
        <button className="main" onClick={() => openMeeting(joinLink(item))}><Video size={20} /> Join class</button>
        {item.meetingId && <p className="code"><span>Meeting ID<b>{spaced(item.meetingId)}</b></span><button aria-label="Copy meeting ID" onClick={() => copy(item.meetingId, "Meeting ID")}><Copy size={18} /></button></p>}
        {item.passcode && <p className="code"><span>Passcode<b>{item.passcode}</b></span><button aria-label="Copy passcode" onClick={() => copy(item.passcode, "Passcode")}><Copy size={18} /></button></p>}
      </Board>
      {item.own && students && <>
        <h2>Students</h2>
        <MarkList item={item} students={students} go={go} />
        <StudentList students={students} go={go} />
        <button className="second" onClick={() => go("students", "new", item.id)}><Plus size={19} /> Add a student</button>
      </>}
      {(item.own || !!homework.length) && <h2>Homework</h2>}
      {!!homework.length && <WorkList list={homework} go={go} />}
      {item.own && <button className="second" onClick={() => ask("plan")}><BookOpen size={19} /> Ready-made courses</button>}
      {item.own && <button className="second" onClick={() => ask("set")}><Plus size={19} /> Homework or class recording</button>}
      <div className="stack">
        <button onClick={() => run(() => shareFile(item.name.replace(/[^\p{L}\p{N} -]/gu, "") + ".ics", calendar(item), item.name))}><CalendarPlus size={19} /> Add to calendar</button>
        <button onClick={() => ask("share")}><Send size={19} /> Invite students</button>
        <button onClick={() => ask("edit")}><Pencil size={19} /> Change class or meeting</button>
        <button onClick={() => ask("delete")}><Trash2 size={19} /> Delete class</button>
      </div>
      {asked && <GrownUp why={actions[asked][0]} onClose={() => ask(null)} onPass={() => { ask(null); actions[asked][1](); }} />}
    </>
  );
}

export default function Classes({ classes, setClasses, homework, setHomework, roster, sync, open, id, answerId, go }) {
  const [gate, ask] = useState(null), [message, notify] = useState(""), [trouble, setTrouble] = useState("");
  const item = classes.find((one) => one.id === (["set", "plan", "lesson"].includes(open) ? id : open)), task = open === "work" && homework.find((one) => one.id === id);
  const [editing, edit] = useState(false), { students, failed, remove: removeStudent, now: studentsNow } = roster;
  const keepStudents = async (...list) => (await roster.keep(...list)) || (notify("The phone has no room to save this."), false);
  useEffect(() => countPage(open), [open]);
  const mine = classes.filter(({ own }) => own);
  // An answer that arrives or gets feedback is also written down under its student.
  const noted = (answer, student = ownerOf(studentsNow(), answer)) => {
    const others = studentsNow().filter((one) => one !== student && one.work.some((each) => each.answer === answer.id)).map((one) => one.work.filter((each) => each.answer === answer.id).reduce((left, each) => drop(left, "work", each.homework), one));
    if (student || others.length) return keepStudents(...others, ...(student ? [noteWork(student, answer)] : []));
  };
  async function store(list, asking) {
    if (!setClasses(list)) { notify("The phone has no room to save this class."); return; }
    try { setTrouble(await setReminders(list, asking)); } catch { setTrouble("failed"); }
  }
  useEffect(() => { setReminders(classes, false).then(setTrouble, () => setTrouble("failed")); }, []);
  const add = (saved) => { store([...classes.filter(({ id }) => id !== saved.id), saved], true); edit(false); go(saved.id); };
  const keep = (list) => setHomework(list) || (notify("The phone has no room to save this homework."), false);
  const place = (made) => {
    const saved = savedHomework({ ...homework.find((one) => one.id === made.id), ...made });
    if (saved && keep([...homework.filter((one) => one.id !== saved.id), saved])) go("work", saved.id);
  };
  const removeWork = () => Promise.all([work.remove("draft/" + task.id), work.removeAnswers(task.id)]).then(() => { keep(homework.filter((one) => one !== task)); go(null); }, () => notify("That did not work. Try again."));
  // An answer brings its homework along, so another teacher's phone can open it too.
  const opened = ({ homework: from, id: answer }) => { if (homework.some((one) => one.id === from.id) || keep([...homework, savedHomework({ ...from, own: true })])) go("work", from.id, answer); };
  let view;
  if (task) view = <Work key={task.id} homework={task} {...{ answerId, go, notify }} back={() => go(classes.some((one) => one.id === task.classId) ? task.classId : null)} update={(next) => keep(homework.map((one) => (one.id === next.id ? next : one)))} remove={removeWork} onOpened={opened} students={students || []} noted={noted} />;
  else if (open === "set" && item) view = <SetWork item={item} onSave={place} onClose={() => go(item.id)} />;
  else if (open === "plan" && item) view = <Plans item={item} at={answerId} homework={homework.filter((one) => one.own && one.classId === item.id)} go={go} onSave={place} />;
  else if (["students", "lesson"].includes(open) && !students) view = <p role={failed ? "alert" : "status"}>{failed ? "The students could not be opened. Close IlmMaktab and open it again." : "Opening your students…"}</p>;
  else if (open === "lesson" && item && (answerId === "extra" || Number(answerId))) view = <Lesson key={id + answerId} item={item} at={Number(answerId) || 0} students={students} keep={keepStudents} onClose={() => history.back()} />;
  else if (open === "students") view = <Students classes={mine} homework={homework.filter(({ own }) => own)} {...{ students, id, go, notify }} part={answerId} sync={sync} keep={keepStudents} remove={removeStudent}
    onClasses={(list) => { const back = list.map(cleanClass).filter((one) => one && !classes.some(({ id }) => id === one.id)); if (back.length) store([...classes, ...back], true); }} />;
  else if (editing && item) view = <Edit item={item} onSave={add} onClose={() => edit(false)} />;
  else if (item) view = <Class item={item} students={students?.filter(({ classId }) => classId === item.id)} homework={homework.filter((one) => one.classId === item.id)} go={go} notify={notify} onEdit={() => edit(true)} onClose={() => go(null)} onDelete={() => { store(classes.filter(({ id }) => id !== item.id)); go(null); }} />;
  else if (open === "new") view = <Edit item={blank()} onSave={add} onClose={() => go(null)} />;
  else if (open === "paste") view = <Paste onSave={add} onWork={place} homework={homework} onReply={(one, reply) => { if (keep(homework.map((each) => (each === one ? { ...one, reply: cleanReply(reply) } : each)))) go("work", one.id); }} onClose={() => go(null)} />;
  else {
    const list = classes.map((one) => [nextLessons(one)[0], one]).sort((a, b) => (a[0] || Infinity) - (b[0] || Infinity));
    view = (
      <>
        <h1>Classes</h1>
        {!list.length && <Board><b>No classes yet</b><p>A teacher or parent adds the Zoom meeting once. The phone then reminds you, and one tap opens the class.</p></Board>}
        <ul className="list">{list.map(([next, one]) => <li key={one.id}><button onClick={() => go(one.id)}><span className="number"><Video size={18} /></span><span><b>{one.name}</b><small>{next ? when(next) : "No more lessons"}</small></span><ChevronRight size={18} /></button></li>)}</ul>
        {(!!mine.length || !!students?.length) && <button className="second" onClick={() => go("students")}><UserRound size={19} /> My students</button>}
        {!!homework.length && <><h2>Homework</h2><WorkList list={homework} go={go} /></>}
        <button className="main" onClick={() => ask("paste")}>Paste from teacher</button>
        <button className="second" onClick={() => ask("new")}>New class</button>
        <OpenWork notify={notify} onDone={opened} onAnswer={noted} />
        {!!list.length && trouble === "blocked" && <p role="alert">Reminders are off. Allow notifications for IlmMaktab in the phone's settings.</p>}
        {!!list.length && trouble === "late" && <p className="found">The phone may show reminders late. <button className="link" onClick={() => allowOnTime().then(() => store(classes))}>Allow on-time reminders</button></p>}
        {!!list.length && trouble === "failed" && <p role="alert">The reminders could not be set. Close IlmMaktab and open it again.</p>}
        <p className="note">Classes and homework stay on this phone, and travel only in the messages you send. If a teacher changes a class, they send a new invite, and pasting it replaces the old one. Open IlmMaktab at least once a week, so the next reminders are set.</p>
        {gate && <GrownUp why="Only a teacher or parent should add classes and homework." onClose={() => ask(null)} onPass={() => { ask(null); go(gate); }} />}
      </>
    );
  }
  return <>{view}{message && <p className="toast" role="status" onAnimationEnd={() => notify("")}>{message}</p>}</>;
}
