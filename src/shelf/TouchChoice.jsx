import React, { useState } from "react";
import TouchBlocked from "./TouchBlocked.jsx";
import { Tabs } from "./Frame.jsx";
import { canFeel, chooseFeel, feel, feels } from "./haptics.js";

export default function TouchChoice() {
  const [on, set] = useState(feels);
  if (!canFeel()) return null;
  return (
    <>
      <h3>Touch feedback</h3>
      <p>Small vibrations when you change a tab, turn a page or roll a list. Your phone’s own touch feedback setting must be on too.</p>
      <Tabs label="Touch feedback" value={on ? "on" : "off"} options={[["on", "On"], ["off", "Off"]]} onChange={(next) => { set(next === "on"); chooseFeel(next === "on"); if (next === "on") feel("done"); }} />
      {on && <TouchBlocked />}
    </>
  );
}
