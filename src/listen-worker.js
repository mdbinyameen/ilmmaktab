// Runs the model away from the page, so the screen does not freeze. Nothing is sent anywhere.
import * as ort from "onnxruntime-web/wasm";
import wasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { level, listen } from "./listen-core.js";

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm };
let model;
const load = () => (model ??= ort.InferenceSession.create("/listen/tajweed-v2.onnx", { executionProviders: ["wasm"] }));

self.onmessage = async ({ data: { id, sound, readings } }) => {
  try {
    const session = await load(), loud = level(sound);
    if (!loud) { self.postMessage({ id, result: { ok: false, quiet: true, advice: "" } }); return; }
    const result = await listen(loud, readings, async (mel, frames) => {
      const { logprobs } = await session.run({ mel: new ort.Tensor("float32", mel, [1, 80, frames]), riwaya: new ort.Tensor("int64", new BigInt64Array(1), [1]) });
      return { logs: logprobs.data, frames: logprobs.dims[1] };
    });
    self.postMessage({ id, result });
  } catch (error) { model = undefined; self.postMessage({ id, error: String(error?.message || error) }); }
};
