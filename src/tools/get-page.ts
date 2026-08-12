import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { fetchPage, pageUrl } from '../turath-client.js';
import { EXTERNAL_READ_ONLY_ANNOTATIONS, handleCaughtError, turathOk } from './_shared.js';

export function registerGetPage(server: McpServer): void {
  server.registerTool(
    'get_page',
    {
      title: 'Get Page',
      description:
        'Load one parsed page from a book on turath.io by book ID and page number, including its text and attribution metadata.',
      inputSchema: z.object({
        book_id: z.number().int().positive(),
        page_number: z.number().int().positive(),
      }),
      annotations: EXTERNAL_READ_ONLY_ANNOTATIONS,
    },
    async ({ book_id, page_number }): Promise<CallToolResult> => {
      try {
        const page = await fetchPage(book_id, page_number);
        return turathOk(pageUrl(book_id, page_number), { meta: page.meta, text: page.text });
      } catch (error) {
        return handleCaughtError(error);
      }
    },
  );
}
