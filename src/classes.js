// Classes: reading a pasted meeting invite, sharing a class as text, and working out the next lesson.

/** Only Zoom and Google Meet addresses are ever opened. */
export function meetingLink(text) {
  let url;
  try { url = new URL(String(text).trim()); } catch { return ""; }
  const host = url.hostname.toLowerCase();
  const known = host === "zoom.us" || host.endsWith(".zoom.us") || host === "meet.google.com";
  return url.protocol === "https:" && known && !url.username && !url.password && !url.port ? url.href : "";
}

/** Finds the link, meeting ID and passcode in an invite copied from Zoom or Meet. */
export function readInvite(text) {
  const link = (String(text).match(/https:\/\/[^\s<>"]+/g) || []).map((part) => meetingLink(part.replace(/[).,;]+$/, ""))).find(Boolean) || "";
  const spoken = text.match(/meeting\s*id\s*:?\s*([\d][\d\s-]{7,16}\d)/i)?.[1] || "";
  const meetingId = (spoken || (link.includes("zoom.us") && link.match(/\/(?:j|w)\/(\d{9,12})/)?.[1]) || "").replace(/\D/g, "");
  const passcode = text.match(/pass\s*(?:code|word)\s*:?[ \t]*(\S+)/i)?.[1] || "";
  return { link, meetingId: /^\d{9,12}$/.test(meetingId) ? meetingId : "", passcode: passcode.slice(0, 40) };
}

/** What the Join button opens. A class with only a meeting ID still opens in Zoom. */
export const joinLink = ({ link, meetingId }) => meetingLink(link) || (/^\d{9,12}$/.test(meetingId) ? "https://zoom.us/j/" + meetingId : "");

const zones = new Set([Intl.DateTimeFormat().resolvedOptions().timeZone, "UTC", ...(Intl.supportedValuesOf?.("timeZone") || [])]);
const line = (value, length) => (typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, length) : "");
/** A class with every field checked, or null. Classes also arrive as text from other people, so nothing is taken on trust. */
export function cleanClass(value) {
  if (!value || typeof value !== "object") return null;
  const { id, days, date, time, minutes, zone } = value;
  const result = {
    id: /^[\w-]{8,40}$/.test(id) ? id : "", name: line(value.name, 60), teacher: line(value.teacher, 60),
    link: meetingLink(value.link || ""), meetingId: /^\d{9,12}$/.test(value.meetingId) ? value.meetingId : "", passcode: line(value.passcode, 40),
    days: Array.isArray(days) ? [...new Set(days)].filter((day) => Number.isInteger(day) && day >= 0 && day < 7).sort() : [],
    date: /^\d{4}-\d\d-\d\d$/.test(date) && !Number.isNaN(Date.parse(date)) ? date : "",
    time: /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : "", minutes: Number.isInteger(minutes) && minutes >= 5 && minutes <= 240 ? minutes : 30,
    zone: zones.has(zone) ? zone : "",
  };
  // Set only on the phone where the teacher made the class. An invite never carries it.
  if (value.own === true) result.own = true;
  const complete = result.id && result.name && result.time && result.zone && (result.days.length || result.date) && joinLink(result);
  return complete ? result : null;
}

const MARK = "ILMMAKTAB1:";
/** The text a teacher sends to the class. It holds the passcode, so it belongs only in the class's own chat. */
export const shareText = (item) => `${item.name}\n\nOpen IlmMaktab, choose Classes, then "Paste from teacher", and paste this whole message.\n\n${MARK}${btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ ...item, own: undefined }))))}`;
/** A class from a teacher's message, or null. */
export function readShared(text) {
  const code = String(text).match(/ILMMAKTAB1:([A-Za-z0-9+/=]{20,4000})/)?.[1];
  if (!code) return null;
  try { return cleanClass({ ...JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code), (char) => char.charCodeAt(0)))), own: false }); } catch { return null; }
}

const parts = (zone) => new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
function wall(ms, format) {
  const p = Object.fromEntries(format.formatToParts(ms).map(({ type, value }) => [type, +value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}
/** The moment a clock in `zone` shows this date and time. Correct across clock changes. */
export function moment(date, time, zone) {
  const target = Date.parse(`${date}T${time}:00Z`), format = parts(zone);
  let at = target;
  for (let i = 0; i < 3; i++) at += target - wall(at, format);
  return at;
}
/** Start times of the next lessons, in order, from one that is still running. */
export function nextLessons(item, from = Date.now(), days = 28) {
  const open = (at) => at + item.minutes * 60000 > from;
  if (item.date) return [moment(item.date, item.time, item.zone)].filter(open);
  const today = new Date(wall(from, parts(item.zone))), list = [];
  for (let i = -1; i <= days; i++) {
    const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + i));
    if (item.days.includes(day.getUTCDay())) list.push(moment(day.toISOString().slice(0, 10), item.time, item.zone));
  }
  return list.filter(open);
}

const STEPS = [[1440, "tomorrow"], [15, "in 15 minutes"], [1, "now"]];
/**
 * Reminders for the coming weeks: a day, 15 minutes and 1 minute before each lesson.
 * They never hold the passcode, because a lock screen shows them.
 * shortcut: phones allow about 64 waiting reminders, so the nearest 60 are set each time the app opens. A server could push the rest.
 */
export function reminders(classes, from = Date.now()) {
  return classes.flatMap((item) => nextLessons(item, from).flatMap((start) => STEPS.map(([before, when]) => ({
    at: start - before * 60000, classId: item.id, title: `${item.name} ${before === 1 ? "is starting" : "is " + when}`, body: before === 1440 ? "Get your Qaida or Quran ready." : "Tap to open the class and join.",
  })))).filter(({ at }) => at > from).sort((a, b) => a.at - b.at).slice(0, 60);
}

const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
const escape = (text) => text.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
/** A calendar file for the next lessons. Calendars are often shared, so it leaves the link and passcode out. */
export function calendar(item, from = Date.now()) {
  const events = nextLessons(item, from, 182).flatMap((start) => ["BEGIN:VEVENT", `UID:${item.id}-${stamp(start)}@ilmmaktab`, "DTSTAMP:" + stamp(from), "DTSTART:" + stamp(start), "DTEND:" + stamp(start + item.minutes * 60000),
    "SUMMARY:" + escape(item.name), "DESCRIPTION:" + escape((item.teacher ? "With " + item.teacher + ". " : "") + "Open IlmMaktab to join."), "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + escape(item.name), "TRIGGER:-PT15M", "END:VALARM", "END:VEVENT"]);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//IlmMaktab//Classes//EN", ...events, "END:VCALENDAR", ""].join("\r\n");
}
