import { test } from "node:test";
import assert from "node:assert/strict";
import { registerTools, groupPrices } from "../src/tools.js";

function setup(responder) {
  const tools = {};
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(String(url));
    const { status = 200, body } = responder(String(url));
    return new Response(JSON.stringify(body), { status });
  };
  registerTools({ registerTool: (name, meta, handler) => { tools[name] = { meta, handler }; } }, { fetchImpl });
  return { tools, calls };
}

test("exactly two tools, both marked read-only and non-destructive", () => {
  const { tools } = setup(() => ({ body: {} }));
  assert.deepEqual(Object.keys(tools).sort(), ["hostwares_prices", "scan_exposed_keys"]);
  for (const t of Object.values(tools)) {
    assert.equal(t.meta.annotations.readOnlyHint, true);
    assert.equal(t.meta.annotations.destructiveHint, false);
  }
});

test("scan refuses a private address without any network call", async () => {
  const { tools, calls } = setup(() => ({ body: {} }));
  const r = await tools.scan_exposed_keys.handler({ url: "http://192.168.0.1" });
  assert.equal(r.isError, true);
  assert.equal(calls.length, 0);
});

test("scan passes the server's limit message through", async () => {
  const { tools } = setup(() => ({ status: 429, body: { error: "Daily limit reached.", quota: { resetsAt: "2026-12-09T00:00:00Z" } } }));
  const r = await tools.scan_exposed_keys.handler({ url: "example.com" });
  assert.equal(r.isError, true);
  assert.match(r.content[0].text, /Daily limit reached\..*2026-12-09/);
});

test("prices are grouped by product and sorted", () => {
  const g = groupPrices({ packs: [
    { id: "pack-db-v2-pro", name: "Pro", monthlyPrice: 10 },
    { id: "pack-site-starter", name: "Starter", monthlyPrice: 1 },
    { id: "pack-db-v2-starter", name: "Starter", monthlyPrice: 2 },
    { id: "weird", name: "X", monthlyPrice: 3 },
    { id: "pack-db-core", name: "Core (old)", monthlyPrice: 10 },
    { id: "bad" },
  ] });
  const db = g.find((x) => x.product.startsWith("Managed Databases"));
  assert.deepEqual(db.packs.map((p) => p.monthlyPriceUsd), [2, 10]);
  assert.ok(!g.some((x) => x.packs.some((p) => p.name === "Core (old)")), "old packs are left out");
  assert.ok(g.find((x) => x.product === "Website Hosting"));
  assert.ok(g.find((x) => x.product === "Other"));
  assert.deepEqual(groupPrices(null), []);
});
