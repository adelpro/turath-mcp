import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { bookInfoUrl, fetchBookInfo } from '../turath-client.js';
import { EXTERNAL_READ_ONLY_ANNOTATIONS, handleCaughtError, turathOk } from './_shared.js';

export function registerGetBookInfo(server: McpServer): void {
  server.registerTool(
    'get_book_info',
    {
      title: 'Get Book Info',
      description:
        'Fetch high-level metadata and structural indexes for one book on turath.io by its numeric ID.',
      inputSchema: z.object({
        id: z.number().int().positive(),
      }),
      annotations: EXTERNAL_READ_ONLY_ANNOTATIONS,
    },
    async ({ id }): Promise<CallToolResult> => {
      try {
        const book = await fetchBookInfo(id);
        return turathOk(bookInfoUrl(id), { indexes: book.indexes, meta: book.meta });
      } catch (error) {
        return handleCaughtError(error);
      }
    },
  );
}
