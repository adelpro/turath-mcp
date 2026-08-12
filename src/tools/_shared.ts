import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

/**
 * Wraps a successful payload as the standard MCP text-content response.
 * Every tool returns the same shape so clients can rely on it.
 */
export function jsonOk(payload: unknown): CallToolResult {
  return {
    content: [{ type: 'text', text: JSON.stringify(payload) }],
  };
}

/**
 * Wraps an error message as a standard MCP tool-error response.
 */
export function jsonError(message: string): CallToolResult {
  return {
    isError: true,
    content: [{ type: 'text', text: JSON.stringify({ error: message }) }],
  };
}

/**
 * Catch-all error → MCP error response.
 */
export function handleCaughtError(error: unknown): CallToolResult {
  return jsonError(error instanceof Error ? error.message : 'Unknown error');
}

/**
 * Standard annotations applied to every tool in this server. All tools are
 * read-only lookups against the external turath.io API, so the values are
 * uniform across the surface: read-only, non-destructive, idempotent, and
 * open-world (they contact a remote service rather than local data).
 */
export const EXTERNAL_READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

/**
 * Wraps a successful turath.io payload with a `source` block so clients can
 * attribute the answer to the exact endpoint that produced it.
 */
export function turathOk(url: string, payload: unknown): CallToolResult {
  return jsonOk({
    source: { provider: 'turath', url },
    ...(payload as Record<string, unknown>),
  });
}
