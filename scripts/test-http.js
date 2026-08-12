import { fork } from 'node:child_process';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { CallToolResultSchema, ListToolsResultSchema } from '@modelcontextprotocol/sdk/types.js';

const serverPath = path.join(process.cwd(), 'dist', 'server.js');

const child = fork(serverPath, {
  env: { ...process.env, TRANSPORT: 'http', PORT: '0', HOST: '127.0.0.1' },
  stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
});

function waitForPort() {
  return new Promise((resolve, reject) => {
    let buffer = '';
    const timeout = setTimeout(
      () => reject(new Error('Timed out waiting for server to start')),
      15_000,
    );

    child.stderr.on('data', (chunk) => {
      buffer += chunk.toString();
      process.stderr.write(chunk);
      const match = buffer.match(/listening on http:\/\/[^:]+:(\d+)/);
      if (match) {
        clearTimeout(timeout);
        resolve(Number(match[1]));
      }
    });

    child.on('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`Server exited early with code ${code}`));
    });
  });
}

const REQUIRED_TOOLS = ['get_author', 'get_book_file', 'get_book_info', 'get_page', 'search'];

// Every tool in this server is backed by the external turath.io API, so all
// of them are open-world (openWorldHint: true).
const EXTERNAL_TOOLS = new Set(REQUIRED_TOOLS);

function assert(condition, message) {
  if (!condition) throw new Error(`assertion failed: ${message}`);
}

function parsePayload(result) {
  if (!result.content || result.content.length === 0) {
    throw new Error('tool returned empty content');
  }
  return JSON.parse(result.content[0].text);
}

async function callTool(client, name, args) {
  return client.request(
    { method: 'tools/call', params: { name, arguments: args } },
    CallToolResultSchema,
  );
}

async function main() {
  const port = await waitForPort();
  const base = `http://127.0.0.1:${port}`;

  const health = await fetch(`${base}/health`).then((r) => r.json());
  if (health.status !== 'ok') throw new Error(`Expected status=ok from /health, got ${JSON.stringify(health)}`);
  assert(typeof health.version === 'string', '/health should report a version');

  const client = new Client({ name: 'turath-mcp-http-test', version: '0.1.0' });
  const transport = new StreamableHTTPClientTransport(new URL(`${base}/`));
  await client.connect(transport);

  if (!transport.sessionId) {
    throw new Error('Expected a session id after connecting (stateful mode)');
  }

  // tools/list — every required tool is registered
  const toolsResult = await client.request({ method: 'tools/list' }, ListToolsResultSchema);
  const toolNames = toolsResult.tools.map((t) => t.name);
  for (const required of REQUIRED_TOOLS) {
    assert(toolNames.includes(required), `expected tool "${required}" to be registered`);
  }

  // Every tool must declare all four annotation hints. All tools contact the
  // external turath.io service, so openWorldHint must be true everywhere.
  for (const tool of toolsResult.tools) {
    const ann = tool.annotations ?? {};
    assert(
      ann.readOnlyHint === true &&
        ann.destructiveHint === false &&
        ann.openWorldHint === EXTERNAL_TOOLS.has(tool.name) &&
        ann.idempotentHint === true,
      `tool "${tool.name}" has unexpected annotations (got ${JSON.stringify(ann)})`,
    );
  }

  // get_author
  const authorResult = await callTool(client, 'get_author', { id: 44 });
  const authorPayload = parsePayload(authorResult);
  assert(typeof authorPayload.info === 'string' && authorPayload.info.length > 0, 'get_author(44) should return an info string');
  assert(authorPayload.source?.provider === 'turath', 'get_author should carry a turath source block');

  // get_book_info
  const bookInfoResult = await callTool(client, 'get_book_info', { id: 147927 });
  const bookInfoPayload = parsePayload(bookInfoResult);
  assert(bookInfoPayload.meta && bookInfoPayload.meta.id === 147927, 'get_book_info(147927) should return the book meta');

  // get_page
  const pageResult = await callTool(client, 'get_page', { book_id: 17616, page_number: 141 });
  const pagePayload = parsePayload(pageResult);
  assert(pagePayload.meta && pagePayload.meta.page_id === 141, 'get_page(17616,141) should return page 141');

  // search — category filter
  const searchResult = await callTool(client, 'search', { query: 'مُجَاهِدٌ وَعِكْرِمَةُ', category: 4 });
  const searchPayload = parsePayload(searchResult);
  assert(searchPayload.count > 0 && searchPayload.data[0].cat_id === 4, 'search with category 4 should return cat_id 4');

  // Negative: missing author → tool error
  const missingAuthor = await callTool(client, 'get_author', { id: 99999999 });
  assert(missingAuthor.isError === true, 'get_author(99999999) should return isError');

  // Negative: missing query → tool error
  const emptySearch = await callTool(client, 'search', {});
  assert(emptySearch.isError === true, 'search without a query should return isError');

  // Negative: no session id on a non-initialize POST should be rejected.
  const badResponse = await fetch(`${base}/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/list' }),
  });
  if (badResponse.status !== 400) {
    throw new Error(`Expected 400 for missing session id, got ${badResponse.status}`);
  }

  const sessionId = transport.sessionId;
  await client.close();

  if (sessionId) {
    await fetch(`${base}/`, {
      method: 'DELETE',
      headers: { 'Mcp-Session-Id': sessionId },
    }).catch(() => {});
  }

  let healthAfterClose;
  for (let i = 0; i < 10; i++) {
    healthAfterClose = await fetch(`${base}/health`).then((r) => r.json());
    if (healthAfterClose.sessions === 0) break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  if (healthAfterClose.sessions !== 0) {
    throw new Error(`Expected 0 sessions after close, got ${healthAfterClose.sessions}`);
  }

  console.log('HTTP transport test passed');
}

main()
  .then(() => {
    child.kill('SIGTERM');
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    child.kill('SIGTERM');
    process.exit(1);
  });
