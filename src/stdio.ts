import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer } from './create-server.js';

export async function runStdio(): Promise<void> {
  process.on('uncaughtException', (error) => {
    console.error('[uncaughtException]', error);
  });
  process.on('unhandledRejection', (error) => {
    console.error('[unhandledRejection]', error);
  });

  const server = createServer();

  // Connect so clients can handshake and discover tools immediately.
  await server.connect(new StdioServerTransport());
  console.error('Turath MCP stdio server ready');

  /**
   * CRITICAL:
   * Keeps the process alive for stdio-based MCP servers.
   * Without this, `npx` will exit immediately.
   */
  process.stdin.resume();
}
