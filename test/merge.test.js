import test from "node:test";
import assert from "node:assert/strict";
import { cleanState, drop, mergeStates, mergeStudent, stamp, track, unpackNotes } from "../src/merge.js";
import { cleanStudent, markLesson, owed, withDues } from "../src/roster.js";

const base = stamp(cleanStudent({ id: "student-1", classId: "class-001", name: "Aisha", since: 1, currency: "GBP" }), 100);
const edit = (student, part, now) => stamp(cleanStudent({ ...student, ...part }), now);
const pay = (id, amount) => ({ id, date: "2026-12-03", amount, note: "" });
const lesson = (at, status) => ({ at, classId: "class-001", status, rating: 0, note: "", fee: 0 });
const state = (part) => cleanState({ kind: "IlmMaktab state", version: 1, students: [], ...part });
const both = (a, b) => { const one = mergeStates(a, b), two = mergeStates(b, a); assert.deepEqual(one, two); assert.deepEqual(mergeStates(one, a), one); return one; };

test("work done on two phones at the same time is all kept", () => {
  const phone = edit(base, { payments: [pay("payment-1", 1000)] }, 200), tablet = stamp(cleanStudent(markLesson(base, lesson(50, "here"))), 210);
  const all = mergeStudent(phone, tablet);
  assert.equal(all.payments.length, 1); assert.equal(all.lessons.length, 1); assert.deepEqual(mergeStudent(tablet, phone), all);
});
test("the newest change of one record wins, and a deleted one stays deleted", () => {
  const first = stamp(cleanStudent(markLesson(base, lesson(50, "here"))), 200), later = stamp(cleanStudent(markLesson(first, lesson(50, "late"))), 300);
  assert.equal(mergeStudent(later, first).lessons[0].status, "late"); assert.equal(mergeStudent(first, later).lessons.length, 1);
  const paid = edit(base, { payments: [pay("payment-1", 1000), pay("payment-2", 500)] }, 200), less = drop(paid, "payments", "payment-1", 300);
  assert.deepEqual(mergeStudent(paid, less).payments.map(({ id }) => id), ["payment-2"]); assert.deepEqual(mergeStudent(less, paid).payments.map(({ id }) => id), ["payment-2"]);
});
test("an old page that is saved late does not undo what came from another phone", () => {
  const fromTablet = edit(base, { payments: [pay("payment-1", 1000)] }, 200), late = edit(base, { name: "Aisha K", t: 0 }, 300);
  const all = mergeStudent(fromTablet, late); assert.equal(all.name, "Aisha K"); assert.equal(all.payments.length, 1);
});
test("a month the teacher does not charge is not charged by another phone", () => {
  const monthly = edit(base, { per: "month", fee: 2000, from: "2027-01", t: 0 }, 150), now = new Date("2027-01-05T12:00").getTime();
  const phone = withDues(monthly, now), free = stamp(cleanStudent({ ...phone, dues: [{ month: "2027-01", amount: 0 }] }), 200);
  assert.equal(owed(mergeStudent(withDues(monthly, now), free)), 0); assert.equal(mergeStudent(phone, free).dues.length, 1);
});
test("a deleted student does not come back, unless they were changed afterwards", () => {
  const here = state({ students: [base] }), deleted = state({ gone: { "student-1": 150 } });
  assert.equal(both(here, deleted).students.length, 0);
  assert.equal(both(state({ students: [edit(base, { payments: [pay("payment-1", 5)] }, 200)] }), deleted).students.length, 1);
});
test("classes follow the newest phone, and an empty new phone deletes nothing", () => {
  const class1 = { id: "class-001", name: "A" }, one = track({}, [class1], 100), renamed = track(one, [{ ...class1, name: "B" }], 200);
  assert.deepEqual(track(one, [class1], 500), one);
  const all = both(state({ classes: one }), state({ classes: renamed })); assert.equal(unpackNotes(all.classes, (x) => x)[0][0].name, "B");
  assert.equal(unpackNotes(both(state({ classes: track({}, [], 900) }), state({ classes: one })).classes, (x) => x)[0].length, 1);
  assert.equal(unpackNotes(both(state({ classes: track(one, [], 300) }), state({ classes: one })).classes, (x) => x)[0].length, 0);
  // A class this phone cannot read is not shown, is not deleted, and stays for the others.
  const [shown, notes] = unpackNotes(one, () => null); assert.equal(shown.length, 0); assert.equal(track(notes, [], 900)["class-001"].gone, undefined);
});
test("progress only grows, and newer or damaged files are not guessed at", () => {
  const all = both(state({ progress: { qaida: [0, 2], words: { a: { due: 5 }, b: { due: 1 } } } }), state({ progress: { qaida: [1], words: { a: { due: 9 } } } }));
  assert.deepEqual(all.progress.qaida, [0, 1, 2]); assert.deepEqual(all.progress.words, { a: { due: 9 }, b: { due: 1 } });
  assert.throws(() => cleanState({ kind: "IlmMaktab state", version: 2 }), /update/); assert.equal(cleanState({}), null); assert.equal(cleanState(null), null);
});
