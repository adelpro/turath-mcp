import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { authorUrl, fetchAuthor } from '../turath-client.js';
import { EXTERNAL_READ_ONLY_ANNOTATIONS, handleCaughtError, turathOk } from './_shared.js';

export function registerGetAuthor(server: McpServer): void {
  server.registerTool(
    'get_author',
    {
      title: 'Get Author',
      description:
        'Fetch the biography metadata for an author on turath.io by their numeric ID. Returns a tool error when the author does not exist.',
      inputSchema: z.object({
        id: z.number().int().positive(),
      }),
      annotations: EXTERNAL_READ_ONLY_ANNOTATIONS,
    },
    async ({ id }): Promise<CallToolResult> => {
      try {
        const author = await fetchAuthor(id);
        return turathOk(authorUrl(id), { info: author.info });
      } catch (error) {
        return handleCaughtError(error);
      }
    },
  );
}
