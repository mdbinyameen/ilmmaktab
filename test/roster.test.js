import test from "node:test";
import assert from "node:assert/strict";
import { cleanStudent, copyFile, dayOf, markLesson, noteWork, owed, ownerOf, progress, readCopy, readMoney, timetable, toMark, totals, withDues } from "../src/roster.js";

const student = (part) => cleanStudent({ id: "student-1", classId: "class-001", name: "Aisha", since: 1, currency: "GBP", ...part });
const at = (text) => new Date(text).getTime();
const item = { id: "class-001", name: "Aisha", days: [1, 3], date: "", time: "17:00", minutes: 30, zone: Intl.DateTimeFormat().resolvedOptions().timeZone };

test("amounts are read exactly", () => {
  for (const [text, amount] of [["25", 2500], ["12.50", 1250], ["12,5", 1250], [" 0.07 ", 7], ["", 0], ["-5", 0], ["1.234", 0], ["abc", 0], ["1e5", 0]]) assert.equal(readMoney(text), amount, text);
});
test("each month is charged once, and a new fee leaves earlier months alone", () => {
  let one = withDues(student({ per: "month", fee: 2000, from: "2026-11" }), at("2027-01-05T12:00"));
  assert.deepEqual(one.dues.map(({ month, amount }) => [month, amount]), [["2026-11", 2000], ["2026-12", 2000], ["2027-01", 2000]]);
  assert.equal(withDues(one, at("2027-01-31T12:00")), one);
  one = withDues({ ...one, fee: 3000 }, at("2027-02-01T12:00"));
  assert.deepEqual(one.dues.map(({ amount }) => amount), [2000, 2000, 2000, 3000]);
  assert.equal(owed({ ...one, payments: [{ amount: 10000 }] }), -1000);
  assert.deepEqual(withDues(student({ per: "month", fee: 2000, from: "2027-03" }), at("2027-02-01T12:00")).dues, []);
  // A month that is not charged stays that way.
  assert.equal(owed(withDues(student({ per: "month", fee: 2000, from: "2027-01", dues: [{ month: "2027-01", amount: 0 }] }), at("2027-01-05T12:00"))), 0);
});
test("lesson fees, payments and totals add up in each currency", () => {
  const a = student({ payments: [{ id: "payment-1", date: "2026-12-03", amount: 1500 }, { id: "payment-2", date: "2026-11-30", amount: 500 }], lessons: [{ at: 1, status: "here", fee: 1500 }, { at: 2, status: "absent", fee: 0 }, { at: 3, status: "late", fee: 1500 }] });
  assert.equal(owed(a), 1000);
  const b = student({ id: "student-2", currency: "PKR", dues: [{ month: "2026-12", amount: 500000 }] });
  assert.deepEqual(totals([a, b], at("2026-12-20T12:00")), [["GBP", { received: 1500, due: 1000 }], ["PKR", { received: 0, due: 500000 }]]);
});
test("attendance leaves out lessons that did not take place", () => {
  const lessons = [["here", 3], ["late", 4], ["absent", 0], ["off", 0]].map(([status, rating], i) => ({ at: i + 1, status, rating }));
  const { percent, came, held, marks, reading } = progress(student({ lessons }));
  assert.deepEqual([percent, came, held, marks, reading], [67, 2, 3, [3, 4], "Excellent"]);
  assert.equal(progress(student({})).percent, null);
});
test("lessons wait for a mark only after they start and after the student joined", () => {
  const now = at("2026-12-30T17:05"), joined = student({ since: at("2026-12-23T20:00") }); // Wednesday
  assert.deepEqual(toMark(item, [joined], now).map(dayOf), ["2026-12-30", "2026-12-28", "2026-12-23"]);
  const marked = markLesson(joined, { at: at("2026-12-28T17:00"), classId: item.id, status: "here", rating: 0, note: "", fee: 0 });
  assert.deepEqual(toMark(item, [marked], now).map(dayOf), ["2026-12-30", "2026-12-23"]);
  assert.equal(markLesson(marked, { ...marked.lessons[0], status: "late" }).lessons.length, 1);
  assert.deepEqual(timetable([item], [joined], at("2026-12-31T09:00")).map(({ at: start, students }) => [dayOf(start), students.length]), [["2027-01-04", 1], ["2027-01-06", 1]]);
});
test("homework finds its student by name, or by the teacher's choice", () => {
  const answer = { id: "answer-01", student: " AISHA ", sent: 5, homework: { id: "homework-1", classId: item.id, title: "Read" } }, a = student({}), b = student({ id: "student-2" });
  assert.equal(ownerOf([a], answer), a); assert.equal(ownerOf([a, b], answer), undefined); assert.equal(ownerOf([student({ classId: "class-002" })], answer), undefined);
  const chosen = noteWork(b, answer); assert.equal(ownerOf([a, chosen], answer), chosen);
  assert.deepEqual(noteWork(chosen, { ...answer, reply: { result: "good" } }).work.map(({ result }) => result), ["good"]);
});
test("a copy comes back whole, and a damaged one gives nothing", () => {
  const one = student({ per: "month", fee: 2000, from: "2026-12", lessons: [{ at: 4, classId: item.id, status: "late", rating: 2, note: "بسم", fee: 0 }], payments: [{ id: "payment-1", date: "2026-12-03", amount: 1500, note: "Cash" }] });
  assert.deepEqual(readCopy(copyFile([one], [item])).students, [one]);
  assert.equal(readCopy("{}"), null); assert.equal(readCopy("hello"), null);
  assert.deepEqual(readCopy(copyFile([{ id: "x", name: "" }, null], [])).students, []);
  assert.deepEqual(student({ lessons: [{ at: "1", status: "here" }, { at: 1, status: "toString" }], payments: [{ id: "payment-1", date: "2026-12-03", amount: -5 }] }).lessons, []);
});
