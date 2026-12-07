/**
 * Input checks. Everything an AI client sends is untrusted: we accept only a public
 * website address and refuse anything that points at the user's own machine or network.
 */

const MAX_URL_LENGTH = 2048;
const BLOCKED_SUFFIXES = [".localhost", ".local", ".internal", ".lan", ".home", ".corp", ".intranet", ".test", ".invalid", ".example"];

function isIpLiteral(host) {
  if (host.startsWith("[") || host.includes(":")) return true; // IPv6
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true; // dotted IPv4
  if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) return true; // decimal / hex IPv4 forms
  return false;
}

/**
 * Turn "example.com" or "https://example.com/page" into a normalized public https/http URL.
 * Returns { ok: true, url } or { ok: false, error }.
 */
export function normalizePublicUrl(input) {
  if (typeof input !== "string") return { ok: false, error: "url must be a string" };
  const raw = input.trim();
  if (!raw) return { ok: false, error: "url is empty" };
  if (raw.length > MAX_URL_LENGTH) return { ok: false, error: "url is too long" };
  if (/[\u0000-\u001f\u007f\s]/.test(raw)) return { ok: false, error: "url contains spaces or control characters" };

  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  let u;
  try {
    u = new URL(withScheme);
  } catch {
    return { ok: false, error: "not a valid web address" };
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return { ok: false, error: "only http and https addresses are allowed" };
  if (u.username || u.password) return { ok: false, error: "addresses with a username or password are not allowed" };
  if (u.port && u.port !== "80" && u.port !== "443") return { ok: false, error: "only the standard web ports are allowed" };

  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (isIpLiteral(host)) return { ok: false, error: "use a domain name, not an IP address" };
  if (!host.includes(".")) return { ok: false, error: "use a full public domain such as example.com" };
  if (host === "localhost" || BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) {
    return { ok: false, error: "local and private network names are not allowed" };
  }
  if (host.length > 253 || host.split(".").some((label) => label.length === 0 || label.length > 63)) {
    return { ok: false, error: "not a valid domain name" };
  }

  u.hash = "";
  return { ok: true, url: u.toString() };
}
