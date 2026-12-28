// Reads a fully marked Arabic word letter by letter and writes how it sounds, with no list of exceptions.
// The checker compares this with the reading printed under every Qaida word.
const plain = { ب: "b", ت: "t", ث: "th", ج: "j", ح: "ḥ", خ: "kh", د: "d", ذ: "dh", ر: "r", ز: "z", س: "s", ش: "sh", ص: "ṣ", ض: "ḍ", ط: "ṭ", ظ: "ẓ", ع: "ʿ", غ: "gh", ف: "f", ق: "q", ك: "k", ل: "l", م: "m", ن: "n", ه: "h", ة: "t", و: "w", ي: "y", ى: "y" };
const short = { "\u064e": "a", "\u0650": "i", "\u064f": "u" }, long = { a: "ā", i: "ī", u: "ū" };
const tanwin = { "\u064b": "an", "\u0657": "an", "\u08f0": "an", "\u064d": "in", "\u0656": "in", "\u08f2": "in", "\u064c": "un", "\u065e": "un", "\u08f1": "un" };
const sun = "تثدذرزسشصضطظلن";

/** Splits into letters, each with the marks on it. */
export function units(word) {
  const list = [];
  for (const char of word.normalize("NFD").replace(/\u0627\u0653/g, "\u0627\u0653")) {
    if (/[\u0621-\u063a\u0641-\u064a\u0671]/.test(char)) list.push({ letter: char, marks: "" });
    else if (char === "\u0640") list.push({ letter: "", marks: "" });
    else if (list.length) list.at(-1).marks += char;
  }
  return list;
}

export function sounds(word) {
  const list = units(word);
  let out = "";
  const has = (unit, codes) => [...codes].some((code) => unit?.marks.includes(code));
  list.forEach((unit, i) => {
    const { letter, marks } = unit, next = list[i + 1];
    const hamza = letter === "ء" || has(unit, "\u0654\u0655");
    const vowel = [...marks].map((mark) => short[mark]).find(Boolean), small = has(unit, "\u06e2\u06ed"),
      // A small mim beside a vowel is a tanwin before ب. On a nun with no vowel it is the nun itself.
      nun = [...marks].map((mark) => tanwin[mark]).find(Boolean) || (small && vowel && vowel + "n");
    const dagger = has(unit, "\u0670"), smallWaw = has(unit, "\u06e5"), smallYa = has(unit, "\u06e6");
    let sound;
    if (letter === "ٱ") sound = i ? "" : list[1]?.letter === "ل" ? "a" : startsWithU(list) ? "u" : "i";
    // The lam of "al" is silent when the sun letter after it is doubled.
    else if (letter === "ل" && list[i - 1]?.letter === "ٱ" && !marks && next && sun.includes(next.letter) && has(next, "\u0651")) sound = "";
    else if (hamza) sound = has(unit, "\u06e1\u0652") ? "ʾ" : "";
    else if (letter === "ا" || letter === "") sound = "";
    else if (letter === "ن" && small && !vowel) sound = "m";
    else sound = plain[letter];
    const silent = has(unit, "\u06df") || (letter === "ا" && !hamza && !vowel && !nun);
    if (letter === "ا" && !hamza) {
      // A plain alif only makes the fathah before it long. After a tanwin, or with the silent sign, it is not read.
      if (!has(unit, "\u06df\u0652") && out.endsWith("a") && !/[\u064b\u0657\u08f0\u06e2]/.test(list[i - 1].marks)) out = out.slice(0, -1) + "ā";
      return;
    }
    if (silent) return;
    // Waw and ya with no mark of their own make the vowel before them long, or only carry it.
    if (!hamza && !vowel && !nun && !has(unit, "\u06e1\u0652\u0651")) {
      if (letter === "و" && dagger) { out = out.replace(/a$/, "ā"); return; }
      if (letter === "و" && out.endsWith("u")) { out = out.slice(0, -1) + "ū"; return; }
      if (/[يى]/.test(letter)) {
        if (dagger) { out = out.replace(/a$/, "ā"); return; }
        if (out.endsWith("i")) { out = out.slice(0, -1) + "ī"; return; }
        if (/[\u064b\u0657\u08f0]/.test(list[i - 1]?.marks)) return;
        if (out.endsWith("a")) { out = out.slice(0, -1) + "ā"; return; }
      }
      if (letter === "") { if (dagger) out = out.replace(/a$/, "ā"); return; }
    }
    if (has(unit, "\u0651")) sound += sound;
    out += sound + (nun || vowel || "");
    // The name Allah is written without its long "a".
    if (dagger || (letter === "ل" && has(unit, "\u0651") && list[i - 1]?.letter === "ل" && next?.letter === "ه")) out = out.replace(/a$/, "ā");
    if (smallWaw) out = out.replace(/u$/, "ū");
    if (smallYa) out = out.replace(/i$/, "ī");
  });
  return out;
}
/** A verb that starts with ٱ begins with "u" when its third letter has a dammah. */
const startsWithU = (list) => list[2]?.marks.includes("\u064f");
const names = { ا: "alif", ل: "lām", م: "mīm", ر: "rā", ص: "ṣād", ك: "kāf", ه: "hā", ي: "yā", ع: "ʿayn", ط: "ṭā", س: "sīn", ح: "ḥā", ق: "qāf", ن: "nūn" };
/** The separate letters that open some surahs, by name. */
export const openings = (word) => units(word).map(({ letter }) => names[letter]).join(" ");
/** How a word sounds when the reader stops on it. */
export function stopped(word) {
  const heard = sounds(word), last = units(word).at(-1).letter;
  // The small waw or ya after "his" is read only when the reader goes on.
  if (/[\u06e5\u06e6]/.test(units(word).at(-1).marks)) return heard.slice(0, -1);
  if (last === "ة") return heard.replace(/t[aiu]n?$/, "h");
  // A tanwin ends in the sound "n" without the letter nun.
  if (last !== "ن") return heard.replace(/an$/, "ā").replace(/[iu]n$/, "").replace(/(?<=[^aiu])[aiu]$/, "");
  return heard.replace(/([aiu]n|[aiu])$/, (end) => (/[\u064b-\u064d\u08f0-\u08f2]/.test(units(word).at(-1).marks) || end.length === 1 ? "" : end));
}
/** The printed reading without the breaks between syllables. */
export const joined = (say) => say.replace(/-/g, "");
/** Several words read together: a letter that merges into the next one is written as that letter. */
export function phrase(text, stop) {
  const words = text.split(" ").filter(Boolean);
  let out = words.map((word, i) => {
    const heard = (stop && i === words.length - 1 ? stopped : sounds)(word);
    if (!i || word[0] !== "ٱ") return heard;
    // After another word the joining alif is silent. A tanwin before it gets a short "i".
    return (/n$/.test(sounds(words[i - 1])) ? "i" : "") + heard.slice(1);
  }).join(" ");
  out = out.replace(/^(sh|th|dh|kh|gh|[^aiuāīū])\1/, "$1")
    .replace(/n ([yw])/g, "$1$1").replace(/n (?=(mm|nn|ll|rr))/g, "").replace(/n (?=b)/g, "m ")
    .replace(/(m|t|d|dh|b|l) (?=(mm|tt|ṭṭ|ẓẓ|rr))/g, "").replace(/dtt/g, "tt").replace(/qkk/g, "kk");
  return out.replace(/ /g, "");
}
