# Development

Everything you need to build, test, lint, and deploy `turath-mcp`.

## Prerequisites

- Node.js 22+ (required by `turath-sdk`; Dockerfile uses `node:22-alpine`)
- npm, pnpm, or yarn (project is `yarn@1.22.22` per `packageManager`)

## Install

```bash
yarn install
# or: npm install / pnpm install
```

## Build

```bash
yarn build
```

This runs `rimraf dist` and `tsc`. The output is committed to `dist/`.

## Local dev

```bash
# stdio transport (talks to a local MCP client like Claude Desktop)
yarn dev

# HTTP transport on http://localhost:4000/
yarn dev:http
```

The HTTP dev server is also reachable for ad-hoc testing with `curl`:

```bash
curl -sS http://localhost:4000/health
# → {"status":"ok","version":"1.0.0","sessions":0,"turathCache":{"memoryEntries":0,"diskEntries":0,"hits":0,"misses":0}}
```

## Test

```bash
yarn test
```

This runs `pretest` (version-consistency check via `scripts/check-versions.js`),
then `test:stdio` and `test:http`. Both scripts:

- spawn the compiled `dist/server.js`
- open a real MCP client (stdio or Streamable HTTP)
- call `tools/list` and assert that all 5 required tools are registered
- call each tool with a happy-path argument (against the live turath.io API)
- assert that annotations are present (`openWorldHint: true` for every tool)
- close the session and verify the server cleans up

The suites call the tools against the live `api.turath.io`, so they require
network access. `get_book_file` depends on the `files.turath.io` file CDN; the
test accepts either a well-formed book payload or the SDK's "not found" error.

You can run the stdio or HTTP suite on its own:

```bash
yarn test:stdio
yarn test:http
```

## Lint

```bash
yarn lint
yarn lint:fix
```

## Submission check

Before publishing or submitting to the ChatGPT developer mode, run:

```bash
yarn build
yarn check:submission
```

This lints the server: spawns `dist/server.js`, calls `tools/list`, and
verifies every tool satisfies the submission requirements (description length,
forbidden words, annotations).

## Adding a new tool

The tool surface is structured one file per tool under `src/tools/`. To add a
new tool:

1. **Create `src/tools/<name>.ts`** with this shape:

   ```ts
   import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
   import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
   import { z } from 'zod';
   import { someFetch, someUrl } from '../turath-client.js';
   import { EXTERNAL_READ_ONLY_ANNOTATIONS, handleCaughtError, turathOk } from './_shared.js';

   export function register<Name>(server: McpServer): void {
     server.registerTool(
       '<name>',
       {
         title: '<Human title>',
         description: '<≤299 chars, no MUST/ALWAYS/NEVER/REQUIRED/SHALL words>',
         inputSchema: z.object({ /* your Zod schema */ }),
         annotations: EXTERNAL_READ_ONLY_ANNOTATIONS,
       },
       async (args): Promise<CallToolResult> => {
         try {
           const data = await someFetch(args.id);
           return turathOk(someUrl(args.id), data);
         } catch (error) {
           return handleCaughtError(error);
         }
       },
     );
   }
   ```

   Add any new SDK wrapper (typed fetch + URL builder + cache key) in
   `src/turath-client.ts`. All tools are remote lookups, so use
   `EXTERNAL_READ_ONLY_ANNOTATIONS` and build responses with `turathOk`.

2. **Wire it in `src/tools/index.ts`** in alphabetical order (so `tools/list`
   output is stable).

3. **Add a positive test** in `scripts/test.js` and `scripts/test-http.js`,
   plus a negative test if your tool has non-trivial validation. Add the tool
   to the `EXTERNAL_TOOLS` set in both scripts (drives the `openWorldHint`
   annotation assertion).

4. **Document the tool** in `docs/tools.md` (description, schema, output,
   example, annotations).

5. **Run the full pipeline**:

   ```bash
   yarn build
   yarn test
   yarn check:submission
   ```

6. **Bump the version** in `package.json` and `server.json` (keep them in
   sync — `scripts/check-versions.js` enforces this in `pretest`).

7. **Add a CHANGELOG entry** under the new version heading.

## Deploy

The server is deployed from the repo via the standard `docker compose` flow:

```bash
docker compose up -d --build
```

Verify the new version is live:

```bash
curl -sS http://localhost:4000/health
# → {"status":"ok","version":"1.0.0","sessions":0,"turathCache":{"memoryEntries":0,"diskEntries":0,"hits":0,"misses":0}}
```

## Release

```bash
yarn build
yarn version patch   # or minor / major
yarn publish --access public
```

## Repository layout

```
turath-mcp/
├── README.md                    # short landing page
├── CHANGELOG.md
├── docs/                        # detailed documentation (this folder)
│   ├── index.md
│   ├── tools.md
│   ├── integrations.md
│   ├── architecture.md
│   └── development.md
├── src/
│   ├── server.ts                # transport resolver
│   ├── create-server.ts         # McpServer factory
│   ├── turath-client.ts         # typed turath.io API client + config
│   ├── turath-cache.ts          # TTL memory + optional disk cache
│   ├── stdio.ts                 # stdio transport
│   ├── http.ts                  # Streamable HTTP transport
│   ├── version.ts
│   └── tools/
│       ├── index.ts             # registerTools() — wires all 5 tools
│       ├── _shared.ts           # jsonOk / jsonError / turathOk / annotations
│       ├── get-author.ts
│       ├── get-book-file.ts
│       ├── get-book-info.ts
│       ├── get-page.ts
│       └── search.ts
├── scripts/
│   ├── test.js                  # stdio end-to-end
│   ├── test-http.js             # HTTP end-to-end
│   ├── check-versions.js        # package.json ↔ server.json
│   └── check-submission.js      # ChatGPT submission linter
├── Dockerfile
├── docker-compose.yml
├── server.json                  # MCP registry manifest (npm stdio)
├── mcp.json                     # client config (stdio via npx)
└── smithery.yaml                # Smithery stdio manifest
```
