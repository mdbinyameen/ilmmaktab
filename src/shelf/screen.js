import { useEffect } from "react";
import { Capacitor, SystemBars } from "@capacitor/core";

function topInset() {
  const probe = document.body.appendChild(Object.assign(document.createElement("i"), { style: "position:fixed;height:var(--top)" }));
  const { height } = probe.getBoundingClientRect();
  probe.remove();
  return height;
}
let page = false, cover = false;
const paint = () => {
  if (!Capacitor.isNativePlatform()) return;
  const style = (dark) => (dark === undefined ? "DEFAULT" : dark ? "DARK" : "LIGHT");
  // Older web views do not reach under the clock. The phone then draws a bar in the page's colour there, not the sky.
  const under = topInset() > 0;
  SystemBars.setStyle({ bar: "StatusBar", style: cover && under ? style(cover.dark) : page && under ? "DARK" : "DEFAULT" }).catch(() => {});
  SystemBars.setStyle({ bar: "NavigationBar", style: cover ? style(cover.dark) : "DEFAULT" }).catch(() => {});
};
/** White clock and battery over the sky picture, and the phone's own choice elsewhere. */
export function skyBehindBars(on) { page = on; paint(); }
/** The bars match the open book. */
export function coverSystemBars(on) { cover = on; paint(); }

/** Keeps the screen on while a book is open. */
export function useAwake(on) {
  useEffect(() => {
    if (!on) return;
    let lock, active = true;
    navigator.wakeLock?.request("screen").then((value) => { lock = value; if (!active) lock.release(); }).catch(() => {});
    return () => { active = false; lock?.release().catch(() => {}); };
  }, [on]);
}
