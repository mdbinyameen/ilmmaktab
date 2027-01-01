// Measures the listening on recordings that are not in Git: how many correct readings match, and how many wrong ones.
//   node tools/listen-try.mjs FOLDER [PART PARTS]
// FOLDER/items.json is a list of { f, text, who }. FOLDER/f.f32 is that recording: 16 kHz, one channel, 32-bit floats. `text` is a key of src/data/listen.json.
// A wrong reading is made by changing one sound in the expected script, so the recording no longer fits it.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as ort from "onnxruntime-web/wasm";
import scripts from "../src/data/listen.json" with { type: "json" };
import { level, listen } from "../src/listen-core.js";

const [folder, part = 0, parts = 1] = process.argv.slice(2), root = new URL("..", import.meta.url);
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmBinary = readFileSync(new URL("node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm", root));
const model = await ort.InferenceSession.create(new Uint8Array(readFileSync(new URL("public/listen/tajweed-v2.onnx", root))), { executionProviders: ["wasm"] });
const swap = { ح: "ه", ه: "ح", ق: "ك", ك: "ق", ص: "س", س: "ص", ط: "ت", ت: "ط", ض: "د", د: "ض", ع: "ء", ء: "ع", ذ: "ز", ز: "ذ", غ: "خ", خ: "غ", ل: "ر", ر: "ل", ن: "م", م: "ن", ب: "ف", ف: "ب", "َ": "ِ", "ِ": "ُ", "ُ": "َ" };
/** The readings with one single sound changed, the same change in every way of ending. */
const changed = (readings) => [...readings[0][0]].flatMap((sign, i, all) => (swap[sign] && sign !== all[i - 1] && sign !== all[i + 1] && !(i && swap[sign] === all[i - 1]) && swap[sign] !== all[i + 1] && readings.every(([script]) => script[i] === sign)
  ? [readings.map(([script, rules]) => [script.slice(0, i) + swap[sign] + script.slice(i + 1), rules])] : []));
const counts = {};
for (const [i, { f, text, who }] of JSON.parse(readFileSync(join(folder, "items.json"))).entries()) {
  if (i % parts !== Number(part)) continue;
  const bytes = readFileSync(join(folder, f + ".f32")), sound = level(new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))), kept = new Map();
  if (!sound) continue;
  const ask = (readings) => { let at = 0; return listen(sound, readings, async (mel, frames) => {
    if (!kept.has(at)) { const { logprobs } = await model.run({ mel: new ort.Tensor("float32", mel, [1, 80, frames]), riwaya: new ort.Tensor("int64", new BigInt64Array(1), [1]) }); kept.set(at, { logs: logprobs.data, frames: logprobs.dims[1] }); }
    return kept.get(at++);
  }); };
  const count = (counts[who] ??= { right: 0, of: 0, quick: 0, wrong: 0, ofWrong: 0 });
  count.of++; count.right += (await ask(scripts[text])).ok; count.quick += kept.size === 1;
  for (const readings of changed(scripts[text]).filter((_, n, all) => n % Math.ceil(all.length / 4) === 0)) { count.ofWrong++; count.wrong += (await ask(readings)).ok; }
}
console.log(JSON.stringify(counts));
