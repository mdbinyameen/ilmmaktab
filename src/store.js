import { useState } from "react";
export function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem("maktab." + key)) ?? fallback; } catch { return fallback; }
}
export function save(key, value) {
  try { localStorage.setItem("maktab." + key, JSON.stringify(value)); return true; } catch { return false; }
}
/** State that stays on this phone. */
export function useSaved(key, fallback) {
  const [value, set] = useState(() => load(key, fallback));
  return [value, (next) => { set(next); return save(key, next); }];
}
