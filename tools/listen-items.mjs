// Lists the words and ayahs that can be practised with listening, for tools/build-listen.py.
import { candidates } from "../src/listen-items.js";
const all = [["qaida", 21], ["tajweed", 24]].flatMap(([course, count]) => Array.from({ length: count }, (_, at) => candidates(course, at)).flat());
console.log(JSON.stringify([...new Set(all.map(({ text }) => text))]));
