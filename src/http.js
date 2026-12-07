/**
 * The only network code in this package. It talks to one fixed host (hostwares.com) over
 * HTTPS, never follows redirects, gives up after a timeout and refuses oversized answers.
 * Nothing is read from the environment, so no configuration can point it anywhere else.
 */

export const BASE_URL = "https://hostwares.com";
const MAX_BYTES = 1_000_000;
const USER_AGENT = "hostwares-devtools-mcp/0.1.0";

async function readCapped(res) {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      throw new Error("The answer from hostwares.com was larger than expected.");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
}

/**
 * GET a path on hostwares.com. `path` is always a constant from this package; user input
 * only ever goes into `query`, which URLSearchParams encodes.
 */
export async function getJson(path, query = {}, { timeoutMs = 20_000, fetchImpl = fetch } = {}) {
  if (!path.startsWith("/") || path.startsWith("//")) throw new Error("internal: bad path");
  const url = new URL(path, BASE_URL);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));
  if (url.origin !== BASE_URL) throw new Error("internal: wrong host");

  const res = await fetchImpl(url, {
    method: "GET",
    redirect: "error",
    signal: AbortSignal.timeout(timeoutMs),
    headers: { accept: "application/json", "user-agent": USER_AGENT },
  });
  const text = await readCapped(res);
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Error(`hostwares.com answered with status ${res.status} and no readable data.`);
  }
  return { status: res.status, body };
}
