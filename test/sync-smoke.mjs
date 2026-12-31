// Two phones and a pretend Google Drive: npx vite build && node test/sync-smoke.mjs [folder for pictures]
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
const server = await preview({ preview: { port: 0 } }), url = server.resolvedUrls.local[0], shots = process.argv[2], browser = await chromium.launch(), errors = [];
const drive = new Map(); let next = 1, online = true, writes = 0, token = "good", expired = 0;
async function google(route) {
  const request = route.request(), at = new URL(request.url()), id = at.pathname.split("/files/")[1], json = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "GET, POST, PATCH, DELETE" }, body: typeof body === "string" ? body : JSON.stringify(body) });
  if (!online) return route.abort("internetdisconnected");
  if (request.method() === "OPTIONS") return json({});
  if (request.headers().authorization !== "Bearer " + token) { expired++; return json({ error: "expired" }, 401); }
  if (at.pathname.endsWith("/about")) return json({ user: { emailAddress: "teacher@example.com" } });
  if (request.method() === "DELETE") { drive.delete(id); return json({}); }
  if (request.method() === "PATCH") { writes++; Object.assign(drive.get(id), { text: request.postData(), modifiedTime: new Date().toISOString() }); return json({ id }); }
  if (request.method() === "POST") { writes++; const [, head, , body] = request.postData().match(/\r\n\r\n([\s\S]*?)\r\n--(\S+)\r\nContent-Type: application\/json\r\n\r\n([\s\S]*)\r\n--/); const { name, parents } = JSON.parse(head); assert.deepEqual(parents, ["appDataFolder"]); drive.set("f" + next, { name, text: body, modifiedTime: new Date().toISOString() }); return json({ id: "f" + next++ }); }
  if (id) return json(drive.get(id).text);
  assert.equal(at.searchParams.get("spaces"), "appDataFolder"); return json({ files: [...drive].map(([key, { name, modifiedTime }]) => ({ id: key, name, modifiedTime })) });
}
async function phone(name) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/London", locale: "en-GB" }), page = await context.newPage(); page.setDefaultTimeout(10000);
  page.on("pageerror", (error) => errors.push(name + ": " + error.message));
  await context.route("https://www.googleapis.com/**", google); await context.exposeFunction("tokenNow", (old) => (old ? (token = "fresh") : token));
  await page.addInitScript(() => {
    window.androidBridge = {}; window.asked = []; window.counted = [];
    const plugin = (name, methods) => ({ name, methods: methods.map((method) => ({ name: method, rtype: "promise" })) });
    window.Capacitor = { PluginHeaders: [plugin("GoogleDrive", ["token"]), plugin("UsageCounts", ["state", "count", "stop"]), plugin("LocalNotifications", ["checkPermissions", "addListener"])],
      nativePromise: async (from, method, options) => {
        if (from === "GoogleDrive") { window.asked.push(options); return { token: await window.tokenNow(options.expired) }; }
        if (from === "UsageCounts") { if (method === "count") window.counted.push(options.page); return { available: true }; }
        return { display: "denied" };
      } };
  });
  const button = (label, exact) => page.getByRole("button", { name: label, exact });
  return { page, button, shot: async (file) => { assert.ok(await page.evaluate(() => { const main = document.querySelector("main"); return main.scrollWidth <= main.clientWidth + 1; }), file + " is wider than the screen"); if (shots) await page.screenshot({ path: `${shots}/${file}.png`, fullPage: true }); },
    pass: async () => { const [, a, b] = (await page.getByText(/What is \d/).innerText()).match(/(\d+) × (\d+)/); await page.getByLabel(/What is/).fill(String(a * b)); await button("Continue").click(); },
    open: (at) => page.goto(url + "#" + at), sync: async () => { await button("Sync now").click(); await page.getByText(/Saved in Google Drive on/).waitFor(); await page.waitForTimeout(150); } };
}
try {
  const a = await phone("a"), b = await phone("b");
  // Phone A has a class, a student and some progress, and then signs in.
  await a.open("classes"); await a.page.evaluate(() => { localStorage["maktab.qaida"] = "[0,1]"; }); await a.button("New class").click(); await a.pass(); await a.page.getByLabel("Class name").fill("One to one"); await a.page.getByLabel("Meeting ID", { exact: true }).fill("81234567890"); await a.button("Mon").click(); await a.button("Save class").click();
  await a.button("Add a student").click(); await a.page.getByLabel("Name", { exact: true }).fill("Aisha"); await a.button("Monthly").click(); await a.page.getByLabel("Fee for a month").fill("20"); await a.button("Save student").click(); await a.button(/Aisha.*20\.00 to pay/).waitFor();
  assert.equal(drive.size, 0); await a.open("classes/students"); await a.shot("off"); assert.deepEqual(await a.page.evaluate(() => window.counted), []);
  await a.button("Sign in with Google").click(); await a.pass(); await a.page.getByText(/Saved in Google Drive on/).waitFor(); await a.page.getByText("teacher@example.com").waitFor(); await a.shot("on"); assert.equal(drive.size, 1);
  // Phone B is new. It signs in and has everything.
  await b.open("about"); await b.button("Sign in with Google").click(); await b.pass(); await b.page.getByText(/Saved in Google Drive on/).waitFor(); await b.open("classes"); await b.button(/One to one/).first().waitFor(); await b.open("classes/students"); await b.button(/Aisha.*20\.00 to pay/).waitFor(); assert.equal(await b.page.evaluate(() => localStorage["maktab.qaida"]), "[0,1]"); assert.equal(drive.size, 2);
  // Without internet, A takes a payment and B marks a lesson. Afterwards both phones have both.
  online = false;
  await a.button(/Aisha.*to pay/).click(); await a.button("Payments", true).click(); await a.button("Record a payment").click(); await a.page.getByLabel(/^Amount/).fill("15"); await a.button("Save payment").click(); await a.page.getByText("£5.00 to pay").waitFor();
  await b.button(/Aisha.*to pay/).click(); await b.button("Extra lesson").click(); await b.button("Save lesson").click(); await b.page.getByText(/1 of 1/).waitFor();
  await a.open("classes/students"); await a.button("Sync now").click(); await a.page.getByText(/No internet/).waitFor(); online = true;
  await b.open("classes/students"); await a.sync(); await b.sync(); await a.sync();
  for (const one of [a, b]) await one.button(/Aisha.*100% attendance, £5\.00 to pay/).waitFor();
  // Nothing new means nothing is written. An old token is replaced without asking.
  await a.sync(); await b.sync(); const before = writes; await a.sync(); await b.sync(); assert.equal(writes, before); token = "fresh"; await a.page.reload(); await a.sync(); assert.equal(drive.size, 2);
  // A change is sent by itself, and a student deleted on B goes from A too.
  await b.button(/Aisha.*to pay/).click(); await b.button("Delete student").click(); await b.pass(); await b.page.getByText("Add each student once").waitFor(); await b.page.waitForFunction(() => true); const seen = writes; for (let i = 0; i < 40 && writes === seen; i++) await b.page.waitForTimeout(250); assert.ok(writes > seen);
  await a.sync(); await a.page.getByText("Add each student once").waitFor(); await a.sync(); await b.sync(); assert.equal(await b.button(/Aisha.*to pay/).count(), 0);
  // Pages are counted only after a yes, and only the teacher's.
  assert.deepEqual(await a.page.evaluate(() => window.counted), []); await a.button("Yes", true).click(); await a.open("learn/qaida/0"); await a.open("memorise"); await a.open("classes/students"); await a.page.waitForFunction(() => window.counted.length === 2); assert.deepEqual([...new Set(await a.page.evaluate(() => window.counted))], ["students"]);
  // The copy in Google can be deleted. The phone keeps its own.
  await b.button("Stop sync on this phone").click(); await a.button("Delete the copy in Google Drive").click(); await a.pass(); await a.button("Sign in with Google").waitFor(); assert.equal(drive.size, 0); await a.open("classes"); await a.button(/One to one/).first().waitFor();
  assert.deepEqual(errors, []); console.log("PASS");
} catch (error) { console.error(errors, { writes, expired, files: drive.size }); if (shots) for (const [i, one] of browser.contexts().entries()) await one.pages()[0].screenshot({ path: `${shots}/failure${i}.png` }); throw error; } finally { await browser.close(); await server.close(); }
