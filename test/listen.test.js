import assert from "node:assert/strict";
import test from "node:test";
import scripts from "../src/data/listen.json" with { type: "json" };
import { judge, level, listen, patterns, signCount } from "../src/listen-core.js";
import { candidates, practice } from "../src/listen-items.js";
import { agrees } from "../tools/listen-check.mjs";

/** The numbers the model would give for a perfectly clear voice: each sound for two frames, with a frame of silence between. */
function voice(pattern) {
  const said = pattern.flatMap(([sign, least, most]) => Array(Math.min(most, Math.max(least, 1))).fill(sign)).flatMap((sign) => [sign, sign, 0]);
  const logs = new Float32Array(said.length * signCount).fill(-12);
  said.forEach((sign, f) => { logs[f * signCount + sign] = 0; });
  return [{ logs, frames: said.length }];
}
const all = Object.entries(scripts);

test("every sound script agrees with this app's own reading of the word", () => {
  assert.ok(all.length > 600);
  for (const [ar, list] of all) for (const [script] of list) assert.ok(agrees(ar, script), `${ar} ${script}`);
});
test("a clear correct reading matches, and each usual mistake is refused with advice", () => {
  const seen = new Set();
  for (const [ar, list] of all) for (const reading of list) {
    const { right, wrong } = patterns(reading);
    assert.equal(judge(voice(right), [reading]).ok, true, ar);
    for (const { rule, advice, pattern } of wrong) {
      const answer = judge(voice(pattern), [reading]);
      assert.equal(answer.ok, false, `${ar} ${rule}`); assert.ok(answer.advice && advice, `${ar} ${rule}`);
      seen.add(rule);
    }
  }
  assert.equal(seen.size, 15);
});
test("it listens again as a higher voice only when the first listen does not match", async () => {
  const readings = scripts["لَكَ"], [right] = voice(patterns(readings[0]).right), [wrong] = voice(patterns(scripts["عَلِمَ"][0]).right);
  for (const [answers, ok, asked] of [[[right], true, 1], [[wrong, wrong, right], true, 3], [[wrong, wrong, wrong], false, 3]]) {
    let at = 0;
    assert.equal((await listen(new Float32Array(16000), readings, () => answers[at++])).ok, ok); assert.equal(at, asked);
  }
});
test("another word, a changed vowel and silence do not match", () => {
  const [first, second] = [all[0], all[5]];
  assert.equal(judge(voice(patterns(second[1][0]).right), first[1]).ok, false);
  const [script, parts] = first[1][0], at = script.search(/[َُِ]/), changed = script.slice(0, at) + (script[at] === "َ" ? "ِ" : "َ") + script.slice(at + 1);
  assert.equal(judge(voice(patterns([changed, parts]).right), [[script, parts]]).ok, false);
  assert.equal(level(new Float32Array(16000)), null);
});
test("a lesson says its rule is heard only when every item has that rule", () => {
  const heard = [];
  for (let at = 0; at < 24; at++) { const { list, rule } = practice("tajweed", at, scripts); if (rule) heard.push(at); assert.ok(list.length <= candidates("tajweed", at).length); }
  assert.deepEqual(heard, [4, 6, 7, 8, 9, 12, 16, 17, 19]);
  assert.equal(practice("qaida", 0, scripts).list.length, 0);
  assert.ok(practice("qaida", 7, scripts).list.length > 30);
});
