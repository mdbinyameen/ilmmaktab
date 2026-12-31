import React, { useEffect, useRef, useState } from "react";
import { Cloud, RefreshCw, Trash2 } from "lucide-react";
import { cleanClass } from "./classes.js";
import { savedHomework } from "./homework.js";
import { accountOf, listFiles, readFile, removeFile, signIn, writeFile } from "./drive.js";
import { cards, cleanState, mergeStates, steps, track, unpackNotes, VERSION } from "./merge.js";
import { native } from "./phone.js";
import { load, save } from "./store.js";
import { GrownUp } from "./ui.jsx";

const lists = { classes: cleanClass, homework: savedHomework }, problems = {
  offline: "No internet. It will try again by itself.", signin: "Google needs you to sign in again.", full: "Your Google storage is full. Make room, then try again.",
  update: "A newer IlmMaktab is on your other phone. Update this one to continue.", setup: "Google sign-in is not set up in this version yet.", room: "This phone has no room to save what came from Google.",
};
const note = (name) => { const notes = track(load("notes." + name, {}), load(name, []).map(lists[name]).filter(Boolean)); save("notes." + name, notes); return notes; };

/**
 * Keeps this phone and the user's Google Drive the same. Each phone writes only its own file and reads all of them,
 * so two phones that save at the same moment never overwrite each other.
 */
export function useSync(roster, classes, homework, show) {
  const [state, set] = useState(() => load("sync", null)), [status, say] = useState(""), busy = useRef(null), again = useRef(false), timer = useRef(0), now = useRef(state);
  const keep = (next) => { now.current = next; set(next); save("sync", next); };
  const here = () => ({ kind: "IlmMaktab state", version: VERSION, students: roster.now(), gone: roster.gone(), classes: note("classes"), homework: note("homework"), progress: Object.fromEntries([...steps.map((key) => [key, load(key, [])]), ...cards.map((key) => [key, load(key, {})])]) });
  const clean = () => cleanState(JSON.parse(JSON.stringify(here())));

  async function bring(all) {
    if (!(await roster.replace(all.students, all.gone))) throw new Error("room");
    for (const name of Object.keys(lists)) {
      const [list, notes] = unpackNotes(all[name], lists[name]);
      if (JSON.stringify(list) !== JSON.stringify(load(name, []))) { if (!save(name, list)) throw new Error("room"); show[name](list); }
      save("notes." + name, notes);
    }
    for (const key of [...steps, ...cards]) if (Object.keys(all.progress[key]).length) save(key, all.progress[key]);
  }
  async function once(token) {
    const { phone, sent } = now.current, mine = `phone-${phone}.json`, files = await listFiles(token), read = [];
    for (const file of files) { let value = null; try { value = JSON.parse(await readFile(token, file.id)); } catch (problem) { if (!(problem instanceof SyntaxError)) throw problem; } read.push(cleanState(value)); }
    // Nothing waits between here and the end of the merge, so a change made while Google answered is in it.
    const all = read.filter(Boolean).reduce(mergeStates, clean());
    await bring(all);
    const text = JSON.stringify(all), own = files.find(({ name }) => name === mine);
    if (!own || text !== sent) await writeFile(token, own?.id, mine, text);
    // The file of a phone that is no longer used has been merged into this one.
    for (const [i, file] of files.entries()) if (file !== own && read[i] && Date.now() - Date.parse(file.modifiedTime) > 60 * 86400000) await removeFile(token, file.id);
    return text;
  }
  async function run(ask) {
    // Before the students are read, this phone would look empty, and an empty list must never be saved over them.
    if (!native || !roster.ready() || (!now.current && !ask)) return;
    if (busy.current) { again.current = true; return; }
    busy.current = true; say("busy");
    try {
      const first = !now.current;
      let token = await signIn(ask, now.current?.account);
      let account;
      try { account = await accountOf(token); } catch (problem) { if (problem.message !== "expired") throw problem; token = await signIn(ask, now.current?.account, token); account = await accountOf(token); }
      if (first) keep({ phone: crypto.randomUUID(), account, at: 0 });
      else if (account !== now.current.account) throw new Error("signin");
      const text = await once(token);
      keep({ ...now.current, at: Date.now(), sent: text.length < 200000 ? text : "" }); say("");
    } catch (problem) { say(problem?.code || problem?.message || "failed"); } finally {
      busy.current = false;
      if (again.current) { again.current = false; soon(); }
    }
  }
  const soon = (wait = 4000) => { clearTimeout(timer.current); timer.current = setTimeout(() => run(false), wait); };
  async function stop(erase) {
    clearTimeout(timer.current);
    if (erase) {
      say("busy");
      try { const token = await signIn(true, now.current.account); if ((await accountOf(token)) !== now.current.account) throw new Error("signin"); for (const file of await listFiles(token)) await removeFile(token, file.id); } catch (problem) { say(problem?.code || problem?.message || "failed"); return; }
    }
    keep(null); say("");
  }
  // The changes are noted even while sync is off, so their times are right when it starts.
  useEffect(() => { note("classes"); note("homework"); if (now.current && roster.students) soon(); }, [classes, homework, roster.students]);
  useEffect(() => {
    const back = () => { if (!document.hidden && now.current) soon(500); };
    addEventListener("online", back); document.addEventListener("visibilitychange", back);
    return () => { clearTimeout(timer.current); removeEventListener("online", back); document.removeEventListener("visibilitychange", back); };
  }, []);
  return { can: native, state, status, start: () => run(true), stop };
}

export function SyncChoice({ sync }) {
  const [asked, ask] = useState(null);
  if (!sync.can) return null;
  const { state, status } = sync, busy = status === "busy";
  const actions = {
    start: ["IlmMaktab will keep your classes and passcodes, homework, students, payments and lesson progress in a private folder in your Google Drive. If this phone already has some, both are joined. Recordings and writing are not included.", sync.start],
    erase: ["This stops sync and deletes IlmMaktab's copy from your Google Drive. This phone keeps everything. First stop sync on your other phones, or they will save a new copy.", () => sync.stop(true)],
  };
  return (
    <section>
      <h2>Keep it safe with Google</h2>
      {!state ? <>
        <p>Sign in to have the same classes, students and progress on all your phones, and to get them back if you lose one. It is your choice, and everything works without it.</p>
        <button className="second" disabled={busy} onClick={() => ask("start")}><Cloud size={19} /> Sign in with Google</button>
      </> : <>
        <p role="status">{busy ? "Saving to Google…" : state.at ? `Saved in Google Drive on ${new Date(state.at).toLocaleString(undefined, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.` : "Not saved yet."} <bdi>{state.account}</bdi></p>
        <button className="second" disabled={busy} onClick={sync.start}><RefreshCw size={19} /> Sync now</button>
        <div className="stack"><button disabled={busy} onClick={() => sync.stop(false)}>Stop sync on this phone</button><button disabled={busy} onClick={() => ask("erase")}><Trash2 size={19} /> Delete the copy in Google Drive</button></div>
      </>}
      {status && !busy && status !== "cancelled" && <p role="alert">{(!state && status === "offline" ? "No internet. Try again when you are online." : problems[status]) || "Google could not be reached. Try again later."}</p>}
      {asked && <GrownUp why={actions[asked][0]} onClose={() => ask(null)} onPass={() => { ask(null); actions[asked][1](); }} />}
    </section>
  );
}
