import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { bookFileUrl, fetchBookFile } from '../turath-client.js';
import { EXTERNAL_READ_ONLY_ANNOTATIONS, handleCaughtError, turathOk } from './_shared.js';

export function registerGetBookFile(server: McpServer): void {
  server.registerTool(
    'get_book_file',
    {
      title: 'Get Book File',
      description:
        'Retrieve the full JSON dump for one book on turath.io by its numeric ID, including all rendered pages. Payloads can be large.',
      inputSchema: z.object({
        id: z.number().int().positive(),
      }),
      annotations: EXTERNAL_READ_ONLY_ANNOTATIONS,
    },
    async ({ id }): Promise<CallToolResult> => {
      try {
        const file = await fetchBookFile(id);
        return turathOk(bookFileUrl(id), file);
      } catch (error) {
        return handleCaughtError(error);
      }
    },
  );
}
