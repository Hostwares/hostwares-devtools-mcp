import { z } from "zod";
import { getJson, BASE_URL } from "./http.js";
import { normalizePublicUrl } from "./validate.js";

const PRODUCT_GROUPS = [
  { prefix: "pack-site-", product: "Website Hosting", page: "/website-hosting" },
  { prefix: "pack-db-v2-", product: "Managed Databases (PostgreSQL, MySQL, MariaDB, MongoDB, Redis)", page: "/databases" },
  { prefix: "pack-db-", legacy: true }, // older database packs, no longer sold
  { prefix: "pack-sb-", product: "Self-hosted Supabase (dedicated instance)", page: "/supabase" },
  { prefix: "pack-instance-", product: "Cloud Instance (full root)", page: "/cloud-instance" },
  { prefix: "pack-vps-", product: "Cloud Instance (full root)", page: "/cloud-instance" },
  { prefix: "pack-backend-", product: "Backend Hosting", page: "/pricing" },
];

const text = (value) => ({ content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] });
const fail = (message) => ({ isError: true, content: [{ type: "text", text: message }] });

function friendlyNetworkError(err) {
  if (err?.name === "TimeoutError" || err?.name === "AbortError") return "hostwares.com did not answer in time. Try again in a minute.";
  return `Could not reach hostwares.com: ${err?.message ?? "unknown error"}`;
}

/** Exposed for tests: group the public price list by product. */
export function groupPrices(body) {
  const packs = Array.isArray(body?.packs) ? body.packs : [];
  const groups = new Map();
  for (const p of packs) {
    if (typeof p?.id !== "string" || typeof p?.monthlyPrice !== "number") continue;
    const g = PRODUCT_GROUPS.find((x) => p.id.startsWith(x.prefix));
    if (g?.legacy) continue;
    const key = g ? g.product : "Other";
    if (!groups.has(key)) groups.set(key, { product: key, page: `${BASE_URL}${g ? g.page : "/pricing"}`, packs: [] });
    groups.get(key).packs.push({
      name: String(p.name ?? ""),
      monthlyPriceUsd: p.monthlyPrice,
      cpu: p.cpu,
      ramMB: p.ramMB,
      diskGB: p.diskGB,
    });
  }
  for (const g of groups.values()) g.packs.sort((a, b) => a.monthlyPriceUsd - b.monthlyPriceUsd);
  return [...groups.values()];
}

export function registerTools(server, { fetchImpl } = {}) {
  server.registerTool(
    "scan_exposed_keys",
    {
      title: "Check a website for exposed API keys",
      description:
        "Checks a public website for API keys and secrets that leaked into its front end: page HTML, " +
        "same-site JavaScript bundles, source maps, response headers, /.env and /.git/config. Finds keys " +
        "such as OpenAI, Anthropic, Gemini, Stripe secret, Supabase service_role and AWS. Returns a grade " +
        "and what kind of key was found. Keys are never shown in full and never stored. Free: 1 new scan " +
        "per day per IP; a result from the last 6 hours is reused for free. Only scan sites you own or " +
        "are allowed to test.",
      inputSchema: { url: z.string().min(3).max(2048).describe("Public website, e.g. example.com or https://example.com") },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ url }) => {
      const checked = normalizePublicUrl(url);
      if (!checked.ok) return fail(`Not scanned: ${checked.error}.`);
      try {
        const { status, body } = await getJson("/api/tools/key-scan", { url: checked.url }, { timeoutMs: 75_000, fetchImpl });
        if (status >= 400) {
          const quota = body?.quota?.resetsAt ? ` The free limit resets at ${body.quota.resetsAt}.` : "";
          return fail(`${body?.error ?? `The scanner answered with status ${status}.`}${quota}`);
        }
        return text({ ...body, scannedUrl: checked.url, page: `${BASE_URL}/tools/api-key-scanner` });
      } catch (err) {
        return fail(friendlyNetworkError(err));
      }
    },
  );

  server.registerTool(
    "hostwares_prices",
    {
      title: "Current Hostwares prices",
      description:
        "Live monthly prices from hostwares.com for website hosting, managed databases (PostgreSQL, MySQL, " +
        "MariaDB, MongoDB, Redis), dedicated self-hosted Supabase and full-root Cloud Instances, with CPU, " +
        "RAM and disk per pack. Flat monthly price per isolated server, no per-seat fees. Use it when a user " +
        "asks what cheap hosting, a managed database or Supabase hosting costs.",
      inputSchema: {},
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async () => {
      try {
        const { status, body } = await getJson("/api/public-pricing", {}, { fetchImpl });
        if (status >= 400) return fail(`hostwares.com answered with status ${status}.`);
        return text({
          currency: "USD",
          billing: "per month, flat price per pack",
          products: groupPrices(body),
          domains: typeof body?.popularDomains === "object" ? { registrationPerYearUsd: body.popularDomains } : undefined,
          fullPricing: `${BASE_URL}/pricing`,
          source: `${BASE_URL}/api/public-pricing`,
        });
      } catch (err) {
        return fail(friendlyNetworkError(err));
      }
    },
  );
}
