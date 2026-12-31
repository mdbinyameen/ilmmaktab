// Homework travels as text and files that people send each other. There is no server, so everything that arrives is checked here.
const line = (value, length) => (typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, length) : "");
const lines = (value, length) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, length) : "");
const known = (id) => (/^[\w-]{8,40}$/.test(id) ? id : "");
const whole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;

/** Class recordings are opened only on these sites. */
export function videoLink(text) {
  let url;
  try { url = new URL(String(text).trim()); } catch { return ""; }
  const host = url.hostname.toLowerCase(), sites = ["zoom.us", "drive.google.com", "youtube.com", "youtu.be"];
  return url.protocol === "https:" && sites.some((site) => host === site || host.endsWith("." + site)) && !url.username && !url.password && !url.port ? url.href.slice(0, 600) : "";
}

/** The lesson that a homework opens in the app. */
function cleanLesson(value) {
  const course = value?.course, step = line(value?.step, 80);
  return ["qaida", "tajweed", "arabic"].includes(course) && step ? { course, step } : null;
}
/** The part of a homework that a teacher sends. Null if something needed is missing. */
export function cleanHomework(value) {
  if (!value || typeof value !== "object") return null;
  const { ayahs } = value;
  const result = {
    id: known(value.id), classId: known(value.classId), className: line(value.className, 60), teacher: line(value.teacher, 60),
    title: line(value.title, 80), task: lines(value.task, 1000), copy: line(value.copy, 120),
    ayahs: ayahs && whole(ayahs.surah, 1, 114) && whole(ayahs.from, 1, 286) && whole(ayahs.to, ayahs.from, 286) ? { surah: ayahs.surah, from: ayahs.from, to: ayahs.to } : null,
    lesson: cleanLesson(value.lesson), video: videoLink(value.video || ""), record: value.record === true, write: value.write === true,
    due: /^\d{4}-\d\d-\d\d$/.test(value.due) && !Number.isNaN(Date.parse(value.due)) ? value.due : "",
  };
  return result.id && result.classId && result.title && (result.record || result.write || result.video) ? result : null;
}
/** A homework as this phone keeps it: `own` when it was set here, and what the student has done. */
export function savedHomework(value) {
  const homework = cleanHomework(value);
  return homework && { ...homework, own: value.own === true, answerId: known(value.answerId) || crypto.randomUUID(), sent: whole(value.sent, 0, 1e14) ? value.sent : 0, reply: cleanReply(value.reply) };
}
export const results = { good: "Well done", again: "Practise again" };
export function cleanReply(value) {
  if (!value || typeof value !== "object" || !known(value.id) || !Object.hasOwn(results, value.result)) return null;
  return { id: value.id, result: value.result, words: lines(value.words, 600) };
}

const pack = (value) => btoa(Array.from(new TextEncoder().encode(JSON.stringify(value)), (byte) => String.fromCharCode(byte)).join(""));
function unpack(text, mark) {
  const code = String(text).match(new RegExp(mark + ":([A-Za-z0-9+/=]{20,12000})"))?.[1];
  if (!code) return null;
  try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code), (char) => char.charCodeAt(0)))); } catch { return null; }
}
const dayName = (due) => new Date(due + "T12:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
/** The message for the class chat. Its first lines can be read without the app. */
export const homeworkText = (homework) => [`${homework.record || homework.write ? "Homework" : "From class"}: ${homework.title}`, homework.task, homework.video && "Class recording: " + homework.video, homework.due && `For ${dayName(homework.due)}`, 'Open IlmMaktab, choose Classes, then "Paste from teacher", and paste this whole message.', "ILMWORK1:" + pack(cleanHomework(homework))].filter(Boolean).join("\n\n");
export const readHomework = (text) => cleanHomework(unpack(text, "ILMWORK1"));
export const replyText = (homework, reply) => [`${homework.title}: ${results[reply.result]}`, reply.words, 'Open IlmMaktab, choose Classes, then "Paste from teacher", and paste this whole message.', "ILMREPLY1:" + pack(cleanReply(reply))].filter(Boolean).join("\n\n");
export const readReply = (text) => cleanReply(unpack(text, "ILMREPLY1"));

export const mostPages = 5, largestFile = 30e6;
const sound = /^data:audio\/(webm|mp4|ogg|aac|mpeg)(;codecs=[\w."-]{1,40})?;base64,[A-Za-z0-9+/]+=*$/, picture = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/;
/** A student's work: `sound` and `pages` are data addresses. Null if it is not complete. */
export function cleanAnswer(value) {
  if (!value || typeof value !== "object") return null;
  const homework = cleanHomework(value.homework), id = known(value.id), student = line(value.student, 60);
  const result = {
    id, homework, student, words: lines(value.words, 3000), sent: whole(value.sent, 0, 1e14) ? value.sent : 0,
    sound: typeof value.sound === "string" && sound.test(value.sound) ? value.sound : "",
    pages: Array.isArray(value.pages) ? value.pages.slice(0, mostPages).filter((page) => typeof page === "string" && picture.test(page)) : [],
  };
  return homework && id && student && (result.sound || result.words || result.pages.length) ? result : null;
}
export const answerFile = (answer) => JSON.stringify({ kind: "IlmMaktab homework", version: 1, ...cleanAnswer(answer) });
export function readAnswer(text) {
  try { const value = JSON.parse(text); return value.kind === "IlmMaktab homework" && value.version === 1 ? cleanAnswer(value) : null; } catch { return null; }
}

/** A teacher's reading of one step or surah. */
export function cleanVoice(value) {
  if (!value || typeof value !== "object") return null;
  const result = { course: ["qaida", "tajweed", "surah"].includes(value.course) ? value.course : "", step: line(value.step, 80), teacher: line(value.teacher, 60), sound: typeof value.sound === "string" && sound.test(value.sound) ? value.sound : "" };
  return Object.values(result).every(Boolean) ? result : null;
}
// Kept under the name of the step, so a recording never moves to another step when the lessons change.
export const voiceKey = ({ course, step }) => `voice/${course}/${step}`;
export const voiceFile = (voice) => JSON.stringify({ kind: "IlmMaktab voice", version: 1, ...cleanVoice(voice) });
export function readVoice(text) {
  try { const value = JSON.parse(text); return value.kind === "IlmMaktab voice" && value.version === 1 ? cleanVoice(value) : null; } catch { return null; }
}

export const toAddress = (blob) => new Promise((done, fail) => { const reader = new FileReader(); reader.onload = () => done(reader.result); reader.onerror = () => fail(reader.error); reader.readAsDataURL(blob); });
export function toBlob(address) {
  const [head, data] = address.split(";base64,");
  return new Blob([Uint8Array.from(atob(data), (char) => char.charCodeAt(0))], { type: head.slice(5) });
}

/** Unfinished work and opened answers hold recordings, too large for the settings store. */
let base;
const open = () => (base ??= new Promise((done, fail) => {
  const asked = indexedDB.open("maktab", 1);
  asked.onupgradeneeded = () => asked.result.createObjectStore("work");
  asked.onsuccess = () => done(asked.result);
  asked.onerror = () => { base = undefined; fail(asked.error); };
}));
async function run(mode, action) {
  const deal = (await open()).transaction("work", mode), asked = action(deal.objectStore("work"));
  return new Promise((done, fail) => { deal.oncomplete = () => done(asked.result); deal.onerror = deal.onabort = () => fail(deal.error); });
}
export const work = {
  get: (key) => run("readonly", (store) => store.get(key)),
  put: (key, value) => run("readwrite", (store) => store.put(value, key)),
  /** Saves all of them or none. */
  putAll: (list) => run("readwrite", (store) => { for (const [key, value] of list) store.put(value, key); return {}; }),
  /** Every student and deletion time, in one step. */
  replaceStudents: (list, gone) => run("readwrite", (store) => { store.delete(IDBKeyRange.bound("student/", "student/\uffff")); for (const one of list) store.put(one, "student/" + one.id); return store.put(gone, "gone-students"); }),
  students: () => run("readonly", (store) => store.getAll(IDBKeyRange.bound("student/", "student/\uffff"))),
  remove: (key) => run("readwrite", (store) => store.delete(key)),
  /** Every answer to one homework, newest first. */
  answers: async (id) => (await run("readonly", (store) => store.getAll(IDBKeyRange.bound(`answer/${id}/`, `answer/${id}/\uffff`)))).sort((a, b) => b.sent - a.sent),
  removeAnswers: (id) => run("readwrite", (store) => store.delete(IDBKeyRange.bound(`answer/${id}/`, `answer/${id}/\uffff`))),
};
