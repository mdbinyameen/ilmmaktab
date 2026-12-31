// Clicks through the built app as a teacher: npx vite build && node test/students-smoke.mjs [folder for pictures]
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
const server = await preview({ preview: { port: 0 } }), url = server.resolvedUrls.local[0], shots = process.argv[2], browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/London", locale: "en-GB", permissions: ["clipboard-read", "clipboard-write"] }), page = await context.newPage(), errors = [];
page.setDefaultTimeout(8000); page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
const button = (name, exact) => page.getByRole("button", { name, exact }), text = (words) => page.getByText(words).first().waitFor();
const shot = async (name) => { assert.ok(await page.evaluate(() => { const main = document.querySelector("main"); return main.scrollWidth <= main.clientWidth + 1; }), name + " is wider than the screen"); if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };
const grownUp = async () => { const [, a, b] = (await page.getByText(/What is \d/).innerText()).match(/(\d+) × (\d+)/); await page.getByLabel(/What is/).fill(String(a * b)); await button("Continue").click(); };
const fact = (label) => page.locator(".facts div", { hasText: label }).locator("dt").innerText();
try {
  // It is Wednesday evening, just after a lesson has begun.
  await page.clock.install({ time: new Date("2026-12-30T17:05:00Z") });
  await page.goto(`${url}#classes`); assert.equal(await button("My students").count(), 0);
  await button("New class").click(); await grownUp(); await page.getByLabel("Class name").fill("Aisha, one to one"); await page.getByLabel("Meeting ID", { exact: true }).fill("81234567890"); await button("Mon").click(); await button("Wed").click(); await button("Save class").click();
  await button("Add a student").click(); await button("Save student").click(); await text("Write the student's name.");
  await page.getByLabel("Name", { exact: true }).fill("Aisha"); await button("Per lesson").click(); await page.getByLabel("Fee for a lesson").fill("free"); await button("Save student").click(); await text(/Write the fee as a number/);
  await page.getByLabel("Fee for a lesson").fill("7.50"); await shot("edit"); await button("Save student").click();
  // The lesson of today is marked, and its fee is added.
  await button(/Mark this lesson/).first().click(); await button("Late", true).click(); await page.getByLabel("Reading of Aisha").selectOption("3"); await page.getByLabel(/Note/).fill("Read Al-Ikhlas. Next: Al-Falaq."); await shot("lesson"); await button("Save lesson").click();
  await button(/Aisha.*100% attendance/).waitFor(); assert.equal(await button(/Mark this lesson/).count(), 0); await shot("class");
  await button(/Aisha.*100% attendance/).click(); await text(/1 of 1/); assert.equal(await fact("Reading"), "Good"); assert.equal(await fact("To pay"), "£7.50");
  // An extra lesson the student missed costs nothing. A correction replaces the mark.
  await button("Extra lesson").click(); await page.getByLabel("Day").fill("2026-12-29"); await button("Absent", true).click(); await button("Save lesson").click(); await text(/1 of 2/); assert.equal(await fact("Attendance"), "50%"); assert.equal(await fact("To pay"), "£7.50");
  await button(/Absent/).click(); await button("Here", true).click(); await button("Save lesson").click(); await text(/2 of 2/); assert.equal(await fact("To pay"), "£15.00");
  // Payments: a part payment, one by mistake, and a new monthly fee.
  await button("Payments", true).click(); await button("Record a payment").click(); await page.getByLabel(/^Amount/).fill("10"); await page.getByLabel(/Note/).fill("Cash"); await button("Save payment").click(); await text("£5.00 to pay"); await shot("payments");
  await button("Record a payment").click(); assert.equal(await page.getByLabel(/^Amount/).inputValue(), "5.00"); await button("Save payment").click(); await text("Nothing to pay"); await page.getByRole("button", { name: /^Delete: Paid/ }).first().click(); await grownUp(); await page.waitForFunction(() => /to pay/.test(document.querySelector(".board b").textContent));
  await button(/Change name/).click(); await text(/This cannot change after/); await button("Monthly").click(); await page.getByLabel("Fee for a month").fill("20"); assert.equal(await page.getByLabel("First month").inputValue(), "2026-12"); await button("Save student").click(); await button("Payments", true).click(); await text("December 2026");
  const before = await fact("To pay"); await page.getByRole("button", { name: /^Do not charge: December/ }).click(); await grownUp(); await text("Not charged"); assert.notEqual(await fact("To pay"), before);
  // Homework from the student lands under the same name, and the feedback too.
  await page.goBack(); await page.goto(`${url}#classes`); await button(/Aisha, one to one/).first().click(); await button("Homework or class recording").click(); await grownUp(); await page.getByLabel("Title").fill("Al-Ikhlas"); await button("Save homework").click(); await button("Send to the class").waitFor();
  const homework = await page.evaluate(() => JSON.parse(localStorage["maktab.homework"])[0]);
  await page.goto(`${url}#classes/students`); await button(/Aisha/).first().click(); await button("Homework", true).click(); await text("Nothing received"); await button(/Al-Ikhlas/).click();
  const file = JSON.stringify({ kind: "IlmMaktab homework", version: 1, id: "answer-0001", homework, student: "aisha", words: "Done", sent: Date.now(), sound: "", pages: [] });
  await page.locator('input[aria-label="IlmMaktab files"]').setInputFiles({ name: "a.ilmmaktab", mimeType: "text/plain", buffer: Buffer.from(file) }); await page.getByRole("heading", { name: "aisha" }).waitFor();
  assert.notEqual(await page.getByLabel("Whose work this is").inputValue(), ""); await shot("answer"); await page.evaluate(() => { navigator.share = undefined; }); await button("Well done").click(); await button("Send feedback").click(); await page.waitForTimeout(200);
  await page.goto(`${url}#classes/students`); await button(/Aisha/).first().waitFor(); await text("Next seven days"); await text("Monday 4 January"); await shot("students"); await button(/Aisha/).first().click(); assert.equal(await fact("Homework"), "1 of 1"); await shot("student"); await button("Homework", true).click(); await button(/Al-Ikhlas.*Well done/).waitFor();
  // A new month adds its fee when the app opens. A copy brings a deleted student back.
  await page.clock.setSystemTime(new Date("2027-01-02T10:00:00Z")); await page.reload(); await button("Payments", true).click(); await text("January 2027"); const due = await fact("To pay");
  await page.goto(`${url}#classes/students`); const saving = page.waitForEvent("download"); await button("Save a copy").click(); await grownUp(); const copy = await (await saving).path();
  await button(/Aisha/).first().click(); await button("Delete student").click(); await grownUp(); await text("Add each student once"); await page.locator('input[aria-label="Copy of students"]').setInputFiles({ name: "x", mimeType: "text/plain", buffer: Buffer.from("hello") }); await text(/This is not a copy/);
  await page.locator('input[aria-label="Copy of students"]').setInputFiles(copy); await grownUp(); await button(/Aisha.*attendance/).click(); assert.equal(await fact("To pay"), due); assert.equal(await fact("Homework"), "1 of 1"); await page.reload(); await text(/2 of 2/);
  assert.deepEqual(errors, []); console.log("PASS");
} catch (error) { if (shots) await page.screenshot({ path: shots + "/failure.png" }); console.error(errors); throw error; } finally { await browser.close(); await server.close(); }
