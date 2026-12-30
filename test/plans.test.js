import assert from "node:assert/strict";
import test from "node:test";
import data from "../src/data/quran.json" with { type: "json" };
import { cleanHomework, homeworkText, readHomework } from "../src/homework.js";
import { lessonPlace, plans } from "../src/plans.js";
import { lessons } from "../src/lessons/course.js";
import { qaida } from "../src/lessons/qaida.js";
import { tajweed } from "../src/lessons/tajweed.js";

const homework = (week) => ({ id: "homework-1", classId: "class-0001", className: "Group", teacher: "", title: week.name, task: week.task, copy: week.copy, ayahs: week.ayahs, lesson: week.lesson, record: true, write: Boolean(week.copy), due: "", video: "" });
const count = Object.fromEntries(plans.map(({ id, weeks }) => [id, weeks.length]));

test("every lesson has its week, in the same order", () => {
  assert.deepEqual(count, { qaida: qaida.length, tajweed: tajweed.length, surahs: 15, arabic: lessons.length });
  for (const { id, weeks } of plans.filter((plan) => plan.id !== "surahs")) weeks.forEach((week, i) => assert.equal(lessonPlace(week.lesson), `learn/${id}/${i}`));
  assert.equal(lessonPlace({ course: "qaida", step: "A lesson that is gone" }), "");
});
test("a homework reaches the student whole", () => {
  const names = plans.flatMap(({ weeks }) => weeks).map((week) => {
    assert.ok(week.inClass && week.task);
    const sent = homework(week), got = readHomework(homeworkText(sent));
    assert.deepEqual(got, cleanHomework(sent));
    for (const key of ["title", "task", "copy", "ayahs"]) assert.deepEqual(got[key], sent[key], week.name);
    assert.deepEqual(got.lesson, sent.lesson ?? null);
    return week.name;
  });
  assert.equal(new Set(names).size, names.length);
});
test("the rule of each Tajweed homework is in its ayahs", () => {
  for (const { name, ayahs, check } of plans.find(({ id }) => id === "tajweed").weeks) {
    const list = data.surahs.find(({ number }) => number === ayahs.surah).ayahs.slice(ayahs.from - 1, ayahs.to);
    assert.equal(list.length, ayahs.to - ayahs.from + 1, name);
    if (check?.rule) assert.ok(list.some(({ pieces }) => pieces.some(([rule]) => rule === check.rule)), name);
    if (check?.has) assert.ok(list.some(({ text }) => text.normalize().includes(check.has.normalize())), name);
  }
});
test("the surah course covers every ayah of its eleven surahs once", () => {
  const weeks = plans.find(({ id }) => id === "surahs").weeks.filter(({ ayahs }) => ayahs), seen = weeks.flatMap(({ ayahs }) => Array.from({ length: ayahs.to - ayahs.from + 1 }, (_, i) => `${ayahs.surah}:${ayahs.from + i}`));
  const wanted = [1, 114, 113, 112, 111, 110, 109, 108, 107, 106, 105].flatMap((number) => data.surahs.find((surah) => surah.number === number).ayahs.map((_, i) => `${number}:${i + 1}`));
  assert.deepEqual(seen, wanted);
});
test("an unknown lesson is dropped", () => {
  assert.equal(cleanHomework({ ...homework(plans[0].weeks[0]), lesson: { course: "https://example.com", step: "x" } }).lesson, null);
});
