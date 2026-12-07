import { test } from "node:test";
import assert from "node:assert/strict";
import { getJson, BASE_URL } from "../src/http.js";

function fakeFetch(body, status = 200) {
  const calls = [];
  const impl = async (url, opts) => {
    calls.push({ url: String(url), opts });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  };
  return { impl, calls };
}

test("only ever calls hostwares.com, never follows redirects, encodes user input", async () => {
  const f = fakeFetch({ ok: 1 });
  await getJson("/api/tools/key-scan", { url: "https://evil.example/?a=1&b=2#x" }, { fetchImpl: f.impl });
  const u = new URL(f.calls[0].url);
  assert.equal(u.origin, BASE_URL);
  assert.equal(u.pathname, "/api/tools/key-scan");
  assert.equal(u.searchParams.get("url"), "https://evil.example/?a=1&b=2#x");
  assert.equal([...u.searchParams.keys()].length, 1);
  assert.equal(f.calls[0].opts.redirect, "error");
  assert.ok(f.calls[0].opts.signal);
});

test("refuses paths that could change the host", async () => {
  const f = fakeFetch({});
  await assert.rejects(getJson("//evil.example/x", {}, { fetchImpl: f.impl }));
  await assert.rejects(getJson("https://evil.example/x", {}, { fetchImpl: f.impl }));
  assert.equal(f.calls.length, 0);
});

test("refuses answers over 1 MB and non-JSON answers", async () => {
  await assert.rejects(getJson("/x", {}, { fetchImpl: fakeFetch("a".repeat(1_100_000)).impl }), /larger than expected/);
  await assert.rejects(getJson("/x", {}, { fetchImpl: fakeFetch("<html>").impl }), /no readable data/);
});
