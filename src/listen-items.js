// What a child reads aloud in each lesson when the app listens: words in the Qaida, short ayahs in Tajweed.
import data from "./data/quran.json" with { type: "json" };
import { qaida } from "./lessons/qaida.js";
import { tajweed } from "./lessons/tajweed.js";

const FIRST_WORDS = 7;  // Before this step there are only letters and drills. The model was made for recitation, not for single letters.
const ayahText = ({ surah, ayah }) => data.surahs.find(({ number }) => number === surah)?.ayahs[ayah - 1]?.text;
/** Everything of a lesson that could be practised. */
export function candidates(course, at) {
  if (course === "qaida") return at < FIRST_WORDS ? [] : [...(qaida[at].words || []), ...(qaida[at].more || [])].map(({ ar }) => ({ text: ar }));
  const { examples = [], parts = [], rule } = tajweed[at], seen = new Set();
  return [...examples.map((one) => [one, rule]), ...parts.flatMap((part) => part.examples.map((one) => [one, part.rule]))].flatMap(([one, needs]) => {
    const text = ayahText(one);
    if (!text || text.split(" ").length > 8 || seen.has(text)) return [];
    seen.add(text);
    return [{ text, ref: `${one.surah}:${one.ayah}`, needs }];
  });
}

/** The lesson's rule as the listening engine names it. A rule that is missing here cannot be heard, and the screen says so. */
const heardAs = {
  qalaqah: ["qalqalah"], idgham_ghunnah: ["idgham_ghunnah"], idgham_wo_ghunnah: ["idgham"], iqlab: ["iqlab"], ikhafa: ["ikhfa"], ikhafa_shafawi: ["iqlab"], idgham_shafawi: ["ghunnah", "idgham_ghunnah"],
  ghunnah: ["ghunnah"], laam_shamsiyah: ["shadda"], madda_normal: ["NormalMaddRule"], madda_obligatory: ["MottaselMaddRule", "MottaselMaddPauseRule", "MonfaselMaddRule"], madda_necessary: ["LazemMaddRule"],
};
/** The items that have a checked sound script: { list: [{ text, ref, readings }], rule: whether the lesson's own rule is heard }. */
export function practice(course, at, scripts) {
  const list = candidates(course, at).flatMap((item) => {
    const kinds = heardAs[item.needs], readings = scripts[item.text]?.filter(([, parts]) => !kinds || parts.some(([, , name]) => kinds.includes(name)));
    return readings?.length ? [{ ...item, readings, hears: Boolean(kinds) }] : [];
  });
  return { list, rule: course === "qaida" || (list.length > 0 && list.every(({ hears }) => hears)) };
}
