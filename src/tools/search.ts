import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { type SearchOptions, SortField } from 'turath-sdk';
import { z } from 'zod';
import { runSearch, searchUrl } from '../turath-client.js';
import { EXTERNAL_READ_ONLY_ANNOTATIONS, handleCaughtError, turathOk } from './_shared.js';

export function registerSearch(server: McpServer): void {
  server.registerTool(
    'search',
    {
      title: 'Search Turath',
      description:
        'Search the turath.io catalog with a query string and optional author, book, category, page, precision, and sort filters.',
      inputSchema: z.object({
        query: z.string().min(1),
        author: z.number().int().positive().optional(),
        book: z.number().int().positive().optional(),
        category: z.number().int().positive().optional(),
        page: z.number().int().positive().optional(),
        precision: z.number().int().nonnegative().optional(),
        sortField: z.enum(['page_id']).optional(),
      }),
      annotations: EXTERNAL_READ_ONLY_ANNOTATIONS,
    },
    async ({
      query,
      author,
      book,
      category,
      page,
      precision,
      sortField,
    }): Promise<CallToolResult> => {
      try {
        const options: SearchOptions = {};
        if (author !== undefined) options.author = author;
        if (book !== undefined) options.book = book;
        if (category !== undefined) options.category = category;
        if (page !== undefined) options.page = page;
        if (precision !== undefined) options.precision = precision;
        if (sortField !== undefined) options.sortField = SortField.PageId;

        const results = await runSearch(query, options);
        return turathOk(searchUrl(query, options), {
          count: results.count,
          data: results.data,
        });
      } catch (error) {
        return handleCaughtError(error);
      }
    },
  );
}
