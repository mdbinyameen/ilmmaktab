// Anonymous counts of the teacher's pages, only after the teacher says yes. Children's pages are never counted.
import React, { useEffect, useState } from "react";
import { registerPlugin } from "@capacitor/core";
import { native } from "./phone.js";
import { load, save } from "./store.js";

const Native = registerPlugin("UsageCounts"), pages = ["students", "lesson", "set", "plan"];
export const countPage = (page) => { if (native && pages.includes(page) && load("usage", "") === "on") Native.count({ page }).catch(() => {}); };
export function UsageChoice() {
  const [can, set] = useState(false), [choice, setChoice] = useState(() => load("usage", ""));
  useEffect(() => { if (native) Native.state().then(({ available }) => set(available === true), () => {}); }, []);
  if (!can) return null;
  const choose = (next) => { setChoice(next); save("usage", next); if (next === "on") countPage("students"); else Native.stop().catch(() => {}); };
  return (
    <section>
      <h2 id="usage">Share anonymous usage?</h2>
      <p>If you say yes, Google Analytics counts how often teachers open the pages for students, lessons, homework and courses. Google also gets a random ID, your phone model and language, and a rough location. It never gets names, marks, payments or recordings, and children's pages are never counted.</p>
      <div className="row" role="group" aria-labelledby="usage"><button aria-pressed={choice === "on"} onClick={() => choose("on")}>Yes</button><button aria-pressed={choice === "off"} onClick={() => choose("off")}>No</button></div>
    </section>
  );
}
