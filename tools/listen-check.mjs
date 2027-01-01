// Writes src/data/listen.json, keeping only the readings that agree with this app's own reading of the word.
//   node tools/listen-check.mjs < the output of build-listen.py
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { phrase } from "./sounds.mjs";

const latin = { ب: "b", ت: "t", ث: "th", ج: "j", ح: "ḥ", خ: "kh", د: "d", ذ: "dh", ر: "r", ز: "z", س: "s", ش: "sh", ص: "ṣ", ض: "ḍ", ط: "ṭ", ظ: "ẓ", ع: "ʿ", غ: "gh", ف: "f", ق: "q", ك: "k", ل: "l", م: "m", ن: "n", ه: "h", و: "w", ي: "y", ء: "", "َ": "a", "ُ": "u", "ِ": "i", ں: "n", "۾": "m", ڇ: "" };
/** The sound script in Latin letters, without the lengths. */
export const roman = (script) => script.replace(/َ(ي+|و+)(?![َُِيو])/g, (run) => run.slice(0, 2)).replace(/َا+/g, "ā").replace(/ِۦ+/g, "ī").replace(/ُۥ+/g, "ū").replace(/ں+/g, "ں").replace(/۾+/g, "۾")
  .replace(/(.)\1+/g, "$1$1").replace(/[^āīū]/g, (sign) => latin[sign] ?? "?");
const bare = (text) => text.replace(/[-ʾ ]/g, "");
/** Joined words as they are read: a long vowel is short before a joining alif, and the alif of "ana" is not read. */
const read = (ar) => ar.replace(/[\u06d6-\u06da]/g, "").replace(/(َ[اى]|ِي|ُو)(ا[\u06e1\u0652\u06df])?(?= ٱ)/g, (long) => long[0]).replace(/ا۠(?= )/g, "");
export const agrees = (ar, script) => [phrase(read(ar)), phrase(read(ar), true)].map(bare).includes(roman(script));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = Object.entries(JSON.parse(readFileSync(0, "utf8")));
  const kept = all.map(([ar, list]) => [ar, list.filter(([script]) => agrees(ar, script))]).filter(([, list]) => list.length);
  writeFileSync(new URL("../src/data/listen.json", import.meta.url), "{\n" + kept.map(([ar, list]) => JSON.stringify(ar) + ":" + JSON.stringify(list)).join(",\n") + "\n}\n");
  console.log(`${kept.length} of ${all.length} kept. Left out: ${all.filter(([ar]) => !kept.some(([one]) => one === ar)).map(([ar]) => ar).join(", ")}`);
}
