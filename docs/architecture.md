# Architecture

This page explains how `turath-mcp` is wired together internally.
For client-facing docs (tools, integrations, deployment), see the other pages
under `docs/`.

## High-level overview

```
              ┌──────────────────────────────┐
              │   turath-sdk (npm package)   │
              │   ─ getAuthor               │
              │   ─ getBookInfo             │
              │   ─ getBookFile             │
              │   ─ getPage                 │
              │   ─ search                  │
              └──────────────┬───────────────┘
                             │
                             ▼
              ┌──────────────────────────────┐
              │    src/turath-client.ts      │
              │  typed wrapper + URL builder │
              │  + TURATH_* env config       │
              └──────────────┬───────────────┘
                             │ cache
                   ┌────────────────────┐
                   │ src/turath-cache.ts│
                   │ memory + optional  │
                   │ disk (TURATH_*_DIR)│
                   └────────────────────┘
                             │
                             ▼
        ┌────────────────────────────────────────────┐
        │           src/create-server.ts             │
        │  new McpServer({ name, version }) +        │
        │  registerTools(server)                     │
        └────────┬──────────────────────┬────────────┘
                 │                      │
                 ▼                      ▼
   ┌────────────────────┐   ┌──────────────────────┐
   │   src/stdio.ts     │   │     src/http.ts      │
   │  StdioServerTrans… │   │  StreamableHTTP…     │
   │                    │   │  + hardening         │
   └────────────────────┘   └──────────────────────┘
```

Every tool reaches the external turath.io API through the shared typed client:

```
   src/tools/get-author.ts      ──┐
   src/tools/get-book-info.ts   ──┤
   src/tools/get-book-file.ts   ──┼──>  src/turath-client.ts  ──>  api.turath.io
   src/tools/get-page.ts        ──┤         (typed endpoints)     files.turath.io
   src/tools/search.ts          ──┘         ▲
                                            │ cache
                                  src/turath-cache.ts
                                  (memory + optional TURATH_CACHE_DIR disk layer)
```

## Transport selection

`src/server.ts` picks the transport at startup, in this order of precedence:

1. CLI flags `--http` / `--stdio`
2. CLI flag `--transport=http|stdio`
3. Environment variable `TRANSPORT` (default `stdio`)

Then it dispatches to either `runStdio()` or `runHttp(opts)`. Both call
`createServer()` from `create-server.ts`, which:

1. Constructs a fresh `McpServer({ name: 'turath-mcp', version: VERSION })`.
2. Calls `registerTools(server)`, which registers all 5 tools in alphabetical
   order for a stable `tools/list` output.

Because both transports share the same `createServer()` + `registerTools()`
path, the advertised tool surface is identical regardless of transport.

## API client and cache

`src/turath-client.ts` is a thin wrapper around `turath-sdk`. It centralizes:

- **URL builders** — `authorUrl`, `bookInfoUrl`, `bookFileUrl`, `pageUrl`,
  `searchUrl` construct the exact turath.io URL used for each call, so every
  response can be attributed with `source: { provider: 'turath', url }`.
- **Caching** — `fetchAuthor`, `fetchBookInfo`, `fetchBookFile`, and
  `fetchPage` route through the `TurathCache` via `getOrSet`. `search` is
  intentionally uncached (dynamic results).
- **Author fallback** — the published `turath-sdk@1.1.0` `getAuthor` helper
  reads an `info` field that the `/author` endpoint does not return, so it
  always throws for valid authors. `fetchAuthor` tries the SDK first and, on
  failure, reads the endpoint directly and normalizes `biography` into the
  SDK's documented `{ info }` shape.

Every request flows through `src/turath-cache.ts` (`getOrSet`):

| Layer | When used | Notes |
| --- | --- | --- |
| In-memory `Map` | always | Shared across HTTP sessions; capped at `TURATH_CACHE_MAX_ENTRIES` (oldest evicted first). |
| On-disk (`TURATH_CACHE_DIR`) | when set | SHA-1-keyed JSON files that survive restarts, so a long-running server keeps serving cached books and pages even if the upstream is down. Point it at a mounted volume (e.g. rclone/FUSE Garage S3) for durable caching. |

Concurrent callers with the same key share one in-flight fetch (a `pending`
map), so popular books and pages never hammer the upstream in parallel.

### Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `TRANSPORT` | `stdio` | Transport to run: `stdio` or `http`. |
| `PORT` | `4000` | HTTP listen port. |
| `HOST` | `0.0.0.0` | HTTP listen host. |
| `MCP_ALLOWED_HOSTS` | _(unset)_ | Comma-separated `Host` header allow-list. Unset = allow all. |
| `MCP_SESSION_TTL_MS` | `300000` | HTTP session TTL (5 minutes). |
| `MCP_MAX_SESSIONS` | `500` | Max concurrent HTTP sessions. |
| `MCP_MAX_BODY_BYTES` | `1048576` | Max request body size (1 MiB). |
| `MCP_RATE_LIMIT_PER_MINUTE` | `60` | Per-IP rate limit. |
| `TURATH_CACHE_TTL_MS` | `2592000000` (30 d) | Cache entry lifetime; book text is static. |
| `TURATH_CACHE_DIR` | _(unset)_ | Optional persistent cache directory. |
| `TURATH_CACHE_MAX_ENTRIES` | `5000` | In-memory cache cap. |

`/health` reports `turathCache: { memoryEntries, diskEntries, hits, misses }`
alongside `status` / `version` / `sessions`.

## HTTP transport

`src/http.ts` implements a hardened Streamable HTTP transport on top of
Node's built-in `http.createServer`. The same `McpServer` factory is used,
but each session gets its own `StreamableHTTPServerTransport` with a UUID
session id. Sessions are tracked in a `Map<sessionId, Session>`.

### Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/` | Initialize new sessions and send JSON-RPC requests |
| `GET` | `/` | Server-sent events for streaming responses |
| `DELETE` | `/` | Close a session |
| `GET` | `/health` | `{"status":"ok","version":"…","sessions":N,"turathCache":{…}}` |
| `OPTIONS` | `*` | CORS preflight |

### Hardening

| Control | Variable | Default | Notes |
| --- | --- | --- | --- |
| Host allow-list | `MCP_ALLOWED_HOSTS` | _(unset)_ | Comma-separated `Host` header values. Unset = allow all. |
| Request body cap | `MCP_MAX_BODY_BYTES` | `1048576` | 1 MiB. |
| Per-IP rate limit | `MCP_RATE_LIMIT_PER_MINUTE` | `60` | Token bucket, 60-second window. |
| Session TTL | `MCP_SESSION_TTL_MS` | `300000` | 5 minutes. Reaper runs every 60 s. |
| Max sessions | `MCP_MAX_SESSIONS` | `500` | Returns 503 when exceeded. |
| CORS | _baked in_ | `*` | Open CORS for browser-based clients. |

`uncaughtException` and `unhandledRejection` are logged to stderr but do not
crash the process. Graceful shutdown on `SIGTERM` / `SIGINT` with a 10-second
hard-exit timer.

## stdio transport

`src/stdio.ts` connects a single `McpServer` to `StdioServerTransport`. The
server is `connect()`-ed immediately so clients can `initialize` and
`tools/list` without any warm-up. There is no local dataset to preload — all
lookups are remote calls made on demand.

## Docker

`Dockerfile` is a two-stage build:

- **Build stage** (`node:22-alpine`): `yarn install --frozen-lockfile`,
  copies `tsconfig.json` and `src/`, runs `yarn build`.
- **Runtime stage** (`node:22-alpine`): installs production deps only, copies
  the compiled `dist/`, runs as the unprivileged `node` user.

Default env: `TRANSPORT=http HOST=0.0.0.0 PORT=4000`. A `HEALTHCHECK` hits
`http://127.0.0.1:${PORT}/health` every 30 seconds (15 s start period,
3 retries).

`docker-compose.yml` adds a `mem_limit: 256m`, binds
`127.0.0.1:${PORT:-9000}:${PORT:-9000}`, and reads the same env file
(typically `.env`).
