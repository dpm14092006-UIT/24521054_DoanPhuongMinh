import { existsSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { PACKAGE_ROOT } from '../config.js';
import { TOOL_PATCH } from '../tools/proposeA11yPatch.js';
import { connectDevServer } from './mcpClient.js';
import { runQaSession } from './session.js';

// HW2 runner: our MCP server over stdio + Gemini + a y/N prompt in this terminal for every patch.
// Usage: npm run agent -- [--url http://127.0.0.1:5180/] [--file index.html]
const envFile = path.join(PACKAGE_ROOT, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const { values } = parseArgs({
  options: {
    url: { type: 'string', default: 'http://127.0.0.1:5180/' },
    file: { type: 'string', default: 'index.html' },
  },
});

const apiKey = process.env['GOOGLE_GENERATIVE_AI_API_KEY']?.trim();
if (!apiKey) {
  console.error('GOOGLE_GENERATIVE_AI_API_KEY is not set. Copy .env.example to .env and add your key.');
  process.exit(1);
}
const modelId = process.env['GEMINI_MODEL']?.trim() || 'gemini-3.5-flash-lite';
const model = createGoogleGenerativeAI({ apiKey })(modelId);

const client = await connectDevServer();
const rl = createInterface({ input: process.stdin, output: process.stdout });
try {
  const tools = await client.tools();
  console.log(`MCP tools: ${Object.keys(tools).join(', ')} | model: ${modelId}`);
  const result = await runQaSession({
    model,
    tools,
    prompt:
      `Scan the project for exposed secrets. Then audit ${values.url} for WCAG 2.2 AA violations, ` +
      `fix them in the file "${values.file}" with ${TOOL_PATCH}, and audit again to confirm. ` +
      // The model cannot read the file: a guessed "find" string fails, the built-in rules do not.
      'Call the patch tool with only "file" so its built-in fix rules run; never send "edits".',
    onStep: ({ step, toolCalls }) => {
      console.log(`  step ${step}: ${toolCalls.length ? toolCalls.join(', ') : 'answer'}`);
    },
    approve: async (request) => {
      console.log(`\n=== Approval needed: ${request.toolName} ===`);
      console.log(JSON.stringify(request.input, null, 2));
      // Preview the exact diff with a dry run (read-only) before the human decides.
      const args = typeof request.input === 'object' && request.input !== null ? (request.input as Record<string, unknown>) : {};
      const preview = await client.callTool({ name: TOOL_PATCH, arguments: { ...args, dryRun: true } });
      const structured = preview.structuredContent as { diff?: string } | undefined;
      // A rejected edit comes back as isError: show why, so the human is not approving blind.
      const reason = preview.isError ? `(preview failed: ${JSON.stringify(preview.content)})` : '(no diff: the file would not change)';
      console.log(structured?.diff || reason);
      const answer = (await rl.question('Apply this patch? (y/N) ')).trim().toLowerCase();
      return answer === 'y' || answer === 'yes';
    },
  });
  console.log('\n=== Agent summary ===');
  console.log(result.text || '(no text)');
  console.log(
    `\nsteps: ${result.stepsUsed}/15 | stopped by: ${result.stoppedBy} | approved: ${result.approved.length} | denied: ${result.denied.length}`,
  );
} finally {
  rl.close();
  await client.close();
}
