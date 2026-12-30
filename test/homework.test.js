import test from "node:test";
import assert from "node:assert/strict";
import { answerFile, cleanHomework, homeworkText, readAnswer, readHomework, readReply, readVoice, replyText, savedHomework, videoLink, voiceFile } from "../src/homework.js";
import { cleanClass, readShared, shareText } from "../src/classes.js";

const homework = cleanHomework({ id: "work-0001", classId: "class-0001", className: "Qaida", teacher: "Teacher", title: "Read الإخلاص", task: "Read it.\nThen write it.", copy: "ب ت ث", ayahs: { surah: 112, from: 1, to: 4 }, video: "https://us05web.zoom.us/rec/share/abc", record: true, write: true, due: "2027-01-04" });
const answer = { id: "answer-0001", homework, student: "Student", words: "بسم", sent: 5, sound: "data:audio/webm;codecs=opus;base64,AAAA", pages: ["data:image/png;base64,AAAA"] };

test("homework arrives whole, and says nothing about the phone it was made on", () => {
  assert.deepEqual(readHomework("Salam\n" + homeworkText(savedHomework({ ...homework, own: true, sent: 3 })) + "\nthanks"), homework);
  assert.equal(savedHomework(readHomework(homeworkText(homework))).own, false);
  assert.match(homeworkText(homework), /Then write it\./);
});
test("incomplete or hostile homework is refused or cut down", () => {
  assert.equal(readHomework("ILMWORK1:AAAA"), null);
  assert.equal(readHomework(homeworkText(homework).slice(0, -9)), null);
  for (const bad of [{ title: " " }, { record: false, write: false, video: "" }, { id: "../../x" }, { classId: 5 }]) assert.equal(cleanHomework({ ...homework, ...bad }), null);
  assert.equal(cleanHomework({ ...homework, ayahs: { surah: 115, from: 1, to: 2 } }).ayahs, null);
  assert.equal(cleanHomework({ ...homework, task: "x".repeat(5000) }).task.length, 1000);
});
test("a student's work arrives whole, and only sound and pictures get in", () => {
  assert.deepEqual(readAnswer(answerFile(answer)), answer);
  assert.equal(readAnswer("hello"), null);
  assert.equal(readAnswer(JSON.stringify({ ...answer })), null);
  const file = (change) => readAnswer(JSON.stringify({ kind: "IlmMaktab homework", version: 1, ...answer, ...change }));
  assert.equal(file({ sound: "data:text/html;base64,AAAA" }).sound, "");
  assert.deepEqual(file({ pages: ["data:image/svg+xml;base64,AAAA", "https://example.com/a.png", 5] }).pages, []);
  assert.equal(file({ sound: "", pages: [], words: "" }), null);
  assert.equal(file({ student: "" }), null);
});
test("feedback arrives whole", () => {
  const reply = { id: "answer-0001", result: "again", words: "Listen to the ق." };
  assert.deepEqual(readReply(replyText(homework, reply)), reply);
  assert.equal(readReply(replyText(homework, { ...reply, result: "good" }).replace("ILMREPLY1", "ILMWORK1")), null);
});
test("an invite never makes the reader a teacher", () => {
  const own = cleanClass({ id: "class-0001", name: "Qaida", meetingId: "81234567890", days: [1], time: "17:00", minutes: 30, zone: "Europe/London", own: true });
  assert.equal(own.own, true);
  assert.equal(readShared(shareText(own)).own, undefined);
});
test("a class recording opens only on known sites", () => {
  for (const good of ["https://drive.google.com/file/d/1/view", "https://youtu.be/abc", "https://www.youtube.com/watch?v=abc"]) assert.equal(videoLink(good), good);
  for (const bad of ["http://youtu.be/a", "https://youtube.com.evil.com/", "https://notyoutube.com/", "javascript:alert(1)", "https://a:b@zoom.us/", ""]) assert.equal(videoLink(bad), "", bad);
});
test("a teacher's reading arrives whole and belongs to one step", () => {
  const voice = { course: "qaida", step: "The 28 letters", teacher: "Teacher", sound: "data:audio/mp4;codecs=mp4a.40.2;base64,AAAA" };
  assert.deepEqual(readVoice(voiceFile(voice)), voice);
  for (const bad of [{ course: "other" }, { step: "" }, { sound: "data:text/html;base64,AAAA" }]) assert.equal(readVoice(JSON.stringify({ kind: "IlmMaktab voice", version: 1, ...voice, ...bad })), null);
});
