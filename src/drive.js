// The app's own hidden folder in the user's Google Drive. IlmMaktab can see nothing else there, and nobody else sees the folder.
import { registerPlugin } from "@capacitor/core";

const Google = registerPlugin("GoogleDrive"), files = "https://www.googleapis.com/drive/v3/files", upload = "https://www.googleapis.com/upload/drive/v3/files";
/** An access token. Only with `ask` may Google open its sign-in page. */
export const signIn = async (ask, account, expired) => (await Google.token({ ask, account: account || "", expired: expired || "" })).token;

async function call(token, url, options = {}) {
  let answer;
  try { answer = await fetch(url, { ...options, headers: { ...options.headers, Authorization: "Bearer " + token }, signal: AbortSignal.timeout(30000) }); } catch { throw new Error("offline"); }
  if (answer.ok) return answer;
  const why = await answer.text().catch(() => "");
  throw new Error(answer.status === 401 ? "expired" : /storageQuotaExceeded/.test(why) ? "full" : answer.status === 403 && /insufficient|scope/i.test(why) ? "signin" : "google " + answer.status);
}
export const accountOf = async (token) => (await (await call(token, "https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)")).json()).user.emailAddress;
export async function listFiles(token) {
  const list = [];
  let page = "";
  do {
    const answer = await (await call(token, `${files}?spaces=appDataFolder&pageSize=100&fields=nextPageToken,files(id,name,modifiedTime)${page && "&pageToken=" + encodeURIComponent(page)}`)).json();
    list.push(...answer.files); page = answer.nextPageToken || "";
  } while (page);
  return list;
}
export const readFile = async (token, id) => (await call(token, `${files}/${encodeURIComponent(id)}?alt=media`)).text();
export const removeFile = (token, id) => call(token, `${files}/${encodeURIComponent(id)}`, { method: "DELETE" });
export async function writeFile(token, id, name, text) {
  if (id) return call(token, `${upload}/${encodeURIComponent(id)}?uploadType=media`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: text });
  const edge = "maktab" + crypto.randomUUID();
  return call(token, upload + "?uploadType=multipart", { method: "POST", headers: { "Content-Type": "multipart/related; boundary=" + edge }, body: `--${edge}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: ["appDataFolder"] })}\r\n--${edge}\r\nContent-Type: application/json\r\n\r\n${text}\r\n--${edge}--` });
}
