// Clicks through the built app in a phone-sized browser: npx vite build && node test/smoke.mjs [folder for pictures]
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
  await page.goto(url);
  await shot("home"); await fits("home");
  // Every Qaida and Tajweed step opens, in both languages, with nothing cut off.
  for (const [kind, count] of [["qaida", 21], ["tajweed", 24], ["arabic", 24]]) for (let i = 0; i < count; i++) {
    await page.goto(`${url}#learn/${kind}/${i}`);
    await page.locator("article h1").waitFor(); await fits(kind + " " + i);
    if (["qaida 0", "qaida 9", "qaida 20", "tajweed 6", "arabic 0"].includes(kind + " " + i)) await shot(kind + i);
  }
  await page.goto(`${url}#learn/qaida/0`);
  await button("اردو").click(); await page.locator('article h1[lang="ur"]').waitFor(); await shot("urdu"); await fits("urdu");
  await button("English").click(); await button(/Next step/).click();
  assert.equal(await page.evaluate(() => localStorage["maktab.qaida"]), "[0]");
  // Listening: off at first. When it is on, a sound that does not match keeps the next step shut, until three tries or a finished round.
  await page.goto(`${url}#learn/qaida/7`); await page.locator("article h1").waitFor(); assert.ok(await button(/Next step/).isEnabled());
  await page.getByText("The app listens (trial)").click(); assert.ok(await button(/Next step/).isDisabled()); await page.locator('.listen [lang="ar"]').waitFor(); await shot("listen-notice"); await fits("listen-notice"); await button("I understand").click();
  for (let word = 0; word < 5; word++) {
    for (let i = 0; i < 3; i++) { await button("Read aloud", true).click(); await button("Stop").waitFor(); await page.waitForTimeout(900); await button("Stop").click(); await page.getByText(/Try again|not clear enough/).waitFor({ timeout: 30000 }); }
    if (!word) { await shot("listen"); await fits("listen"); }
    await button("Go on, and ask my teacher").click();
  }
  await page.getByText("Read these to your teacher").waitFor(); assert.ok(await button(/Next step/).isEnabled()); await shot("listen-end");
  await page.goto(`${url}#learn/qaida`); await page.getByText("Ask your teacher to listen").waitFor();
  await page.goto(`${url}#learn/qaida/7`); await page.getByText("The app listens (trial)").click(); assert.equal(await button("Read aloud", true).count(), 0);
  // The rule quiz and the Arabic quiz can be finished.
  await page.goto(`${url}#learn/tajweed/23`);
  for (let i = 0; i < 10; i++) { await page.locator(".answers button").first().click(); await button("Next question").click(); }
  await button("Practise again").waitFor();
  await page.goto(`${url}#learn/arabic/0`); await page.locator(".verse button").first().click();
  assert.notEqual(await page.locator(".gloss").first().innerText(), "Tap a word for its meaning.");
  await button("Practise").click(); await page.locator(".answers button").first().click(); await button("Next", true).click();
  // Memorise: colours, meanings, covered words, a recording and the review.
  await page.goto(`${url}#memorise/112/0`); await page.locator(".ayah").waitFor(); await shot("memorise");
  assert.equal(await page.locator(".ayah").evaluate((line) => line.textContent.normalize()), "قُلۡ هُوَ ٱللَّهُ أَحَدٌ".normalize());
  await button("Meaning").click(); await page.locator(".meanings small").first().waitFor(); await shot("meaning");
  await button("Hide all").click(); const covered = page.locator(".hidden button"), before = await covered.count(); await covered.first().click(); assert.equal(await covered.count(), before - 1); await shot("hidden");
  await button("Record yourself").click(); await button("Stop").waitFor(); await page.waitForTimeout(700); await button("Stop").click(); await page.locator("audio").waitFor(); await shot("record");
  await button("Send to teacher").click(); const file = page.waitForEvent("download"); await grownUp(); assert.match((await file).suggestedFilename(), /Al-Ikhlas 112-1\.\w+/);
  await button("I know this ayah").click(); await page.getByText("Ayah 2 of 4").waitFor();
  // Classes: a wrong answer keeps the gate shut, an invite fills the form, and a second phone takes the shared class.
  await page.goto(`${url}#classes`); await button("New class").click();
  await page.getByLabel(/What is/).fill("1"); await button("Continue").click(); await page.getByRole("alert").waitFor(); await grownUp();
  await page.getByLabel("Class name").fill("Qaida group");
  await page.getByLabel(/Paste the Zoom/).fill("Join Zoom Meeting\nhttps://us05web.zoom.us/j/81234567890?pwd=abc.1\nMeeting ID: 812 3456 7890\nPasscode: k9Qz2");
  assert.equal(await page.getByRole("textbox", { name: "Passcode", exact: true }).inputValue(), "k9Qz2");
  await button("Save class").click(); await page.getByText("Choose at least one day.").waitFor();
  await button("Mon").click(); await button("Wed").click(); await shot("form"); await fits("form"); await button("Save class").click();
  await button("Join class").waitFor(); await shot("class"); await fits("class");
  await page.evaluate(() => { window.open = (link) => { window.opened = link; }; });
  await button("Join class").click(); assert.equal(await page.evaluate(() => window.opened), "https://us05web.zoom.us/j/81234567890?pwd=abc.1");
  const calendar = page.waitForEvent("download"); await button("Add to calendar").click(); assert.equal((await calendar).suggestedFilename(), "Qaida group.ics");
  await page.evaluate(() => { navigator.share = undefined; }); await button("Invite students").click(); await grownUp();
  await page.waitForFunction(() => navigator.clipboard.readText().then((text) => text.includes("ILMMAKTAB1:")));
  const message = await page.evaluate(() => navigator.clipboard.readText());
  await button("Delete class").click(); await grownUp(); await page.getByText("No classes yet").waitFor(); await shot("classes");
  await button("Paste from teacher").click(); await grownUp(); await page.getByLabel("Teacher's message").fill("hello"); await page.getByRole("alert").waitFor();
  await page.getByLabel("Teacher's message").fill(message); await button("Add this class").click(); await page.getByText("812 3456 7890").waitFor();
  // The book opens at the surah, turns, and comes back to the same place.
  await page.goto(`${url}#memorise/114/0`); await button("Book view").click(); await page.locator('.paperFlow h2').getByText('An-Nas').waitFor(); await page.waitForTimeout(400); await shot("book");
  await page.keyboard.press("PageUp"); await page.waitForTimeout(600); await page.goBack(); await page.goBack().catch(() => {}); await page.goto(`${url}#memorise`); await button("Book view").click(); await page.locator(".paperHead").getByText("Al-Falaq").waitFor(); await button("Close book").click(); await page.getByRole("heading", { name: "Memorise" }).waitFor();
  await page.goto(`${url}#about`); await page.getByText("What has not been checked").waitFor(); await fits("about");
  await page.getByRole("link", { name: "Read the full privacy policy" }).click(); await page.getByRole("heading", { name: /Privacy Policy/ }).waitFor(); await fits("privacy");
  await page.getByRole("link", { name: /^Return to/ }).click(); await page.getByText("What has not been checked").waitFor();
  assert.deepEqual(errors, []); assert.deepEqual(outside, []);
  console.log("PASS");
} catch (error) { await shot("failure"); console.error(errors); throw error; } finally { await browser.close(); await server.close(); }
