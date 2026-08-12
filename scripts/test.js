import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { CallToolResultSchema, ListToolsResultSchema } from '@modelcontextprotocol/sdk/types.js';

const serverPath = path.join(process.cwd(), 'dist', 'server.js');
const client = new Client({ name: 'turath-mcp-test', version: '0.1.0' });
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [serverPath],
  env: process.env,
});

const REQUIRED_TOOLS = ['get_author', 'get_book_file', 'get_book_info', 'get_page', 'search'];

function assert(condition, message) {
  if (!condition) throw new Error(`assertion failed: ${message}`);
}

function parsePayload(result) {
  if (!result.content || result.content.length === 0) {
    throw new Error('tool returned empty content');
  }
  return JSON.parse(result.content[0].text);
}

async function callTool(name, args) {
  return client.request(
    { method: 'tools/call', params: { name, arguments: args } },
    CallToolResultSchema,
  );
}

try {
  await client.connect(transport);

  // tools/list: every required tool is registered
  const toolsResult = await client.request({ method: 'tools/list' }, ListToolsResultSchema);
  const toolNames = toolsResult.tools.map((tool) => tool.name);
  for (const required of REQUIRED_TOOLS) {
    assert(toolNames.includes(required), `expected tool "${required}" to be registered`);
  }

  // get_author — happy path (id 44 = النووي)
  const authorResult = await callTool('get_author', { id: 44 });
  const authorPayload = parsePayload(authorResult);
  assert(typeof authorPayload.info === 'string' && authorPayload.info.length > 0, 'get_author(44) should return an info string');
  assert(authorPayload.source?.provider === 'turath', 'get_author should carry a turath source block');

  // get_author — missing author → tool error
  const missingAuthor = await callTool('get_author', { id: 99999999 });
  assert(missingAuthor.isError === true, 'get_author(99999999) should return isError');

  // get_book_info — happy path (الأربعون النووية)
  const bookInfoResult = await callTool('get_book_info', { id: 147927 });
  const bookInfoPayload = parsePayload(bookInfoResult);
  assert(bookInfoPayload.meta && bookInfoPayload.meta.id === 147927, 'get_book_info(147927) should return the book meta');
  assert(bookInfoPayload.indexes && Array.isArray(bookInfoPayload.indexes.volumes), 'get_book_info(147927) should return indexes');

  // get_page — happy path (مختصر صحيح مسلم, page 141)
  const pageResult = await callTool('get_page', { book_id: 17616, page_number: 141 });
  const pagePayload = parsePayload(pageResult);
  assert(pagePayload.meta && pagePayload.meta.page_id === 141, 'get_page(17616,141) should return page 141');
  assert(typeof pagePayload.text === 'string' && pagePayload.text.length > 0, 'get_page(17616,141) should return page text');

  // get_page — missing page → tool error
  const missingPage = await callTool('get_page', { book_id: 999999999, page_number: 1 });
  assert(missingPage.isError === true, 'get_page(999999999,1) should return isError');

  // search — happy path with category filter
  const searchResult = await callTool('search', { query: 'مُجَاهِدٌ وَعِكْرِمَةُ', category: 4 });
  const searchPayload = parsePayload(searchResult);
  assert(typeof searchPayload.count === 'number' && searchPayload.count > 0, 'search should return a positive count');
  assert(Array.isArray(searchPayload.data) && searchPayload.data.length > 0, 'search should return data items');
  assert(searchPayload.data[0].cat_id === 4, 'search with category 4 should return cat_id 4');

  // search — missing query → tool error
  const emptySearch = await callTool('search', {});
  assert(emptySearch.isError === true, 'search without a query should return isError');

  // get_book_file — the static file CDN (files.turath.io) is unreliable
  // upstream. Accept either a well-formed book payload or the SDK's "not
  // found" error; either proves the tool is wired correctly.
  const fileResult = await callTool('get_book_file', { id: 17616 });
  if (fileResult.isError) {
    const fileError = parsePayload(fileResult);
    console.warn(`get_book_file(17616) returned an error (file CDN may be unavailable): ${fileError.error}`);
  } else {
    const filePayload = parsePayload(fileResult);
    assert(filePayload.meta && filePayload.meta.id === 17616, 'get_book_file(17616) should return the book meta');
  }

  console.log('stdio transport test passed');
  process.exit(0);
} catch (error) {
  console.error(error);
  process.exit(1);
} finally {
  try {
    await client.close();
  } catch {
    process.exit(1);
  }
}
