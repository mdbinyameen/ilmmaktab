// Brings the copies of several phones together. Every record carries `t`, the time it last changed, and the newest one wins.
// A deletion is remembered with its time, or another phone would bring the record back.
// shortcut: times come from the phones' own clocks. A phone set to a wrong day can win wrongly. A server's clock would solve that.
import { cleanStudent } from "./roster.js";

export const VERSION = 1;
const parts = { lessons: "at", work: "homework", dues: "month", payments: "id" };
const newest = (a, b) => (!a ? b : !b ? a : a.t !== b.t ? (a.t > b.t ? a : b) : JSON.stringify(a) >= JSON.stringify(b) ? a : b);
const latest = (a = {}, b = {}) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((key) => [key, Math.max(a[key] || 0, b[key] || 0)]));

export function mergeStudent(a, b) {
  const gone = latest(a.gone, b.gone), result = { ...newest(a, b), gone };
  for (const [part, key] of Object.entries(parts)) {
    const all = new Map();
    for (const one of [...a[part], ...b[part]]) all.set(one[key], newest(all.get(one[key]), one));
    result[part] = [...all.values()].filter((one) => !(gone[`${part}/${one[key]}`] >= one.t));
  }
  result.lessons.sort((x, y) => y.at - x.at);
  return result;
}
/** New and changed records have no time yet. They get one here, later than any deletion of the same record. */
export function stamp(student, now, gone = 0) {
  const result = { ...student, t: student.t || Math.max(now, gone + 1) };
  for (const [part, key] of Object.entries(parts)) result[part] = student[part].map((one) => (one.t ? one : { ...one, t: Math.max(now, (student.gone[`${part}/${one[key]}`] || 0) + 1) }));
  return result;
}
/** Takes one record out of a student for good, on every phone. */
export const drop = (student, part, id, now = Date.now()) => {
  const old = student[part].find((one) => one[parts[part]] === id);
  return { ...student, [part]: student[part].filter((one) => one !== old), gone: { ...student.gone, [`${part}/${id}`]: Math.max(now, old?.t || 0) } };
};
export const changed = (student) => Math.max(student.t, ...Object.keys(parts).flatMap((part) => student[part].map(({ t }) => t)));

/** Notes what changed in a list since the last time: `was` is the item as text. Only items that were really here can count as deleted. */
export function track(notes, list, now = Date.now()) {
  const next = { ...notes }, ids = new Set(list.map(({ id }) => id));
  for (const item of list) { const was = JSON.stringify(item); if (next[item.id]?.was !== was) next[item.id] = { t: Math.max(now, (next[item.id]?.t || 0) + 1), was, here: true }; }
  for (const [id, note] of Object.entries(next)) if (note.here && !ids.has(id)) next[id] = { t: Math.max(now, note.t + 1), gone: true };
  return next;
}
const cleanNotes = (value) => Object.fromEntries(Object.entries(value && typeof value === "object" ? value : {}).filter(([id, note]) => /^[\w-]{8,40}$/.test(id) && Number.isFinite(note?.t) && (note.gone === true || typeof note.was === "string")).map(([id, { t, was, gone }]) => [id, gone ? { t, gone: true } : { t, was }]));
const mergeNotes = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((id) => [id, newest(a[id], b[id])]));
/** The items of merged notes. What this phone cannot read stays in the notes, so it is not lost for the others. */
export function unpackNotes(notes, clean) {
  const list = [], next = {};
  for (const [id, note] of Object.entries(notes)) {
    let item = null;
    if (!note.gone) try { item = clean(JSON.parse(note.was)); } catch { /* kept, but not shown */ }
    if (item) { list.push(item); next[id] = { t: note.t, was: JSON.stringify(item), here: true }; } else next[id] = { ...note, here: undefined };
  }
  return [list, next];
}

export const steps = ["qaida", "tajweed", "arabic"], cards = ["ayahs", "words"];
const numbers = (value) => (Array.isArray(value) ? value.filter((one) => Number.isInteger(one) && one >= 0 && one < 1000) : []);
const cardsOf = (value) => Object.fromEntries(Object.entries(value && typeof value === "object" && !Array.isArray(value) ? value : {}).filter(([, card]) => Number.isFinite(card?.due)));

/** One phone's whole state, checked. Throws "update" if a newer app wrote it, and gives null if it is damaged. */
export function cleanState(value) {
  if (!value || typeof value !== "object" || value.kind !== "IlmMaktab state") return null;
  if (value.version > VERSION) throw new Error("update");
  return {
    kind: "IlmMaktab state", version: VERSION, students: (Array.isArray(value.students) ? value.students : []).map(cleanStudent).filter(Boolean),
    gone: Object.fromEntries(Object.entries(value.gone || {}).filter(([, t]) => Number.isFinite(t))), classes: cleanNotes(value.classes), homework: cleanNotes(value.homework),
    progress: Object.fromEntries([...steps.map((key) => [key, numbers(value.progress?.[key])]), ...cards.map((key) => [key, cardsOf(value.progress?.[key])])]),
  };
}
export function mergeStates(a, b) {
  const gone = latest(a.gone, b.gone), all = new Map(a.students.map((one) => [one.id, one]));
  for (const one of b.students) all.set(one.id, all.has(one.id) ? mergeStudent(all.get(one.id), one) : one);
  const progress = Object.fromEntries(steps.map((key) => [key, [...new Set([...a.progress[key], ...b.progress[key]])].sort((x, y) => x - y)]));
  // Of two cards for one word or ayah, the one learned further stays.
  for (const key of cards) { progress[key] = { ...a.progress[key] }; for (const [id, card] of Object.entries(b.progress[key])) if (!(progress[key][id]?.due >= card.due)) progress[key][id] = card; }
  return { ...a, students: [...all.values()].filter((one) => !(gone[one.id] >= changed(one))).sort((x, y) => x.id.localeCompare(y.id)), gone, classes: mergeNotes(a.classes, b.classes), homework: mergeNotes(a.homework, b.homework), progress };
}
