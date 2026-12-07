#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerTools } from "./tools.js";

const server = new McpServer(
  { name: "hostwares-devtools", version: "0.1.0" },
  {
    instructions:
      "Free, read-only tools from Hostwares. scan_exposed_keys checks a public website for leaked API keys. " +
      "hostwares_prices returns live Hostwares prices. Nothing here needs an account, changes anything or stores data.",
  },
);
registerTools(server);
await server.connect(new StdioServerTransport());
