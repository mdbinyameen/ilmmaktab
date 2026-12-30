// What the phone does for the app: reminders, the share sheet and opening a meeting.
import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Share } from "@capacitor/share";
import { reminders } from "./classes.js";

export const native = Capacitor.isNativePlatform();

/** Replaces every waiting reminder with the next ones. Returns what still stands in the way, or "". */
export async function setReminders(classes, ask) {
  if (!native) return "web";
  let { display } = await LocalNotifications.checkPermissions();
  if (display !== "granted" && ask) ({ display } = await LocalNotifications.requestPermissions());
  if (display !== "granted") return "blocked";
  const { notifications: waiting } = await LocalNotifications.getPending();
  if (waiting.length) await LocalNotifications.cancel({ notifications: waiting.map(({ id }) => ({ id })) });
  await LocalNotifications.createChannel({ id: "classes", name: "Class reminders", importance: 4, visibility: 1 });
  const list = reminders(classes);
  if (list.length) await LocalNotifications.schedule({ notifications: list.map(({ at, title, body, classId }, i) => ({ id: i + 1, title, body, channelId: "classes", extra: { classId }, schedule: { at: new Date(at), allowWhileIdle: true } })) });
  if (Capacitor.getPlatform() !== "android") return "";
  return (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === "granted" ? "" : "late";
}
export const allowOnTime = () => LocalNotifications.changeExactNotificationSetting();
export const onReminder = (open) => { if (native) LocalNotifications.addListener("localNotificationActionPerformed", ({ notification }) => open(notification.extra?.classId)); };

const base64 = (blob) => new Promise((done, fail) => { const reader = new FileReader(); reader.onload = () => done(reader.result.split(",")[1]); reader.onerror = () => fail(reader.error); reader.readAsDataURL(blob); });
/** Copies made for the share sheet can hold a child's voice, so they go the next time the app opens. */
export const clearSent = () => { if (native) Filesystem.rmdir({ path: "send", directory: Directory.Cache, recursive: true }).catch(() => {}); };
/** Hands a file to the share sheet, or downloads it in a browser. */
export async function shareFile(name, content, title) {
  if (!native) {
    const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content]));
    Object.assign(document.createElement("a"), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return;
  }
  const text = typeof content === "string";
  const { uri } = await Filesystem.writeFile({ path: "send/" + name, directory: Directory.Cache, recursive: true, data: text ? content : await base64(content), ...(text && { encoding: Encoding.UTF8 }) });
  await Share.share({ title, files: [uri] });
}
export const shareWords = (title, text) => (native || navigator.share ? (native ? Share.share({ title, text }) : navigator.share({ title, text })) : navigator.clipboard.writeText(text));
/** Zoom or Meet opens if it is installed, and the browser opens if it is not. */
export const openMeeting = (link) => window.open(link, "_blank", "noopener");
