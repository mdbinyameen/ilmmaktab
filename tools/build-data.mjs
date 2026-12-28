// Builds src/data/quran.json from a checkout of IlmShelf with its library: node tools/build-data.mjs ../ilmshelf
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { lessons, shows } from "../src/lessons/course.js";

const shelf = resolve(process.argv[2] || "../ilmshelf");
const { quranMarks, studyLikeVerse } = await import(pathToFileURL(shelf + "/quran-marks.js"));
const unpack = (name) => JSON.parse(gunzipSync(readFileSync(`${shelf}/public/study/${name}.bin`)));
const verses = JSON.parse(readFileSync(shelf + "/public/quran/verses.json", "utf8"));
const names = JSON.parse(readFileSync(shelf + "/tools/surah-names.json", "utf8"));
const roots = unpack("word-notes");
const study = {};
/** One ayah: its text, the text cut into Tajweed pieces, and its words with their meanings. */
function ayah(s, a) {
  const row = (study[s] ||= unpack(s))[a - 1], [pieces, words] = studyLikeVerse(row, verses[s - 1][a - 1][0]);
  const text = quranMarks(verses[s - 1][a - 1][0]);
  // The word meanings come from another edition. Where both have the same number of words, take the spelling from the ayah itself.
  const own = text.replace(/\s+(?=[\u06d6-\u06dc\u06de\u06e9](\s|$))/g, "").split(/\s+/);
  return { text, pieces, words: words.map(([ar, en], i) => [own.length === words.length ? own[i] : ar, en]), row };
}
const surahs = [1, ...Array.from({ length: 37 }, (_, i) => 114 - i)].map((number) => ({
  number, name: names[number - 1], ayahs: verses[number - 1].map((_, i) => { const { row, ...rest } = ayah(number, i + 1); return rest; }),
}));
const course = {};
for (const { verses: list, rule } of lessons) for (const [ref] of list) {
  const [s, a] = ref.split(":").map(Number), { text, words, row } = ayah(s, a);
  course[rule + " " + ref] = { name: names[s - 1], text, words, marked: row[1].flatMap((word, i) => (shows(rule, [...word, roots[s - 1]?.[a - 1]?.[i]?.[1] || ""]) ? [i] : [])) };
}
writeFileSync(new URL("../src/data/quran.json", import.meta.url), JSON.stringify({ surahs, course }));
console.log(surahs.length, "surahs,", surahs.flatMap((x) => x.ayahs).length, "ayahs,", Object.keys(course).length, "course verses");
