# Integrations

This server works with any MCP-compatible client — Claude, ChatGPT, Cursor, VS
Code, and others — over stdio or Streamable HTTP. Each section below shows a
copy-pasteable config snippet for that client.

If your client is missing here, the server follows the standard MCP wire
protocol; just point it at the right transport and it will work.

## Table of contents

- [Claude Desktop](#claude-desktop)
- [Claude Web (claude.ai)](#claude-web)
- [ChatGPT (developer mode)](#chatgpt-developer-mode)
- [Cursor](#cursor)
- [VS Code (GitHub Copilot Chat)](#vs-code)
- [Other MCP-compatible clients](#other-mcp-compatible-clients)
- [Self-hosting with Docker](#self-hosting-with-docker)

---

## Claude Desktop

Claude Desktop supports both transports. Edit the config file at:

| OS | Path |
| --- | --- |
| macOS | `~/Library/Application Support/Claude/claude_desktop_config.json` |
| Windows | `%APPDATA%\Claude\claude_desktop_config.json` |
| Linux | `~/.config/Claude/claude_desktop_config.json` |

### Option A — local stdio (recommended)

```json
{
  "mcpServers": {
    "turath": {
      "command": "npx",
      "args": ["-y", "turath-mcp"]
    }
  }
}
```

This spawns the server as a child process via `npx`.

### Option B — local HTTP

```json
{
  "mcpServers": {
    "turath": {
      "url": "http://localhost:4000/"
    }
  }
}
```

Run the server first with `npx -y turath-mcp --http` (or
`TRANSPORT=http npx -y turath-mcp`).

Restart Claude Desktop after editing the config and the tools will appear in
the tool picker.

---

## Claude Web

[claude.ai](https://claude.ai) supports MCP connectors for Pro / Team /
Enterprise plans.

1. Open **Settings → Connectors → Add custom connector**.
2. Enter a publicly reachable URL for your hosted instance (see
   [Self-hosting with Docker](#self-hosting-with-docker)).
3. Save. The connector appears as **Turath MCP** in the tool picker.

If your plan does not show the "Add custom connector" option, use Claude
Desktop (see above) or a different MCP-compatible client.

---

## ChatGPT (developer mode)

ChatGPT's developer mode supports MCP servers. The submission checklist has
four hard requirements; all of them are satisfied by this server:

1. **Public HTTPS URL** — point it at your hosted instance (see
   [Self-hosting with Docker](#self-hosting-with-docker)). For local
   evaluation, run `yarn dev:http` and expose it through a tunnel.
2. **Tool descriptions under 300 characters** — every tool's `description` is
   concise and free of system-prompt directive words. See [tools.md](tools.md)
   for the exact strings.
3. **Explicit tool annotations** — every tool declares `readOnlyHint: true`,
   `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: true`
   (all tools contact the external turath.io service).
4. **No localhost / temporary tunnels for production submissions** — host it
   on a stable domain before submitting.

### Pre-submission check

Run the linter before submitting:

```bash
yarn build
yarn check:submission
```

The script spawns the server, lists all tools, and verifies every description
length, forbidden word, and annotation.

### Submit

1. Open the ChatGPT developer submission form.
2. Provide your public URL.
3. Upload the `server.json` manifest from this repo.
4. Approve the listed tools.

---

## Cursor

Cursor reads MCP servers from `~/.cursor/mcp.json` (or `.cursor/mcp.json` in
the project).

```json
{
  "mcpServers": {
    "turath": {
      "command": "npx",
      "args": ["-y", "turath-mcp"]
    }
  }
}
```

HTTP also works:

```json
{
  "mcpServers": {
    "turath": {
      "url": "http://localhost:4000/"
    }
  }
}
```

---

## VS Code

VS Code (with GitHub Copilot Chat) reads MCP servers from `.vscode/mcp.json`
in the workspace, or from `settings.json` for user-wide.

```json
{
  "servers": {
    "turath": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "turath-mcp"]
    }
  }
}
```

For an HTTP setup, omit `command` + `args` and supply `type: "http"` + `url`:

```json
{
  "servers": {
    "turath": {
      "type": "http",
      "url": "http://localhost:4000/"
    }
  }
}
```

---

## Other MCP-compatible clients

The server follows the standard MCP wire protocol (`2024-11-05`) over either
stdio or Streamable HTTP. Any client that supports one of those transports
will work.

| Client | Transport | Config |
| --- | --- | --- |
| **Cline** (VS Code) | stdio | `command: "npx"`, `args: ["-y", "turath-mcp"]` |
| **Continue** (VS Code / JetBrains) | stdio | same as Cline |
| **Roo Code** | stdio | same as Cline |
| **Zed** | stdio | `npx -y turath-mcp` |
| **MCP Inspector** | HTTP / stdio | `npx @modelcontextprotocol/inspector` (stdio) or `--url http://localhost:4000/` |
| **Any MCP client** | HTTP | `url: "http://localhost:4000/"` |

---

## Self-hosting with Docker

The repo includes a hardened multi-stage `Dockerfile` and `docker-compose.yml`
for hosting the server yourself (e.g. for a private deployment, or to expose
it on your own domain).

```bash
# from the repo root
docker compose up --build
# → "Turath MCP HTTP server listening on http://0.0.0.0:4000/"
```

By default the container binds to `127.0.0.1:4000`. To expose it on a public
URL, edit `docker-compose.yml` to bind `0.0.0.0:4000` and set
`MCP_ALLOWED_HOSTS=your.domain.example`. See [architecture.md](architecture.md)
for the full deployment guide.
