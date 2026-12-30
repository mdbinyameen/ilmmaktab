// Ready-made courses for a teacher: one homework a week, made from the app's own lessons. Written for IlmMaktab.
// No Tajweed teacher has reviewed them, and the app says so. Arabic is taken from the lessons, never typed here.
import data from "./data/quran.json" with { type: "json" };
import { lessons } from "./lessons/course.js";
import { qaida } from "./lessons/qaida.js";
import { tajweed } from "./lessons/tajweed.js";

const surahOf = (number) => data.surahs.find((surah) => surah.number === number);
const range = (surah, from = 1, to = surahOf(surah).ayahs.length) => ({ surah, from, to });
const letters = (step) => qaida[step].groups.flatMap(({ cells }) => cells.map(({ ar }) => ar));

// For each step of the Qaida: what the teacher does in class, then what the student does at home. `copy` is what they write.
const qaidaWeeks = [
  ["Say each letter and let the students repeat it. Then point at letters out of order.", "Say all the letters with the app each day. On the last day, record yourself saying them from first to last. Write the first seven.", letters(0).slice(0, 7)],
  ["Show two letters that look alike and ask what is different.", "Look at one row each day and count the dots. Record yourself naming every letter. Write the five letters in the first row.", letters(1).slice(0, 5)],
  ["Write a word and let the students find each letter in it.", "Find each letter at the start, in the middle and at the end. Record the letter names in the words of three letters. Write the first three of those words.", qaida[2].groups[2].cells.slice(0, 3).map(({ ar }) => ar)],
  ["Read the opening letters aloud. The students repeat them and hold the ones with a wave.", "Practise three each day. Record all of them in one go."],
  ["Read a row with a short “a”. Listen for anyone who holds it too long.", "Read the page each day and keep every sound short. Record the whole page."],
  ["Read a row with a short “i”, then mix it with last week's letters.", "Read the page each day. Record this page. Then practise the Fathah page once more."],
  ["Read a row with a short “u”. Then point at a letter and ask for “a”, “i” and “u”.", "Read the page each day. Record this page. Then say one letter with all three vowels."],
  ["Read each letter of a word, then the whole word. The students do the same.", "Read seven words each day: first slowly, then joined. Record ten words. Write the first three of them."],
  ["Say a letter with “a”, then with “an”. Let the students hear the n.", "Read five words each day. Record ten words with a clear n at the end. Write the first three of them."],
  ["Count two with your fingers while you hold a long vowel.", "Read seven words each day and count two for every long vowel. Record ten words. Write the first three of them."],
  ["Show the small alif, waw and ya, and read them next to the full letters.", "Read all the words each day. Record them. Write the first three of them."],
  ["Clap once where the letter has no vowel. Join it to the letter before.", "Read eight words each day. Record twelve words. Write the first three of them."],
  ["Say “aw” and “ay” softly. Then read a long vowel, so the students hear the difference.", "Read seven words each day. Record twelve words. Write the first three of them."],
  ["Split a word at the doubled letter, then join it.", "Read seven words each day, split and then joined. Record ten words. Write the first three of them."],
  ["Take one long word and build it up from the end, part by part.", "Read four long words each day, slowly. Record eight of them."],
  ["Let the students hear the echo, and stop anyone who adds a vowel.", "Read the words each day with a light echo. Record all of them."],
  ["Read the pairs, light and then heavy. The students say which one they heard.", "Read the pairs each day. Record every pair, light first and then heavy."],
  ["Read one word where the lam is heard and one where it is silent. The students say which.", "Read all the words each day. Record them. Tell your teacher which words hide the lam."],
  ["Read one word of each kind. The students repeat it, then find the next letter that decides.", "Read all the words each day. Record them slowly."],
  ["Hold a stretched vowel and count with your fingers. The students count with you.", "Read the words each day and count. Record all of them. Keep the same length every time."],
  ["Read Al-Fatihah and stop at the end of every ayah. The students read after you.", "Read Al-Fatihah each day. Record it from start to end and stop at the end of every ayah."],
];

// The surahs are chosen so that the rule is in the ayahs. A test checks that against the Tajweed marks: `rule`, or `has`, the letters to find.
const tajweedWeeks = [
  ["Say one letter from each place. The students feel where it is made.", "Read Al-Fatihah slowly each day. Record it, and take care with the letters of the throat.", range(1)],
  ["Read a heavy letter and its light neighbour. The students say which is heavy.", "Read these ayahs each day and find the heavy letters. Record them.", range(1, 5, 7), { has: "ص" }],
  ["Read a word with a heavy ra and one with a light ra. Ask what made the difference.", "Find every ر in the surah. Is it heavy or light? Record the surah.", range(113), { has: "ر" }],
  ["Read the name Allah after a dammah and after a kasrah. The students repeat both.", "Read these ayahs each day. The name Allah is heavy in one and light in the other. Record both.", range(110, 1, 2), { has: "للَّه" }],
  ["Read the last word of each ayah and let the students hear the echo.", "Read the surah each day and stop at the end of every ayah. Record it with a light echo.", range(112), { rule: "qalaqah" }],
  ["Read the last ayah and keep the n clear before خ.", "Read the surah each day. Find the n that stays clear. Record the surah.", range(106), { has: "نۡ خ" }],
  ["Read the first ayah and hold the hum while the students count two.", "Read the surah each day. Find where the n goes into the next letter with a hum. Record the surah.", range(111), { rule: "idgham_ghunnah" }],
  ["Read the first ayah twice. Nothing is heard through the nose.", "Read these ayahs each day. Find where the n disappears into the next letter. Record them.", range(104, 1, 3), { rule: "idgham_wo_ghunnah" }],
  ["Show the small م above the n. Read the word slowly together.", "Read these ayahs each day. Find the n that becomes an m. Record them.", range(104, 1, 4), { rule: "iqlab" }],
  ["Hum with the mouth ready for the next letter. Listen for a full n and correct it.", "Read the surah each day. Find the hidden n. Record the surah.", range(114), { rule: "ikhafa" }],
  ["Open the rule finder. The students name the rule before they tap.", "Use the rule finder each day. Then find every n with a sukun and every tanwin in the surah. Record the surah.", range(105)],
  ["Read the last words of ayah 4 slowly. Which rule does the m follow?", "Read the surah each day. Find an m that is hummed and one that is clear. Record the surah.", range(105), { rule: "ikhafa_shafawi" }],
  ["Hold the doubled n for two counts, every time it comes.", "Read the surah each day. Count two on every doubled n. Record it.", range(114), { rule: "ghunnah" }],
  ["Read the surah and stop at each “al”. Is the lam heard or silent?", "Read Al-Fatihah each day. Find where the lam of “al” is silent. Record it.", range(1), { rule: "laam_shamsiyah" }],
  ["Start on a word with a joining alif. Then join it to the word before it.", "Read these ayahs each day. Record them twice: stop after each ayah the first time, and join them the second time.", range(1, 5, 7), { has: "ٱ" }],
  ["Read ayah 4 and let the students hear one letter go into the next.", "Read the surah each day. In ayah 4, find the two letters that merge. Record the surah.", range(109), { has: "دتُّ" }],
  ["Count two for every long vowel. Do not let it grow.", "Read the surah each day and count two for every natural stretch. Record it.", range(107), { rule: "madda_normal" }],
  ["Choose one length for your class, four or five, and use it every time.", "Read the surah each day. Find the long vowels before a hamza and hold them the same way every time. Record it.", range(109), { rule: "madda_obligatory" }],
  ["Choose one length for stopping, and let the class use it for the whole surah.", "Read Al-Fatihah each day. Hold the vowel before every stop the same length. Record it.", range(1), { rule: "madda_permissible" }],
  ["Hold the long vowel in the last ayah for six counts while the students count.", "Read these ayahs each day. Find the six-count stretch. Record them.", range(1, 5, 7), { rule: "madda_necessary" }],
  ["Read the first four ayahs. Listen to the “his” ending each time.", "Read these ayahs each day. Find the small waw after ه. Record them.", range(104, 1, 4), { has: "هُۥ" }],
  ["Read the same word joined and then stopped. What did the ending lose?", "Read the surah each day and stop at the end of every ayah. Record it.", range(110)],
  ["Read the special words aloud. The students listen first and repeat after you.", "Read the surah each day. In ayah 4, take care with the alif of “ana”: it is not read when you go on. Record the surah.", range(109), { has: "أَنَا۠" }],
  ["Point at a word and let the students name the rule.", "Do the practice in the app each day until you get most of them right. Then record the surah as well as you can.", range(102)],
];

const hifz = [[1, 1, 4], [1, 5, 7], [114], [113], [1, 114, 113], [112], [111], [110], [109], [112, 111, 110, 109], [108], [107], [106], [105], [108, 107, 106, 105]];
const review = new Set([4, 9, 14]), nameOf = (number) => surahOf(number).name;
const joined = (list) => (list.length > 1 ? list.slice(0, -1).join(", ") + " and " + list.at(-1) : list[0]);
const surahWeek = (row, i) => {
  if (review.has(i)) return { title: `Revise ${joined(row.map(nameOf))}`, inClass: "Each student recites one surah from memory. Correct the same mistake for the whole class.", task: `Recite ${joined(row.map(nameOf))} to a grown-up each day without looking. Then record them.` };
  const ayahs = range(...row), whole = ayahs.from === 1 && ayahs.to === surahOf(row[0]).ayahs.length;
  return { title: `Memorise ${nameOf(row[0])}${whole ? "" : ` ${ayahs.from} to ${ayahs.to}`}`, ayahs, inClass: "Read each ayah three times. The students repeat it, first together and then alone.", task: "Listen to your teacher or a reciter first. Learn one or two ayahs each day, and read the earlier ones again. On the last day, recite it from memory and record it." };
};

const step = (course, list, written) => written.map((row, i) => {
  const [inClass, task, third, check] = row, ayahs = third && !Array.isArray(third) ? third : null, words = Array.isArray(third) ? third : /Write the first three of them/.test(task) ? list[i].words.slice(0, 3).map(({ ar }) => ar) : null;
  return { title: list[i].title, lesson: { course, step: list[i].title }, inClass, task, ayahs, check, copy: words ? words.join("  ") : "" };
});

/** Every week becomes one homework that the teacher can change before sending it. */
export const plans = [
  { id: "qaida", title: "Qaida", about: "From single letters to reading Al-Fatihah.", weeks: step("qaida", qaida, qaidaWeeks) },
  { id: "tajweed", title: "Tajweed", about: "One rule a week, found in Al-Fatihah or a short surah.", weeks: step("tajweed", tajweed, tajweedWeeks) },
  { id: "surahs", title: "Al-Fatihah and ten short surahs", about: "Memorise a little each week, with three weeks of revision.", weeks: hifz.map(surahWeek) },
  { id: "arabic", title: "Quranic Arabic", about: "Understand the most common words and sentences.", weeks: lessons.map(({ title, goal, words }, i) => ({
    title, lesson: { course: "arabic", step: title }, inClass: "Teach the new words first. Then read the ayahs of the lesson and let the students find the words in them.",
    task: `This week: ${goal[0].toLowerCase()}${goal.slice(1)}. Read the lesson and answer its questions. Learn two or three new words each day. Record each new word with its meaning, and write the first three.`,
    ayahs: i === lessons.length - 1 ? range(1) : null, copy: words.slice(0, 3).map(([ar]) => ar).join("  "),
  })) },
].map((plan) => ({ ...plan, weeks: plan.weeks.map((week, i) => ({ ...week, ayahs: week.ayahs || null, copy: week.copy || "", name: plan.id === "surahs" ? week.title : `${plan.title} ${i + 1}: ${week.title}` })) }));

/** Where a lesson is now. A lesson that was renamed or removed gives nothing, and its homework loses only the button. */
export function lessonPlace({ course, step: title }) {
  const at = { qaida, tajweed, arabic: lessons }[course]?.findIndex((one) => one.title === title) ?? -1;
  return at < 0 ? "" : `learn/${course}/${at}`;
}
