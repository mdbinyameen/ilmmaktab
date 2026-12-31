import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronRight, Download, FileUp, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import Wheel from "./shelf/Wheel.jsx";
import { nextLessons } from "./classes.js";
import { largestFile, results, work } from "./homework.js";
import { shareFile } from "./phone.js";
import { attended, cleanStudent, copyFile, currencies, dayOf, markLesson, money, monthOf, owed, progress, readCopy, readings, readMoney, timetable, toMark, totals, withDues } from "./roster.js";
import { changed, drop, mergeStudent, stamp } from "./merge.js";
import { SyncChoice } from "./Sync.jsx";
import { UsageChoice } from "./usage.jsx";
import { Board, Choice, GrownUp } from "./ui.jsx";

const when = (at) => new Date(at).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const time = (at) => new Date(at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
const date = (day) => new Date(day + "T12:00").toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
const monthName = (month) => new Date(month + "-15T12:00").toLocaleDateString(undefined, { month: "long", year: "numeric" });
const balance = (student) => { const due = owed(student); return due > 0 ? money(due, student.currency) + " to pay" : due < 0 ? money(-due, student.currency) + " paid ahead" : ""; };
const Row = ({ title, about, mark, onClick }) => <li><button onClick={onClick}><span className={"number" + (mark === true ? " done" : "")}>{mark === true ? <Check size={18} /> : mark || <UserRound size={18} />}</span><span><b dir="auto">{title}</b><small>{about}</small></span><ChevronRight size={18} /></button></li>;

const sorted = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name));
/** Every student on this phone. Null until they are read, and `failed` if they cannot be. `keep` saves some of them, and answers false if the phone could not. */
export function useStudents() {
  const [students, show] = useState(null), [failed, fail] = useState(false), latest = useRef(null), gone = useRef({});
  // Several files or another phone can change the list before the page is drawn again, so each change starts from the newest one.
  const set = (list) => { latest.current = sorted(list); show(latest.current); };
  useEffect(() => {
    let active = true;
    Promise.all([work.students(), work.get("gone-students")]).then(([found, deleted]) => { if (active) { gone.current = deleted || {}; set(found.map(cleanStudent).filter(Boolean).map((student) => withDues(student))); } }).catch(() => active && fail(true));
    return () => { active = false; };
  }, []);
  async function keep(...changes) {
    const now = Date.now(), ready = changes.map((change) => {
      const next = stamp(withDues(cleanStudent(change), now), now, gone.current[change.id]), had = latest.current.find(({ id }) => id === change.id);
      return had ? mergeStudent(had, next) : next;
    });
    try { await work.putAll(ready.map((student) => ["student/" + student.id, student])); } catch { return false; }
    // Google may have brought something in the meantime.
    set([...latest.current.filter(({ id }) => !ready.some((one) => one.id === id)), ...ready.map((one) => { const had = latest.current.find(({ id }) => id === one.id); return had ? mergeStudent(had, one) : one; })]);
    return true;
  }
  async function remove(id) {
    const next = { ...gone.current, [id]: Math.max(Date.now(), changed(latest.current.find((one) => one.id === id))) }, list = latest.current.filter((one) => one.id !== id);
    await work.replaceStudents(list, next);
    gone.current = next; set(list);
  }
  async function replace(list, deleted) {
    const ready = list.map((student) => withDues(student));
    if (JSON.stringify(sorted(ready)) !== JSON.stringify(latest.current)) set(ready);
    gone.current = deleted;
    try { await work.replaceStudents(ready, deleted); return true; } catch { return false; }
  }
  return { students, failed, keep, remove, replace, ready: () => latest.current !== null, now: () => latest.current || [], gone: () => gone.current };
}

export const StudentList = ({ students, go }) => <ul className="list">{students.map((student) => {
  const { percent } = progress(student);
  return <Row key={student.id} title={student.name} about={[percent === null ? "No lessons marked" : percent + "% attendance", balance(student)].filter(Boolean).join(", ")} onClick={() => go("students", student.id)} />;
})}</ul>;
export const MarkList = ({ item, students, go }) => {
  const waiting = toMark(item, students).slice(0, 4);
  return !!waiting.length && <ul className="list">{waiting.map((at) => <Row key={at} mark="?" title={when(at)} about="Mark this lesson" onClick={() => go("lesson", item.id, at)} />)}</ul>;
};

/** Marks one lesson for everyone in the class. */
export function Lesson({ item, at, students, keep, onClose }) {
  const [start, setStart] = useState(at || Date.now()), extra = !at;
  const list = students.filter((student) => student.classId === item.id || student.lessons.some((one) => one.at === at && one.classId === item.id));
  const [marks, set] = useState(() => Object.fromEntries(list.map((student) => {
    const had = student.lessons.find((one) => one.at === at);
    return [student.id, had ? { ...had, charge: had.fee > 0 } : { status: "here", rating: 0, note: "", charge: student.per === "lesson" }];
  })));
  const change = (id, part) => set({ ...marks, [id]: { ...marks[id], ...part } });
  async function save(event) {
    event.preventDefault();
    let place = start;
    // An extra lesson never takes the place of another one at the same moment.
    while (extra && list.some(({ lessons }) => lessons.some((one) => one.at === place))) place += 1000;
    const done = await keep(...list.map((student) => {
      const { status, rating, note, charge } = marks[student.id], had = student.lessons.find((one) => one.at === place);
      const came = status === "here" || status === "late";
      return markLesson(student, { at: place, classId: item.id, status, rating: came ? rating : 0, note, fee: charge ? had?.fee || (student.per === "lesson" ? student.fee : 0) : 0 });
    }));
    if (done) onClose();
  }
  return (
    <form className="form" onSubmit={save}>
      <button type="button" className="back" onClick={onClose}><ArrowLeft size={18} /> Cancel</button>
      <h1>{extra ? "Extra lesson" : when(at)}</h1>
      {extra ? <label>Day<input type="date" required max={dayOf(Date.now())} value={dayOf(start)} onChange={({ target }) => { const day = Date.parse(target.value + "T12:00"); if (day) setStart(Math.min(day, Date.now())); }} /></label> : <p>{item.name}</p>}
      {list.map((student) => {
        const mark = marks[student.id], came = mark.status === "here" || mark.status === "late";
        return (
          <fieldset key={student.id}><legend dir="auto">{student.name}</legend>
            <Choice label={"Attendance of " + student.name} options={Object.entries(attended)} value={mark.status} onChange={(status) => change(student.id, { status, charge: student.per === "lesson" && ["here", "late"].includes(status) })} />
            {came && <label>Reading today<Wheel aria-label={"Reading of " + student.name} value={mark.rating} onChange={({ target }) => change(student.id, { rating: Number(target.value) })}>{readings.map((name, i) => <option key={i} value={i}>{name || "Not marked"}</option>)}</Wheel></label>}
            <label>Note (optional)<input maxLength="300" dir="auto" placeholder="What was read, and what is next" value={mark.note} onChange={({ target }) => change(student.id, { note: target.value })} /></label>
            {(student.per === "lesson" || mark.fee > 0) && <label className="switch">Charge {money(mark.fee || student.fee, student.currency)}<input type="checkbox" checked={mark.charge} onChange={({ target }) => change(student.id, { charge: target.checked })} /></label>}
          </fieldset>
        );
      })}
      <button className="main">Save lesson</button>
    </form>
  );
}

function Edit({ student, classes, onSave, onClose }) {
  const [form, set] = useState({ ...student, fee: student.fee ? String(student.fee / 100) : "", from: student.from || monthOf(Date.now()) }), [error, setError] = useState("");
  const field = (key) => ({ value: form[key], onChange: ({ target }) => set({ ...form, [key]: target.value }) });
  // Amounts in two currencies cannot be added up.
  const fixed = student.dues.length + student.payments.length + student.lessons.filter(({ fee }) => fee).length > 0;
  function submit(event) {
    event.preventDefault();
    const fee = readMoney(form.fee);
    if (!form.name.trim()) return setError("Write the student's name.");
    if (form.per && !fee) return setError("Write the fee as a number, such as 25 or 12.50.");
    // A monthly fee that starts again never charges for the months between.
    onSave({ ...student, ...form, t: 0, fee: form.per ? fee : 0, from: form.per !== "month" ? "" : student.per === "month" && student.from <= form.from ? student.from : form.from });
  }
  return (
    <form className="form" onSubmit={submit}>
      <button type="button" className="back" onClick={onClose}><ArrowLeft size={18} /> Cancel</button>
      <h1>{student.name ? "Change student" : "New student"}</h1>
      <label>Name<input maxLength="60" autoComplete="off" dir="auto" {...field("name")} /></label>
      <p className="found">A first name or nickname is enough. If students type the same name in their homework, their work comes here by itself.</p>
      <label>Class<Wheel {...field("classId")}><option value="">None</option>{classes.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</Wheel></label>
      <Choice label="Fee" options={[["", "No fee"], ["month", "Monthly"], ["lesson", "Per lesson"]]} value={form.per} onChange={(per) => set({ ...form, per })} />
      {form.per && <>
        <label>{form.per === "month" ? "Fee for a month" : "Fee for a lesson"}<input inputMode="decimal" autoComplete="off" {...field("fee")} /></label>
        {fixed ? <p className="found">Amounts are in {student.currency}. This cannot change after the first charge or payment.</p> : <label>Currency<Wheel {...field("currency")}>{currencies.map((code) => <option key={code}>{code}</option>)}</Wheel></label>}
        {form.per === "month" && !(student.per === "month" && student.from) && <label>First month to charge<input type="month" required {...field("from")} /></label>}
        {student.per && <p className="found">A new fee counts from the next charge. Earlier charges stay as they are.</p>}
      </>}
      {error && <p role="alert">{error}</p>}
      <button className="main">Save student</button>
    </form>
  );
}

function Payments({ student, keep }) {
  const blank = () => ({ amount: "", date: dayOf(Date.now()), note: "" }), [form, set] = useState(null), [error, setError] = useState(""), [asked, ask] = useState(null);
  const field = (key) => ({ value: form[key], onChange: ({ target }) => set({ ...form, [key]: target.value }) }), show = (amount) => money(amount, student.currency), due = owed(student);
  const rows = [
    ...student.dues.map(({ month, amount }) => ({ key: month, day: month + "-01", title: monthName(month), text: amount ? show(amount) : "Not charged", stop: amount && { why: `This removes the charge for ${monthName(month)}.`, next: () => ({ ...student, dues: student.dues.map((one) => (one.month === month ? { month, amount: 0 } : one)) }) } })),
    ...student.lessons.filter(({ fee }) => fee).map(({ at, fee }) => ({ key: at, day: dayOf(at), title: "Lesson, " + date(dayOf(at)), text: show(fee) })),
    ...student.payments.map(({ id, date: day, amount, note }) => ({ key: id, day, paid: true, title: "Paid, " + date(day), text: show(amount) + (note && ", " + note), stop: { why: `This deletes the payment of ${show(amount)}. It cannot be undone.`, next: () => drop(student, "payments", id) } })),
  ].sort((a, b) => b.day.localeCompare(a.day));
  async function save(event) {
    event.preventDefault();
    const amount = readMoney(form.amount);
    if (!amount) return setError("Write the amount as a number, such as 25 or 12.50.");
    if (await keep({ ...student, payments: [...student.payments, { id: crypto.randomUUID(), date: form.date, amount, note: form.note }] })) { set(null); setError(""); }
  }
  return (
    <>
      <Board className={due > 0 ? "" : "soon"}><b>{balance(student) || "Nothing to pay"}</b></Board>
      {form ? <form className="form" onSubmit={save}>
        <div className="row"><label>Amount, {student.currency}<input inputMode="decimal" autoComplete="off" {...field("amount")} /></label><label>Paid on<input type="date" required max={dayOf(Date.now())} {...field("date")} /></label></div>
        <label>Note (optional)<input maxLength="80" placeholder="Bank transfer" {...field("note")} /></label>
        {error && <p role="alert">{error}</p>}
        <button className="main">Save payment</button><button type="button" className="second" onClick={() => { set(null); setError(""); }}>Cancel</button>
      </form> : <button className="main" onClick={() => set({ ...blank(), amount: due > 0 ? (due / 100).toFixed(2) : "" })}><Plus size={19} /> Record a payment</button>}
      <ul className="ledger">{rows.map(({ key, title, text, paid, stop }) => <li key={key} className={paid ? "paid" : ""}><span><b>{title}</b><small>{text}</small></span>{stop && <button aria-label={(paid ? "Delete: " : "Do not charge: ") + title} onClick={() => ask(stop)}><Trash2 size={18} /></button>}</li>)}</ul>
      <p className="note">This is only your own record. IlmMaktab does not take or send money, and nobody else sees these amounts.</p>
      {asked && <GrownUp why={asked.why} onClose={() => ask(null)} onPass={() => { ask(null); keep(asked.next()); }} />}
    </>
  );
}

function Student({ student, item, homework, keep, remove, go, notify }) {
  const [tab, show] = useState("lessons"), [asked, ask] = useState(false), { percent, came, held, reading, marks, good, given } = progress(student), next = item && nextLessons(item)[0];
  const waiting = homework.filter((one) => one.classId === student.classId && (one.record || one.write) && !student.work.some(({ homework: id }) => id === one.id));
  return (
    <>
      <button className="back" onClick={() => go("students")}><ArrowLeft size={18} /> My students</button>
      <h1 dir="auto">{student.name}</h1>
      <p>{item ? <>{item.name}. {next ? "Next: " + when(next) : "No more lessons."}</> : "Not in a class."}</p>
      <dl className="facts">
        <div><dt>{percent === null ? "None yet" : percent + "%"}</dt><dd>Attendance{!!held && `, ${came} of ${held}`}</dd></div>
        <div><dt>{reading || "None yet"}</dt><dd>Reading, recent average</dd></div>
        <div><dt>{good} of {given}</dt><dd>Homework well done</dd></div>
        <div><dt>{owed(student) ? money(Math.abs(owed(student)), student.currency) : "None"}</dt><dd>{owed(student) < 0 ? "Paid ahead" : "To pay"}</dd></div>
      </dl>
      {marks.length > 1 && <div className="marks" role="img" aria-label={"Reading marks, oldest first: " + marks.map((mark) => readings[mark]).join(", ")}>{marks.map((mark, i) => <i key={i} style={{ height: mark * 25 + "%" }} />)}</div>}
      <Choice label="Student" options={[["lessons", "Lessons"], ["homework", "Homework"], ["payments", "Payments"]]} value={tab} onChange={show} />
      {tab === "lessons" && <>
        {item && <MarkList item={item} students={[student]} go={go} />}
        {student.lessons.length ? <ul className="list">{student.lessons.map((one) => <Row key={one.at} mark={one.status === "here" || one.status === "late" ? true : "–"} title={when(one.at)} about={[attended[one.status], readings[one.rating], one.note].filter(Boolean).join(". ")} onClick={() => go("lesson", one.classId, one.at)} />)}</ul> : <p>No lesson is marked yet.</p>}
        {item && <button className="second" onClick={() => go("lesson", item.id, "extra")}><Plus size={19} /> Extra lesson</button>}
      </>}
      {tab === "homework" && (waiting.length + student.work.length ? <ul className="list">
        {waiting.map((one) => <Row key={one.id} mark="–" title={one.title} about="Nothing received" onClick={() => go("work", one.id)} />)}
        {student.work.map((one) => { const here = homework.some(({ id }) => id === one.homework), about = one.result ? results[one.result] : "Waiting for your feedback"; return here ? <Row key={one.homework} mark={one.result === "good" ? true : "✎"} title={one.title} about={about} onClick={() => go("work", one.homework, one.answer)} /> : <li key={one.homework} className="old"><b dir="auto">{one.title}</b><small>{about}</small></li>; })}
      </ul> : <p>No homework is set for this student yet.</p>)}
      {tab === "payments" && <Payments student={student} keep={keep} />}
      <div className="stack">
        <button onClick={() => go("students", student.id, "edit")}><Pencil size={19} /> Change name, class or fee</button>
        <button onClick={() => ask(true)}><Trash2 size={19} /> Delete student</button>
      </div>
      {asked && <GrownUp why={`This deletes ${student.name} with every lesson, result and payment from this phone. It cannot be undone.`} onClose={() => ask(false)} onPass={() => remove(student.id).then(() => go("students"), () => notify("That did not work. Try again."))} />}
    </>
  );
}

/** Everything about a teacher's students: the week, the list, one student, and a copy for a new phone. */
export default function Students({ classes, students, keep, remove, homework, id, part, go, notify, onClasses, sync }) {
  const [asked, ask] = useState(null), input = useRef(null), student = students.find((one) => one.id === id);
  if (id === "new" || (student && part === "edit")) {
    const start = student || { id: crypto.randomUUID(), classId: classes.some((one) => one.id === part) ? part : classes[0]?.id || "", name: "", since: Date.now(), per: "", fee: 0, currency: students[0]?.currency || "GBP", from: "", lessons: [], work: [], dues: [], payments: [] };
    return <Edit student={start} classes={classes} onClose={() => history.back()} onSave={async (saved) => { if (await keep(saved)) history.back(); }} />;
  }
  if (student) return <Student key={student.id} {...{ student, homework, keep, remove, go, notify }} item={classes.find((one) => one.id === student.classId)} />;
  const week = timetable(classes, students), days = [...new Set(week.map(({ at }) => dayOf(at)))], sums = totals(students);
  async function open(event) {
    const [file] = event.target.files;
    const copy = file && file.size <= largestFile ? readCopy(await file.text().catch(() => "")) : null;
    event.target.value = "";
    if (!copy?.students.length) { notify("This is not a copy of students from IlmMaktab."); return; }
    ask({ why: `This brings back ${copy.students.length === 1 ? "1 student" : copy.students.length + " students"} and their classes. For a student who is on this phone too, the newest of both stays.`, done: async () => { if (await keep(...copy.students.map((one) => (students.some(({ id }) => id === one.id) ? one : { ...one, t: 0 })))) { onClasses(copy.classes); notify("The copy is back on this phone."); } } });
  }
  return (
    <>
      <button className="back" onClick={() => go(null)}><ArrowLeft size={18} /> Classes</button>
      <h1>My students</h1>
      {sums.map(([currency, { received, due }]) => <dl className="facts" key={currency}><div><dt>{money(received, currency)}</dt><dd>Received this month</dd></div><div><dt>{money(due, currency)}</dt><dd>To pay</dd></div></dl>)}
      {!!students.length && <StudentList students={students} go={go} />}
      {!students.length && <p>Add each student once. Then you can mark their lessons, see their homework and keep track of payments. For one-to-one lessons, make one class for each student.</p>}
      <button className="main" onClick={() => go("students", "new")}><Plus size={19} /> Add a student</button>
      <h2>Next seven days</h2>
      {days.length ? days.map((day) => <section key={day}><h3>{new Date(day + "T12:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</h3><ul className="list week">{week.filter(({ at }) => dayOf(at) === day).map(({ at, item, students: names }) => <li key={item.id + at}><button onClick={() => go(item.id)}><b>{time(at)}</b><span><b>{item.name}</b><small dir="auto">{names.map(({ name }) => name).join(", ") || "No students added"}</small></span><ChevronRight size={18} /></button></li>)}</ul></section>) : <p>No lessons in the next seven days.</p>}
      <div className="stack">
        {!!students.length && <button onClick={() => ask({ why: "The copy holds your students' names, notes and payments, and the class passcodes. Keep it somewhere only you can open.", done: () => shareFile(`IlmMaktab students ${dayOf(Date.now())}.ilmmaktab`, copyFile(students, classes), "IlmMaktab students").catch((problem) => { if (!/cancel|abort/i.test(problem?.message + problem?.name)) notify("That did not work. Try again."); }) })}><Download size={19} /> Save a copy</button>}
        <button onClick={() => input.current.click()}><FileUp size={19} /> Bring back a copy</button>
      </div>
      <input ref={input} type="file" hidden aria-label="Copy of students" onChange={open} />
      <SyncChoice sync={sync} />
      <UsageChoice />
      {!sync.state && <p className="note">Students stay on this phone only. If the phone is lost, they are lost too, so sign in with Google or save a copy now and then.</p>}
      {asked && <GrownUp why={asked.why} onClose={() => ask(null)} onPass={() => { ask(null); asked.done(); }} />}
    </>
  );
}
