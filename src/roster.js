// A teacher's students: attendance, reading, homework results and payments. All of it stays on the teacher's phone.
import { nextLessons } from "./classes.js";

const line = (value, length) => (typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, length) : "");
const known = (id) => (typeof id === "string" && /^[\w-]{8,40}$/.test(id) ? id : "");
const whole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
const time = (value) => (whole(value, 0, 1e14) ? value : 0);
const isDay = (text) => /^\d{4}-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text));
const isMonth = (text) => /^\d{4}-(0[1-9]|1[0-2])$/.test(text);
const MOST = 1e9; // in hundredths
const list = (value, clean) => (Array.isArray(value) ? value.map((one) => (one && typeof one === "object" ? clean(one) : null)).filter(Boolean) : []);

export const attended = { here: "Here", late: "Late", absent: "Absent", off: "No lesson" };
export const readings = ["", "Needs help", "Getting there", "Good", "Excellent"];
export const currencies = ["GBP", "USD", "EUR", "AED", "AUD", "BDT", "CAD", "EGP", "IDR", "INR", "MAD", "MYR", "NGN", "PKR", "SAR", "TRY", "ZAR"];

/** The day and month on this phone's calendar. */
export function dayOf(ms) {
  const at = new Date(ms), two = (value) => String(value).padStart(2, "0");
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
}
export const monthOf = (ms) => dayOf(ms).slice(0, 7);

/** A student with every field checked, or null. Copies come from files, so nothing is taken on trust. */
export function cleanStudent(value) {
  if (!value || typeof value !== "object") return null;
  const student = {
    // `t` is when a record last changed, and `gone` when one was deleted. merge.js uses them.
    t: time(value.t), gone: Object.fromEntries(Object.entries(value.gone && typeof value.gone === "object" ? value.gone : {}).filter(([key, t]) => key.length < 80 && time(t))),
    id: known(value.id), classId: known(value.classId), name: line(value.name, 60), since: whole(value.since, 0, 1e14) ? value.since : 0,
    per: ["month", "lesson"].includes(value.per) ? value.per : "", fee: whole(value.fee, 0, MOST) ? value.fee : 0, currency: currencies.includes(value.currency) ? value.currency : "GBP", from: isMonth(value.from) ? value.from : "",
    lessons: list(value.lessons, ({ t, at, classId, status, rating, note, fee }) => (whole(at, 0, 1e14) && Object.hasOwn(attended, status) ? { t: time(t), at, classId: known(classId), status, rating: whole(rating, 1, 4) ? rating : 0, note: line(note, 300), fee: whole(fee, 0, MOST) ? fee : 0 } : null)),
    work: list(value.work, ({ t, homework, answer, title, sent, result }) => (known(homework) ? { t: time(t), homework, answer: known(answer), title: line(title, 80), sent: whole(sent, 0, 1e14) ? sent : 0, result: ["good", "again"].includes(result) ? result : "" } : null)),
    dues: list(value.dues, ({ t, month, amount }) => (isMonth(month) && whole(amount, 0, MOST) ? { t: time(t), month, amount } : null)),
    payments: list(value.payments, ({ t, id, date, amount, note }) => (known(id) && isDay(date) && whole(amount, 1, MOST) ? { t: time(t), id, date, amount, note: line(note, 80) } : null)),
  };
  return student.id && student.name ? student : null;
}

/** "12.50" as 1250, or 0 if it is not an amount. */
export function readMoney(text) {
  const [, main, part = ""] = String(text).trim().match(/^(\d{1,7})(?:[.,](\d{1,2}))?$/) || [];
  return main ? Number(main) * 100 + Number(part.padEnd(2, "0")) : 0;
}
export const money = (amount, currency) => new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount / 100);

/** Adds the monthly fee for each month that has begun. Each month keeps the fee of its time, so a new fee never changes the past.
 * `t` is 1, so a month the teacher changed on another phone always wins over one that was added by itself. */
export function withDues(student, now = Date.now()) {
  if (student.per !== "month" || !student.fee || !student.from) return student;
  const had = new Set(student.dues.map(({ month }) => month)), added = [], last = monthOf(now);
  let [year, month] = student.from.split("-").map(Number);
  for (let key = student.from; key <= last && added.length < 240; key = `${year}-${String(month).padStart(2, "0")}`) {
    if (!had.has(key)) added.push({ t: 1, month: key, amount: student.fee });
    if (++month > 12) { month = 1; year++; }
  }
  return added.length ? { ...student, dues: [...student.dues, ...added] } : student;
}
const sum = (values) => values.reduce((total, value) => total + value, 0);
/** What is still to pay. Below zero, the family has paid ahead. */
export const owed = ({ dues, lessons, payments }) => sum(dues.map(({ amount }) => amount)) + sum(lessons.map(({ fee }) => fee)) - sum(payments.map(({ amount }) => amount));
/** For each currency: what came in this month, and what is still to come. */
export function totals(students, now = Date.now()) {
  const month = monthOf(now), all = {};
  for (const student of students) {
    const received = sum(student.payments.filter(({ date }) => date.startsWith(month)).map(({ amount }) => amount)), due = Math.max(0, owed(student));
    if (!received && !due) continue;
    const one = (all[student.currency] ??= { received: 0, due: 0 });
    one.received += received; one.due += due;
  }
  return Object.entries(all);
}

/** Attendance leaves out lessons that did not take place. Reading is the average of the last ten marks. */
export function progress({ lessons, work }) {
  const held = lessons.filter(({ status }) => status !== "off"), came = held.filter(({ status }) => status !== "absent").length;
  const marks = lessons.filter(({ rating }) => rating).sort((a, b) => a.at - b.at).slice(-10).map(({ rating }) => rating);
  return { held: held.length, came, percent: held.length ? Math.round((100 * came) / held.length) : null, marks, reading: marks.length ? readings[Math.round(sum(marks) / marks.length)] : "", good: work.filter(({ result }) => result === "good").length, given: work.length };
}

const inClass = (students, classId) => students.filter((student) => student.classId === classId);
/** Lessons of the last two weeks, and the one that is on now, that some student has no mark for. The newest comes first. */
export function toMark(item, students, now = Date.now()) {
  const own = inClass(students, item.id);
  return nextLessons(item, now - 14 * 86400000, 14).filter((at) => at <= now && own.some(({ since, lessons }) => dayOf(at) >= dayOf(since) && !lessons.some((one) => one.at === at))).reverse();
}
/** The lessons of the next seven days, each with its class and students. */
export const timetable = (classes, students, now = Date.now()) => classes.flatMap((item) => nextLessons(item, now, 7).filter((at) => at < now + 7 * 86400000).map((at) => ({ at, item, students: inClass(students, item.id) }))).sort((a, b) => a.at - b.at);

export const markLesson = (student, mark) => ({ ...student, lessons: [...student.lessons.filter(({ at }) => at !== mark.at), mark].sort((a, b) => b.at - a.at) });
/** Keeps the result of a homework under the student, so it stays when the recording is deleted. */
export const noteWork = (student, { id, homework, sent, reply }) => ({ ...student, work: [{ homework: homework.id, answer: id, title: homework.title, sent, result: reply?.result || "" }, ...student.work.filter((one) => one.homework !== homework.id)] });
const plain = (name) => name.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
/** Whose work this is: the student it was given to before, or the only one in the class with that name. */
export function ownerOf(students, answer) {
  const given = students.find(({ work }) => work.some((one) => one.answer === answer.id));
  if (given) return given;
  const named = inClass(students, answer.homework.classId).filter(({ name }) => plain(name) === plain(answer.student));
  return named.length === 1 ? named[0] : undefined;
}

const KIND = "IlmMaktab students";
export const copyFile = (students, classes) => JSON.stringify({ kind: KIND, version: 1, students, classes });
export function readCopy(text) {
  try {
    const value = JSON.parse(text);
    return value.kind === KIND && value.version === 1 && Array.isArray(value.students) ? { students: value.students.map(cleanStudent).filter(Boolean), classes: Array.isArray(value.classes) ? value.classes : [] } : null;
  } catch { return null; }
}
