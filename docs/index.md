# Turath MCP

[![npm version](https://img.shields.io/npm/v/turath-mcp.svg)](https://www.npmjs.com/package/turath-mcp)
[![turath-sdk](https://img.shields.io/npm/v/turath-sdk.svg?label=powered%20by&color=blue)](https://www.npmjs.com/package/turath-sdk)
[![license](https://img.shields.io/npm/l/turath-mcp.svg)](LICENSE)

An [MCP](https://modelcontextprotocol.io) (Model Context Protocol) server that
gives AI clients fast, accurate access to the books and resources of
[turath.io](https://turath.io) — author biographies, book metadata and indexes,
parsed pages, full book dumps, and catalog search. All reads go through the
[turath-sdk](https://www.npmjs.com/package/turath-sdk) package and are
attributed with a `source` block so answers can be traced to the exact
turath.io endpoint that produced them.

The server exposes its full tool surface over both **stdio** (for local AI
clients) and **MCP Streamable HTTP** (for remote/hosted clients).

## What can the server do?

Five tools, all read-only and all backed by the external turath.io API
(annotated `openWorldHint: true`):

| Tool | Purpose |
| --- | --- |
| `get_author` | Fetch the biography metadata for an author by numeric ID. |
| `get_book_info` | Fetch high-level book metadata and structural indexes by book ID. |
| `get_book_file` | Retrieve the full JSON dump for a book (indexes + all pages). |
| `get_page` | Load one parsed page (text + attribution metadata) by book ID and page number. |
| `search` | Search the catalog with optional author, book, category, page, precision, and sort filters. |

Every response carries a `source: { provider: 'turath', url }` block for
attribution, and responses are cached for 30 days in memory (and on disk when
`TURATH_CACHE_DIR` is set) so repeat lookups are fast and offline-friendly.

Full reference with schemas and examples: [tools.md](tools.md).

## Quick start (stdio)

```bash
npx -y turath-mcp
```

This runs the server over stdio. Use it with Claude Desktop, Cursor, or any
other MCP client that supports the stdio transport.

## Quick start (HTTP)

```bash
npx -y turath-mcp --http
# → "Turath MCP HTTP server listening on http://0.0.0.0:4000/"
```

Point any MCP client at `http://localhost:4000/`. The HTTP server also exposes
`GET /health`:

```json
{ "status": "ok", "version": "1.0.0", "sessions": 0, "turathCache": { "memoryEntries": 0, "diskEntries": 0, "hits": 0, "misses": 0 } }
```

## Documentation

- [Tools reference](tools.md) — every tool, its schema, response shape, and a live example.
- [Integrations](integrations.md) — Claude Desktop, Claude Web, ChatGPT, Cursor, VS Code, and others.
- [Architecture](architecture.md) — internals: transports, API client, caching, HTTP hardening, Docker.
- [Development](development.md) — build, test, lint, add a new tool, deploy.
