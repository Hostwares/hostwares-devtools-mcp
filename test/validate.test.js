import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePublicUrl } from "../src/validate.js";

test("accepts public domains and adds https", () => {
  assert.deepEqual(normalizePublicUrl("example.com"), { ok: true, url: "https://example.com/" });
  assert.equal(normalizePublicUrl("https://shop.example.co.uk/app#x").url, "https://shop.example.co.uk/app");
  assert.equal(normalizePublicUrl("http://example.com:80/").ok, true);
});

test("refuses the user's own machine and private networks", () => {
  for (const bad of [
    "localhost", "http://localhost:3000", "127.0.0.1", "http://10.0.0.5", "http://192.168.1.1",
    "http://[::1]/", "http://2130706433/", "http://0x7f000001/", "router.local", "db.internal",
    "nas.lan", "intranet", "printer.home", "app.test", "site.localhost",
  ]) {
    assert.equal(normalizePublicUrl(bad).ok, false, bad);
  }
});

test("refuses other schemes, credentials, odd ports and junk", () => {
  for (const bad of [
    "file:///etc/passwd", "ftp://example.com", "javascript:alert(1)", "data:text/html,hi",
    "https://user:pass@example.com", "https://example.com:8080", "exa mple.com", "", "   ",
    `https://${"a".repeat(2050)}.com`, `https://${"a".repeat(64)}.com`, 42,
  ]) {
    assert.equal(normalizePublicUrl(bad).ok, false, String(bad).slice(0, 40));
  }
});
