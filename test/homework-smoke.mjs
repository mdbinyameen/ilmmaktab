// Clicks through the built app in a phone-sized browser: npx vite build && node test/homework-smoke.mjs [folder for pictures]
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
const server = await preview({ preview: { port: 0 } }), url = server.resolvedUrls.local[0], shots = process.argv[2];
const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/London", permissions: ["clipboard-read", "clipboard-write", "microphone"] });
const page = await context.newPage(), errors = [], outside = [];
page.setDefaultTimeout(8000);
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
page.on("request", (request) => !request.url().startsWith(url) && !/^(data|blob):/.test(request.url()) && outside.push(request.url()));
const button = (name, exact) => page.getByRole("button", { name, exact }), shot = (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const grownUp = async () => { const [, a, b] = (await page.getByText(/What is \d/).innerText()).match(/(\d+) × (\d+)/); await page.getByLabel(/What is/).fill(String(a * b)); await button("Continue").click(); };
const fits = async (name) => assert.ok(await page.evaluate(() => document.querySelector("main").scrollWidth <= document.querySelector("main").clientWidth + 1), name + " is wider than the screen");
try {
  // Homework: a teacher sets it, a student on another phone answers by voice and writing, and the feedback comes back.
  const teacher = page, note = (from) => from.evaluate(() => navigator.clipboard.readText());
  await teacher.goto(`${url}#classes`);
  await teacher.evaluate(() => { navigator.share = undefined; });
  await button("New class").click(); await grownUp(); await page.getByLabel("Class name").fill("Qaida group"); await page.getByLabel("Meeting ID", { exact: true }).fill("81234567890"); await button("Mon").click(); await button("Save class").click();
  await button("Homework or class recording").click(); await grownUp(); await shot("set"); await fits("set");
  await button("Save homework").click(); await page.getByText("Give the homework a title.").waitFor();
  await page.getByLabel("Title").fill("Al-Ikhlas"); await page.getByLabel("What to do").fill("Read it, then write the letters."); await page.getByLabel(/Ayahs to read/).selectOption("112"); assert.equal(await page.getByLabel("To ayah").inputValue(), "4");
  await page.getByLabel("Writing on the screen").check(); await page.getByLabel(/Words to trace/).fill("ب ت ث"); await page.getByLabel(/class recording/).fill("https://example.com/a"); await button("Save homework").click(); await page.getByText(/Use a Zoom, Google Drive/).waitFor(); await page.getByLabel(/class recording/).fill("https://drive.google.com/file/d/1/view"); await button("Save homework").click();
  await button("Watch the class again").waitFor(); await button("Send to the class").click(); await grownUp(); await teacher.waitForFunction(() => navigator.clipboard.readText().then((text) => text.includes("ILMWORK1:"))); const sent = await note(teacher); await shot("teacher"); await fits("teacher");
  const other = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ["clipboard-read", "clipboard-write", "microphone"] }), student = await other.newPage(); student.setDefaultTimeout(8000);
  student.on("pageerror", (error) => errors.push(error.message)); student.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  const press = (name) => student.getByRole("button", { name }), pass = async () => { const [, a, b] = (await student.getByText(/What is \d/).innerText()).match(/(\d+) × (\d+)/); await student.getByLabel(/What is/).fill(String(a * b)); await press("Continue").click(); }, look = (name) => shots && student.screenshot({ path: `${shots}/${name}.png` });
  await student.goto(`${url}#classes`); await press("Paste from teacher").click(); await pass(); await student.getByLabel("Teacher's message").fill(sent); await press("Add this").click();
  await student.locator(".ayah").first().waitFor(); assert.equal(await press("Homework or class recording").count(), 0); assert.equal(await student.locator(".ayah").count(), 4);
  await press("Send to teacher").click(); await student.getByText(/Write your name/).waitFor(); await student.getByLabel("Your name").fill("Student"); await press("Send to teacher").click(); await student.getByText("Record or write something first.").waitFor();
  await press("Record yourself").click(); await press("Stop").waitFor(); await student.waitForTimeout(700); await press("Stop").click(); await student.locator("audio").waitFor();
  const pad = student.locator("canvas"), inked = () => pad.evaluate((canvas) => canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data.some((value) => value > 0));
  const line = async (y) => { await pad.scrollIntoViewIfNeeded(); const box = await pad.boundingBox(); await student.mouse.move(box.x + 60, box.y + y); await student.mouse.down(); await student.mouse.move(box.x + 160, box.y + y + 30, { steps: 6 }); await student.mouse.up(); };
  assert.equal(await inked(), false); await line(110); assert.equal(await inked(), true); await press("Undo").click(); assert.equal(await inked(), false); await line(110); await line(150); await look("student");
  // The work is still there after the app closes, and more can be added to it.
  await student.waitForTimeout(300); await student.reload(); await student.locator("audio").waitFor(); await student.waitForFunction(() => { const canvas = document.querySelector("canvas"); return canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data.some((value) => value > 0); });
  assert.ok(await student.evaluate(() => { const main = document.querySelector("main"); return main.scrollWidth <= main.clientWidth + 1; }), "homework is wider than the screen");
  const saved = student.waitForEvent("download"); await press("Send to teacher").click(); await pass(); const work = await saved; assert.equal(work.suggestedFilename(), "Student Al-Ikhlas.ilmmaktab"); await press("Send again").waitFor();
  await teacher.locator('input[type="file"]').setInputFiles(await work.path()); await page.getByRole("heading", { name: "Student", exact: true }).waitFor();
  assert.ok(await page.locator("audio").evaluate((sound) => new Promise((done) => { if (sound.readyState) done(true); sound.onloadedmetadata = () => done(true); sound.onerror = () => done(false); })));
  assert.ok(await page.locator(".page img").evaluate((image) => image.decode().then(() => image.naturalWidth === 900))); await shot("answer"); await fits("answer");
  await button("Practise again").click(); await page.getByLabel(/Words for the student/).fill("Listen again."); await button("Send feedback").click(); await teacher.waitForFunction(() => navigator.clipboard.readText().then((text) => text.includes("ILMREPLY1:"))); const reply = await note(teacher);
  await student.goto(`${url}#classes/paste`); await student.getByLabel("Teacher's message").fill(reply); await press("Read the feedback").click(); await student.getByText("Listen again.").waitFor(); await look("feedback");
  await student.goto(url); await press(/Al-Ikhlas/).waitFor(); await look("todo");
  await teacher.goto(`${url}#classes`); await teacher.locator('input[type="file"]').setInputFiles({ name: "x.ilmmaktab", mimeType: "text/plain", buffer: Buffer.from("hello") }); await page.getByText(/not from IlmMaktab/).waitFor();
  // The teacher reads a Qaida step, and the student hears it on that step and nowhere else.
  await page.goto(`${url}#learn/qaida/0`); await button(/Teachers: record this/).click(); await grownUp(); await page.getByLabel("Teacher's name").fill("Ustadh"); await page.locator(".voice").getByRole("button", { name: "Record yourself" }).click(); await button("Stop").waitFor(); await page.waitForTimeout(700); await button("Stop").click();
  await page.locator(".voice audio").waitFor(); const reading = page.waitForEvent("download"); await button("Send to students").click(); await grownUp(); const voice = await reading; await shot("voice");
  await student.goto(`${url}#classes`); await student.locator('input[type="file"]').setInputFiles(await voice.path()); await student.getByText(/Hear your teacher/).waitFor();
  await student.goto(`${url}#learn/qaida/0`); await student.getByText("Listen to Ustadh").waitFor(); assert.ok(await student.locator(".voice audio").evaluate((sound) => new Promise((done) => { if (sound.readyState) done(true); sound.onloadedmetadata = () => done(true); sound.onerror = () => done(false); }))); await look("hear");
  await student.goto(`${url}#learn/qaida/1`); await press(/Teachers: record this/).waitFor(); assert.equal(await student.getByText("Listen to Ustadh").count(), 0); await student.goto(url);
  await press(/Al-Ikhlas/).click(); await press("Delete homework").click(); await pass(); await press("Paste from teacher").waitFor(); assert.equal(await student.evaluate(() => new Promise((done) => { indexedDB.open("maktab", 1).onsuccess = ({ target }) => { target.result.transaction("work").objectStore("work").count().onsuccess = (event) => done(event.target.result); }; })), 1);
  // A ready-made course: the teacher picks a week, changes it, and the student opens the lesson from the homework.
  await teacher.goto(`${url}#classes`); await button(/Qaida group/).first().click(); await button("Ready-made courses").click(); await grownUp(); await page.getByRole("heading", { name: "Ready-made courses" }).waitFor(); await shot("courses"); await fits("courses");
  await button(/^Tajweed/).click(); await page.locator('[aria-current="step"]', { hasText: "Where letters are said" }).waitFor(); await shot("weeks"); await fits("weeks"); await button(/The six-count stretch/).click();
  assert.equal(await page.getByLabel("Title").inputValue(), "Tajweed 20: The six-count stretch"); assert.equal(await page.getByLabel("From ayah").inputValue(), "5"); assert.match(await page.getByLabel("For (optional)").inputValue(), /^\d{4}-\d\d-\d\d$/); await shot("week"); await fits("week");
  await page.getByLabel("What to do").fill("Only ayah 7 this week."); await button("Save homework").click(); await page.locator("p.task", { hasText: "Only ayah 7 this week." }).waitFor(); assert.equal(await page.locator(".ayah").count(), 3); await shot("course-homework");
  await button("Send to the class").click(); await grownUp(); await teacher.waitForFunction(() => navigator.clipboard.readText().then((text) => text.includes("six-count") && text.includes("ILMWORK1:"))); const weekly = await note(teacher);
  await page.goBack(); await page.goBack(); await page.locator("li", { hasText: "The six-count stretch" }).getByText("Homework set").waitFor();
  await student.goto(`${url}#classes/paste`); await student.getByLabel("Teacher's message").fill(weekly); await press("Add this").click(); await press("Open the lesson").click(); await student.getByRole("heading", { name: "The six-count stretch" }).waitFor();
  assert.deepEqual(errors, []); assert.deepEqual(outside, []);
  console.log("PASS");
} catch (error) { await shot("failure"); console.error(errors); throw error; } finally { await browser.close(); await server.close(); }
