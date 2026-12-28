// The letter-by-letter check. It must pass before any release.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { letters, qaida } from "../src/lessons/qaida.js";
import { afterMim, afterNun, alphabet, questions, taught, tajweed } from "../src/lessons/tajweed.js";
import { lessons } from "../src/lessons/course.js";
import { lessonUrdu } from "../src/lessons/urdu.js";
import { joined, openings, phrase, sounds, stopped, units } from "../tools/sounds.mjs";
import { quranMarks } from "../src/quran-marks.js";

const { surahs, course } = JSON.parse(readFileSync(new URL("../src/data/quran.json", import.meta.url)));
const examples = taught.flatMap((part) => part.examples.map((example) => ({ ...example, where: `${part.title} ${example.surah}:${example.ayah}` })));

test("the 28 letters are the Arabic alphabet, in order, under their own names", () => {
  // The names Unicode gives to these characters, spelled as the lesson spells them.
  const unicode = "ALEF BEH TEH THEH JEEM HAH KHAH DAL THAL REH ZAIN SEEN SHEEN SAD DAD TAH ZAH AIN GHAIN FEH QAF KAF LAM MEEM NOON HEH WAW YEH".split(" ");
  const ours = "Alif Ba Ta Tha Jim Ḥa Kha Dal Dhal Ra Zay Sin Shin Ṣad Ḍad Ṭa Ẓa ʿAyn Ghayn Fa Qaf Kaf Lam Mim Nun Ha Waw Ya".split(" ");
  const codes = [0x627, 0x628, 0x62a, 0x62b, 0x62c, 0x62d, 0x62e, 0x62f, 0x630, 0x631, 0x632, 0x633, 0x634, 0x635, 0x636, 0x637, 0x638, 0x639, 0x63a, 0x641, 0x642, 0x643, 0x644, 0x645, 0x646, 0x647, 0x648, 0x64a];
  assert.equal(unicode.length, 28);
  assert.deepEqual(letters.map(({ ar, say }) => [ar, say]), codes.map((code, i) => [String.fromCodePoint(code), ours[i]]));
});

test("every joined example names exactly the letters it shows", () => {
  const name = Object.fromEntries(letters.map(({ ar, say }) => [ar, say.toLowerCase()]));
  for (const group of qaida[2].groups.slice(1)) for (const { ar, say } of group.cells) assert.equal([...ar].map((letter) => name[letter]).join(", "), say, ar);
});

test("every drill box is read as its letters and marks say", () => {
  let count = 0;
  for (const { title, groups = [] } of qaida.slice(4)) for (const { cells } of groups) for (const { ar, say } of cells) {
    if (!say || !/[\u064b-\u0652\u06e1\u0670]/.test(ar)) continue;
    const heard = ar.split(/\s+/).map(sounds).join(", "), printed = say.split(", ").map(joined).join(", ");
    assert.equal(heard, printed, title + " " + ar);
    count++;
  }
  assert.ok(count > 250, String(count));
});

test("every Qaida word is read, letter by letter, as it is printed", () => {
  let count = 0;
  for (const { title, words = [], more } of qaida) for (const { ar, say, note } of [...words, ...(more || [])]) {
    count++;
    if (!say) { assert.ok(note, ar); continue; }
    const heard = title === "Opening letters" ? [openings(ar)] : title === "Longer stretches" ? [sounds(ar), stopped(ar)] : [sounds(ar)];
    assert.ok(heard.includes(title === "Opening letters" ? say : joined(say)), `${title}: ${ar} is printed ${say}, but its letters read ${heard.join(" or ")}`);
  }
  assert.ok(count >= 560, String(count));
});

test("every Tajweed example is read as its letters and the rule say", () => {
  const bare = (text) => text.replace(/[-ʾ ]/g, "");
  for (const { ar, say, where } of examples) {
    // These four are read by a rule of their own, or show only the first part. A person checks them.
    if (!say || ["2:1", "2:245", "7:69"].some((ref) => where.endsWith(" " + ref)) || say === "al-") continue;
    const text = ar.replace(/[[\]]/g, ""), first = text.split(" ")[0];
    const heard = [phrase(text), phrase(text, true), phrase(first)].map(bare);
    // On a stop, "an" becomes a long "ā".
    if (/[\u064b\u0657\u06e2]ا$/.test(text)) heard.push(bare(phrase(text)).replace(/an$/, "ā"));
    assert.ok(heard.includes(bare(say)), `${where}: ${ar} is printed ${say}, but its letters read ${heard.join(" or ")}`);
  }
});

test("every ayah keeps the same letters in its three forms", () => {
  assert.deepEqual(surahs.map(({ number }) => number), [1, ...Array.from({ length: 37 }, (_, i) => 114 - i)]);
  for (const { number, ayahs } of surahs) ayahs.forEach(({ text, pieces, words }, i) => {
    const where = `${number}:${i + 1}`, letter = (part) => part.replace(/\s/g, "");
    assert.equal(letter(pieces.map(([, part]) => part).join("")), letter(text), where + " Tajweed");
    assert.equal(letter(words.map(([word]) => word).join("")), letter(text), where + " words");
    assert.ok(words.every(([, meaning]) => meaning), where + " meaning");
  });
});

test("examples from surahs in this app are spelled as in its Quran", () => {
  const plain = (text) => quranMarks(text).replace(/[\u06d6-\u06dc\u06de\u06e9]/g, "");
  for (const { ar, surah, ayah, where } of examples) {
    const text = surahs.find(({ number }) => number === surah)?.ayahs[ayah - 1].text;
    if (text) assert.ok((" " + plain(text)).includes(" " + plain(ar.replace(/[[\]]/g, ""))), where + " " + ar);
  }
});

test("the finder gives each letter its rule", () => {
  const count = (rule, after) => alphabet.filter((letter) => after(letter)[0] === rule).length;
  assert.deepEqual(["Izhar", "Idgham with ghunnah", "Idgham without ghunnah", "Iqlab", "Ikhfa"].map((rule) => count(rule, afterNun)), [6, 4, 2, 1, 15]);
  assert.deepEqual(["Idgham shafawi", "Ikhfa shafawi", "Izhar shafawi"].map((rule) => count(rule, afterMim)), [1, 1, 26]);
});

test("every lesson sentence has Urdu", () => {
  const used = new Set(questions.map(({ answer }) => answer)), add = (text) => text && used.add(text);
  for (const { title, goal, counts, name, notes, groups = [], words, examples: list, parts = [] } of [...tajweed, ...qaida]) {
    [title, goal, counts, name, ...notes].forEach(add);
    for (const group of groups) { add(group.title); group.cells.forEach(({ note, more }) => { add(note); add(more); }); }
    for (const part of parts) { add(part.title); add(part.name); }
    for (const { note } of [...(words || []), ...(list || []), ...parts.flatMap((part) => part.examples)]) add(note);
  }
  assert.deepEqual([...used].filter((text) => !lessonUrdu[text]), []);
});

test("the Arabic course has one right answer per question, and its verses show the point", () => {
  assert.equal(lessons.length, 24);
  for (const { title, rule, questions: list, verses } of lessons) {
    for (const question of list) assert.equal(new Set(question.slice(1)).size, 3, question[0]);
    for (const [ref] of verses) assert.ok(course[rule + " " + ref].marked.length, title + " " + ref);
  }
});

test("the letter reader finds a wrong vowel, a missing letter and a wrong dot", () => {
  assert.equal(sounds("كَتَبَ"), "kataba");
  assert.notEqual(sounds("كَتِبَ"), "kataba");
  assert.notEqual(sounds("كَبَ"), "kataba");
  assert.notEqual(sounds("كَثَبَ"), "kataba");
  assert.equal(units("بَّ").length, 1);
});
