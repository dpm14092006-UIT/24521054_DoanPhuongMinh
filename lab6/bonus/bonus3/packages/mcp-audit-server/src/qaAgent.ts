import { google } from '@ai-sdk/google';
import { createMCPClient } from '@ai-sdk/mcp';
import { Experimental_StdioMCPTransport as StdioTransport } from '@ai-sdk/mcp/mcp-stdio';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { createQaAgent, runWithApproval } from './agent';

const rl = createInterface({ input: process.stdin, output: process.stdout });
const mcp = await createMCPClient({
  transport: new StdioTransport({
    command: process.execPath,
    args: ['--import', 'tsx', path.join(import.meta.dirname, 'index.ts')],
    cwd: path.join(import.meta.dirname, '..'),
    env: { ...(process.env as Record<string, string>), ALLOW_WRITE: '1' },
  }),
});

try {
  const agent = createQaAgent(google('gemini-flash-latest'), await mcp.tools());
  const prompt = process.argv[2]
    ?? 'Quét secret trong thư mục apps, audit http://localhost:5173, rồi sửa packages/mcp-audit-server/test/fixtures/BadCard.tsx (apply=true).';
  const answer = await runWithApproval(agent, prompt, async (name, input) => {
    console.log(`\nAgent muốn chạy ${name}:`, input);
    return (await rl.question('Cho phép? (y/n) ')).trim().toLowerCase() === 'y';
  });
  console.log('\nKết quả:\n', answer);
} finally {
  rl.close();
  await mcp.close();
}
