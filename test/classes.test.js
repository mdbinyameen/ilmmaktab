import test from "node:test";
import assert from "node:assert/strict";
import { calendar, cleanClass, joinLink, meetingLink, moment, nextLessons, readInvite, readShared, reminders, shareText } from "../src/classes.js";

const item = cleanClass({ id: "class-0001", name: "Qaida, group ب", teacher: "Teacher", link: "https://us05web.zoom.us/j/81234567890?pwd=abc.1", meetingId: "81234567890", passcode: "k9Qz2", days: [1, 3], time: "17:00", minutes: 30, zone: "Europe/London" });
const invite = "Someone is inviting you to a scheduled Zoom meeting.\nJoin Zoom Meeting\nhttps://us05web.zoom.us/j/81234567890?pwd=abc.1\n\nMeeting ID: 812 3456 7890\nPasscode: k9Qz2\n";

test("a Zoom invite gives its link, meeting ID and passcode", () => {
  assert.deepEqual(readInvite(invite), { link: "https://us05web.zoom.us/j/81234567890?pwd=abc.1", meetingId: "81234567890", passcode: "k9Qz2" });
  assert.equal(readInvite("Meeting ID: 812 3456 7890\nPasscode: 123456").meetingId, "81234567890");
  assert.equal(readInvite("https://meet.google.com/abc-defg-hij").link, "https://meet.google.com/abc-defg-hij");
  assert.equal(joinLink({ link: "", meetingId: "81234567890" }), "https://zoom.us/j/81234567890");
});
test("no other address can be opened", () => {
  for (const bad of ["http://zoom.us/j/1", "https://zoom.us.evil.com/j/1", "https://evilzoom.us/j/1", "javascript:alert(1)", "https://user:pw@zoom.us/j/1", "https://zoom.us:8443/j/1", "intent://zoom.us", ""]) assert.equal(meetingLink(bad), "", bad);
});
test("a shared class arrives whole, and a broken or hostile one is refused", () => {
  assert.deepEqual(readShared("Salam\n" + shareText(item) + "\nthanks"), item);
  const hostile = (change) => readShared(shareText({ ...item, ...change }));
  assert.equal(hostile({ link: "https://evil.com", meetingId: "" }), null);
  assert.equal(hostile({ time: "25:00" }), null);
  assert.equal(hostile({ zone: "Mars/Base" }), null);
  assert.equal(hostile({ days: [], date: "" }), null);
  assert.equal(readShared("ILMMAKTAB1:" + "A".repeat(40)), null);
});
test("lessons keep their clock time when the clocks change", () => {
  assert.equal(new Date(moment("2026-07-01", "17:00", "Europe/London")).toISOString(), "2026-07-01T16:00:00.000Z");
  assert.equal(new Date(moment("2026-12-02", "17:00", "Europe/London")).toISOString(), "2026-12-02T17:00:00.000Z");
  assert.equal(new Date(moment("2026-12-02", "17:00", "Asia/Karachi")).toISOString(), "2026-12-02T12:00:00.000Z");
  // The clocks go forward on Sunday 28 March 2027.
  const starts = nextLessons(item, Date.parse("2027-03-24T18:00:00Z"), 8).map((at) => new Date(at).toISOString());
  assert.deepEqual(starts, ["2027-03-29T16:00:00.000Z", "2027-03-31T16:00:00.000Z"]);
});
test("a lesson stays next until it ends, and a single lesson comes once", () => {
  const start = Date.parse("2026-12-30T17:00:00Z");
  assert.equal(nextLessons(item, start + 29 * 60000)[0], start);
  assert.notEqual(nextLessons(item, start + 31 * 60000)[0], start);
  assert.equal(nextLessons({ ...item, days: [], date: "2026-12-30" }, start - 1).length, 1);
});
test("reminders come three times, in order, without the passcode or link", () => {
  const list = reminders([item], Date.parse("2026-12-28T18:00:00Z"));
  assert.equal(list[0].at, Date.parse("2026-12-29T17:00:00Z"));
  assert.ok(list.length <= 60 && list.every(({ at }, i) => !i || at >= list[i - 1].at));
  assert.doesNotMatch(JSON.stringify(list) + calendar(item), /k9Qz2|zoom\.us|81234567890/);
});
test("the calendar file has one event for each lesson", () => {
  const text = calendar(item, Date.parse("2026-12-28T18:00:00Z"));
  assert.equal(text.match(/BEGIN:VEVENT/g).length, text.match(/END:VEVENT/g).length);
  assert.match(text, /SUMMARY:Qaida\\, group ب\r\n/);
  assert.match(text, /DTSTART:20261230T170000Z/);
});
