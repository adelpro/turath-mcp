import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerGetAuthor } from './get-author.js';
import { registerGetBookFile } from './get-book-file.js';
import { registerGetBookInfo } from './get-book-info.js';
import { registerGetPage } from './get-page.js';
import { registerSearch } from './search.js';

/**
 * Registers every MCP tool exposed by this server.
 * Order is alphabetical for stable `tools/list` output.
 */
export function registerTools(server: McpServer): void {
  registerGetAuthor(server);
  registerGetBookFile(server);
  registerGetBookInfo(server);
  registerGetPage(server);
  registerSearch(server);
}
