// Compares a reading with the sounds that are expected. Everything runs on the phone.
// The model writes how likely each of 42 sounds is, 50 times a second. The code below asks which story fits those numbers best:
// the correct reading, or the usual mistake for the rule.

/** The sounds of the model, in its order. 0 is silence. */
const signs = ["", ..."ءبتثجحخدذرزسشصضطظعغفقكلمنهوياۦۥَُِ۪ـٲڇں۾ؙۜ"];
export const signCount = signs.length;
const signAt = Object.fromEntries(signs.map((sign, i) => [sign, i]));

// The sound as the model wants it: 80 bands of a 16 kHz recording, 100 times a second, as Whisper makes them.
const SIZE = 400, HOP = 160, BANDS = 80, BINS = SIZE / 2 + 1, LEAD = 6400;
const cos = Float32Array.from({ length: SIZE }, (_, i) => Math.cos((2 * Math.PI * i) / SIZE)), sin = Float32Array.from({ length: SIZE }, (_, i) => Math.sin((2 * Math.PI * i) / SIZE));
const hann = Float32Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * cos[i]);
/** The recording at one loudness, or null when there is hardly any sound in it. */
export function level(sound) {
  let peak = 0;
  for (const value of sound) peak = Math.max(peak, Math.abs(value));
  return peak < 0.01 || sound.length < 4800 ? null : sound.map((value) => (value * 0.5) / peak);
}
/** The strength of each frequency through the recording. */
export function spectrum(sound) {
  const padded = new Float32Array(sound.length + 2 * LEAD + SIZE);
  padded.set(sound, LEAD + SIZE / 2);
  const frames = Math.min(3000, Math.floor((sound.length + 2 * LEAD) / HOP / 2) * 2), out = new Float32Array(frames * BINS), even = new Float32Array(BINS), odd = new Float32Array(BINS);
  for (let f = 0; f < frames; f++) {
    // A real signal: adding and taking away mirrored samples halves the work.
    const at = f * HOP;
    even[0] = padded[at] * hann[0]; odd[0] = 0; even[SIZE / 2] = padded[at + SIZE / 2] * hann[SIZE / 2]; odd[SIZE / 2] = 0;
    for (let n = 1; n < SIZE / 2; n++) { const a = padded[at + n] * hann[n], b = padded[at + SIZE - n] * hann[SIZE - n]; even[n] = a + b; odd[n] = a - b; }
    for (let k = 0; k < BINS; k++) {
      let re = 0, im = 0;
      for (let n = 0, turn = 0; n < BINS; n++) { re += even[n] * cos[turn]; im += odd[n] * sin[turn]; turn += k; if (turn >= SIZE) turn -= SIZE; }
      out[f * BINS + k] = re * re + im * im;
    }
  }
  return { frames, power: out };
}
const hz = (mel) => (mel < 15 ? (mel * 200) / 3 : 1000 * Math.exp(((mel - 15) * Math.log(6.4)) / 27));
const filters = (scale) => {
  const top = 15 + (27 * Math.log(8)) / Math.log(6.4), edge = Array.from({ length: BANDS + 2 }, (_, i) => hz((top * i) / (BANDS + 1)));
  return Array.from({ length: BANDS }, (_, b) => {
    const [low, mid, high] = edge.slice(b, b + 3), list = [];
    for (let k = 0; k < BINS; k++) { const f = (k * 16000) / SIZE / scale, weight = (Math.min((f - low) / (mid - low), (high - f) / (high - mid)) * 2) / (high - low); if (weight > 0) list.push([k, weight]); }
    return list;
  });
};
/** A child's voice sits higher than the voices the model learned from. A scale above 1 reads the bands that much higher. */
export function bands({ frames, power }, scale = 1) {
  const out = new Float32Array(BANDS * frames);
  let most = -Infinity;
  filters(scale).forEach((list, b) => { for (let f = 0; f < frames; f++) {
    let sum = 0;
    for (const [k, weight] of list) sum += power[f * BINS + k] * weight;
    most = Math.max(most, (out[b * frames + f] = Math.log10(Math.max(sum, 1e-10))));
  } });
  for (let i = 0; i < out.length; i++) out[i] = (Math.max(out[i], most - 8) + 4) / 4;
  return out;
}

/** The best score for a list of [sound, least, most]: each sound follows the one before, held for that many counts. */
export function score(logs, frames, pattern) {
  const sound = [], from = [];
  let exits = [-1];
  const add = (sign, before) => { sound.push(sign); from.push(before); return sound.length - 1; };
  for (const [sign, least, most] of pattern) {
    let before = exits;
    exits = least ? [] : [...exits];
    for (let count = 1; count <= most; count++) {
      const quiet = add(0, before), here = add(sign, [quiet, ...before.filter((node) => node < 0 || sound[node] !== sign)]);
      before = [here];
      if (count >= least) exits.push(here);
    }
  }
  const last = [...exits, add(0, exits)];
  let now = new Float64Array(sound.length).fill(-Infinity), next = new Float64Array(sound.length);
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < sound.length; i++) {
      let best = now[i];
      for (const node of from[i]) { const value = node < 0 ? (f ? -Infinity : 0) : now[node]; if (value > best) best = value; }
      next[i] = best + logs[f * signCount + sound[i]];
    }
    [now, next] = [next, now];
  }
  return Math.max(...last.map((node) => (node < 0 ? -Infinity : now[node])));
}
/** The score of whatever was said, right or wrong. */
export function freest(logs, frames) {
  let sum = 0;
  for (let f = 0; f < frames; f++) { let best = -Infinity; for (let i = 0; i < signCount; i++) best = Math.max(best, logs[f * signCount + i]); sum += best; }
  return sum;
}

// For each rule: the counts that pass, then the usual mistakes, each with the advice that fits it.
const LONG = "Hold the long vowel.", longer = (what) => `Hold ${what} longer.`;
const stretch = (least, advice) => ({ pass: [least, 9], wrong: [[[0, least - 1], advice]] });
export const rules = {
  NormalMaddRule: { pass: [1, 3], wrong: [[[0, 0], LONG], [[4, 9], "Hold the long vowel for two counts only."]] },
  MottaselMaddRule: stretch(3, longer("the vowel before the hamza")), MottaselMaddPauseRule: stretch(3, longer("the vowel before the hamza")),
  MonfaselMaddRule: stretch(3, longer("the vowel before the hamza")), LazemMaddRule: stretch(4, longer("the stretched vowel")),
  AaredMaddRule: stretch(1, LONG), LeenMaddRule: stretch(1, LONG),
  ghunnah: { less: "Hum longer on the doubled letter." }, shadda: { less: "Press on the doubled letter." },
  ikhfa: { pass: [2, 5], wrong: [[[["ن", 1, 2]], "Hide the n and hum."]] },
  iqlab: { pass: [2, 5], wrong: [[[["ن", 1, 2]], "Close the lips and hum an m."], [[["م", 1, 1]], "Hum longer on the m."]] },
  idgham_ghunnah: { less: "Hum longer when the letters merge.", nun: "Merge the n into the next letter." }, idgham: { less: "Merge the n into the next letter.", nun: "Merge the n into the next letter." },
  qalqalah: { pass: [1, 1], wrong: [[[0, 0], "Let the letter with the sukun bounce lightly."], [["َ", "ُ", "ِ"], "Bounce lightly. Do not add a vowel."]] },
};

/** Every pattern that a reading allows, and the mistakes: { right: pattern, wrong: [{ rule, advice, pattern }] }. */
export function patterns([script, parts]) {
  const list = [], where = [];
  for (let i = 0; i < script.length;) {
    const part = parts.find(([start]) => start === i);
    let end = part ? part[1] : i + 1;
    if (!part) while (script[end] === script[i] && !parts.some(([start]) => start === end)) end++;
    const count = end - i, rule = part && rules[part[2]], sign = signAt[script[i]];
    if (sign === undefined || (part && !rule)) return null;
    const pass = rule ? rule.pass || [count, count + 2] : "اۦۥ".includes(script[i]) ? [1, 3] : [count, count];
    if (rule) where.push([list.length, rule, part[2], count, sign]);
    list.push([sign, ...pass]);
    i = end;
  }
  const put = (at, piece) => [...list.slice(0, at), ...piece, ...list.slice(at + 1)], wrong = [];
  for (const [at, rule, name, count, sign] of where) {
    const mistake = (piece, advice) => wrong.push({ rule: name, advice, pattern: put(at, piece) });
    for (const [what, advice] of rule.wrong || []) {
      if (typeof what[0] === "number") mistake(what[1] ? [[sign, ...what]] : [], advice);
      else if (typeof what[0] === "string") for (const vowel of what) mistake([[signAt[vowel], 1, 1]], advice);
      else mistake(what.map(([letter, ...held]) => [signAt[letter], ...held]), advice);
    }
    if (rule.less) mistake([[sign, 1, count - 1]], rule.less);
    if (rule.nun) mistake([[signAt["ن"], 1, 2], [sign, 1, count]], rule.nun);
  }
  // A short vowel at the end that is drawn out. It only explains a refusal: the model often hears a good short vowel as a little long.
  const long = { "َ": "ا", "ِ": "ۦ", "ُ": "ۥ" }[script.at(-1)];
  if (long) wrong.push({ rule: "ending", hint: true, advice: "Keep the last vowel short.", pattern: [...list, [signAt[long], 1, 9]] });
  return { right: list, wrong };
}

/** How far the best reading may be from what was heard. Set with tools/listen-try.mjs. */
export const LIMIT = 4;
/** `heard` holds the numbers of the model for each scale. The answer: { ok, advice, far }. */
export function judge(heard, readings, limit = LIMIT) {
  let best = null;
  for (const { logs, frames } of heard) {
    const free = freest(logs, frames);
    for (const reading of readings) {
      const all = patterns(reading);
      if (!all) continue;
      const right = score(logs, frames, all.right), far = free - right;
      let advice = "", worst = right, missed = false;
      for (const one of all.wrong) { const value = score(logs, frames, one.pattern); if (value > right && !one.hint) missed = true; if (value > worst) { worst = value; advice = one.advice; } }
      // A mistake that fits no better than the correct reading fits is only noise when the whole sound is far from both.
      const result = { ok: !missed && far <= limit, advice: free - worst <= limit * 2 ? advice : "", far };
      if (!best || Number(result.ok) > Number(best.ok) || (result.ok === best.ok && far < best.far)) best = result;
    }
  }
  return best || { ok: false, advice: "", far: Infinity };
}
/** Listens to a recording at one loudness, first as it is, then as a higher voice. `run(bands, frames)` asks the model and gives { logs, frames }. */
export async function listen(sound, readings, run) {
  const picture = spectrum(sound), heard = [];
  let result;
  for (const scale of [1, 1.15, 1.3]) {
    heard.push(await run(bands(picture, scale), picture.frames));
    result = judge(heard, readings);
    if (result.ok) break;
  }
  return result;
}
