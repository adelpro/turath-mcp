# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-08-12

### Added

- **Five MCP tools** that read from the external [turath.io](https://turath.io)
  API via the [`turath-sdk`](https://www.npmjs.com/package/turath-sdk) package,
  all annotated `openWorldHint: true`:
  - `get_author` — fetch the biography metadata for an author by numeric ID.
  - `get_book_info` — high-level book metadata and structural indexes (headings, page map, volume bounds).
  - `get_book_file` — the full JSON dump for a book (metadata, indexes, all rendered pages).
  - `get_page` — one parsed page (text + attribution metadata) by book ID and page number.
  - `search` — catalog search with optional author, book, category, page, precision, and sort filters.
- `src/turath-client.ts` — typed wrapper around `turath-sdk` with URL builders
  for attribution, env-tunable cache config (`TURATH_CACHE_TTL_MS`,
  `TURATH_CACHE_DIR`, `TURATH_CACHE_MAX_ENTRIES`), and a documented fallback
  for the upstream `getAuthor` bug (the published SDK reads a nonexistent
  `info` field; we normalize `biography` into the documented `{ info }` shape).
- `src/turath-cache.ts` — TTL cache (default 30 days) with an in-memory layer
  and an optional on-disk layer (`TURATH_CACHE_DIR`), plus in-flight
  de-duplication so concurrent callers share one upstream fetch.
- Every response carries a `source: { provider: 'turath', url }` block for
  attribution. Missing resources return tool errors with the SDK's messages.
- `GET /health` reports `turathCache: { memoryEntries, diskEntries, hits, misses }`.
- Dual transport: **stdio** (`npx -y turath-mcp`) and **Streamable HTTP**
  (`--http` / `TRANSPORT=http`), hardened with host allow-list, per-IP rate
  limit, body cap, session reaper, CORS, and graceful shutdown.
- `server.json`, `mcp.json`, `smithery.yaml`, multi-stage `Dockerfile`,
  `docker-compose.yml`, `scripts/` (test, test-http, check-versions,
  check-submission), and the `docs/` folder.

### Notes

- `get_book_file` depends on the turath.io static file CDN
  (`files.turath.io/books/{id}.json`). When the file is unavailable, the tool
  returns the SDK's `Book {id} not found` error.
