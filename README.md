# Hostwares DevTools MCP

A small, free, **read-only** [MCP](https://modelcontextprotocol.io) server for Claude, Cursor, VS Code, Windsurf and any other MCP client. You don't need an account or an API key.

| Tool | What it does |
|---|---|
| `scan_exposed_keys` | Checks a public website for API keys that leaked into its front end: page HTML, JavaScript bundles, source maps, headers, `/.env` and `/.git/config`. It finds OpenAI, Anthropic, Gemini, Stripe secret, Supabase `service_role`, AWS and more. You get back a grade and the kind of key found. Keys are always masked and never stored. |
| `hostwares_prices` | Live monthly prices from [Hostwares](https://hostwares.com) for website hosting, managed databases (PostgreSQL, MySQL, MariaDB, MongoDB, Redis), dedicated self-hosted Supabase and full-root Cloud Instances, with CPU, RAM and disk for each pack. |

## Install

Claude Code:

```bash
claude mcp add hostwares-devtools -- npx -y github:Hostwares/hostwares-devtools-mcp
```

Claude Desktop, Cursor, Windsurf, VS Code (`mcpServers` config):

```json
{
  "mcpServers": {
    "hostwares-devtools": { "command": "npx", "args": ["-y", "github:Hostwares/hostwares-devtools-mcp"] }
  }
}
```

Requires Node.js 20 or newer. npx installs it straight from this repository; there is no separate build step.

## Try it

- "Check example.com for exposed API keys."
- "Is my Supabase service_role key visible on my-app.com?"
- "What does a managed Redis or Postgres database cost on Hostwares?"

## Limits

- `scan_exposed_keys`: 1 new scan per day per IP address. A result from the last 6 hours is reused for free. Hostwares customers get 5 scans a day. You can also run it in the browser at [hostwares.com/tools/api-key-scanner](https://hostwares.com/tools/api-key-scanner).
- Only scan websites you own or are allowed to test.

## Security

- **Read-only.** No tool creates, changes or deletes anything.
- **One fixed host.** The server only talks to `https://hostwares.com` over HTTPS. Redirects are refused, every request has a timeout, and answers over 1 MB are rejected. No setting or environment variable can point it at another host.
- **Your machine stays private.** The scanner accepts only public domain names. Refused: `localhost`, IP addresses, private network names (`.local`, `.internal`, `.lan` and similar), non-standard ports, and URLs with embedded usernames or passwords. The scan itself runs on Hostwares' servers, never on your machine.
- **No secrets.** There are no API keys, tokens or telemetry in this package.
- **Small and auditable.** About 200 lines of plain JavaScript with no build step. Two runtime dependencies (`@modelcontextprotocol/sdk`, `zod`) at exact versions, locked in `package-lock.json`.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## About Hostwares

[Hostwares](https://hostwares.com) runs each app on its own isolated server for a flat monthly price. It offers website hosting, managed databases, dedicated self-hosted Supabase and full-root Cloud Instances. Everything is managed by HW, an AI DevOps agent, and also by any AI agent through the [Hostwares MCP server](https://hostwares.com/mcp).

## License

MIT © Hostwares LLC
