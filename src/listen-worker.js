// Runs the model away from the page, so the screen does not freeze. Nothing is sent anywhere.
import * as ort from "onnxruntime-web/wasm";
import wasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { bands, judge, level, spectrum } from "./listen-core.js";

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm };
let model;
const load = () => (model ??= ort.InferenceSession.create("/listen/tajweed-v2.onnx", { executionProviders: ["wasm"] }));

self.onmessage = async ({ data: { id, sound, readings } }) => {
  try {
    const session = await load(), loud = level(sound);
    if (!loud) { self.postMessage({ id, result: { ok: false, quiet: true, advice: "" } }); return; }
    const picture = spectrum(loud), heard = [];
    let result;
    // First as it is. If that does not match, as a higher voice.
    for (const scale of [1, 1.15, 1.3]) {
      const { logprobs } = await session.run({ mel: new ort.Tensor("float32", bands(picture, scale), [1, 80, picture.frames]), riwaya: new ort.Tensor("int64", new BigInt64Array(1), [1]) });
      heard.push({ logs: logprobs.data, frames: logprobs.dims[1] });
      result = judge(heard, readings);
      if (result.ok) break;
    }
    self.postMessage({ id, result });
  } catch (error) { model = undefined; self.postMessage({ id, error: String(error?.message || error) }); }
};
