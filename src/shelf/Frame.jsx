import React, { useEffect } from "react";
import GlassBar from "./GlassBar.jsx";
import { skyBehindBars } from "./screen.js";
import "./shelf.css";

/** The sky at the top of the first page, as on IlmShelf's Today. */
export function Sky({ name, greeting, title, tools, children }) {
  useEffect(() => { skyBehindBars(true); return () => skyBehindBars(false); }, []);
  return (
    <>
      <i className="skyTop" aria-hidden="true" />
      <header className="sky"><div className="skyBar"><img src="icon.svg" alt="" /><b>{name}</b>{tools}</div><p>{greeting}</p><h1>{title}</h1>{children}</header>
    </>
  );
}
/** The page under its glass top bar, with the floating glass bar below. */
export function Frame({ name, home, tools, tabs, chosen, go, label, children }) {
  return (
    <>
      {!home && <div className="topBar"><img src="icon.svg" alt="" /><b>{name}</b>{tools}</div>}
      <main className={home ? "home" : ""}>{children}</main>
      <GlassBar as="nav" aria-label={label} chosen={chosen} onSlide={(i) => go(tabs[i][0])}>
        {tabs.map(([id, text, Icon], i) => <button key={id} aria-current={i === chosen ? "page" : undefined} onClick={() => go(id)}><Icon size={22} />{text}</button>)}
      </GlassBar>
    </>
  );
}
/** One choice of a few, under a glass lens. */
export const Tabs = ({ label, options, value, onChange }) => (
  <GlassBar className="glassTabs" role="group" aria-label={label} chosen={options.findIndex(([id]) => id === value)}>
    {options.map(([id, text, lang]) => <button type="button" key={id} lang={lang} aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>)}
  </GlassBar>
);
