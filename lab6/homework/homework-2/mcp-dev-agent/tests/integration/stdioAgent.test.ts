import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { connectDevServer } from '../../src/agent/mcpClient.js';
import { runQaSession } from '../../src/agent/session.js';
import { scriptedModel } from '../helpers/mockModel.js';
import { makeSandbox } from '../helpers/sandbox.js';

// Same wiring as `npm run agent`: the AI SDK MCP client spawns our server as a child process over stdio.
describe('agent over a real stdio MCP connection', () => {
  it('lists the tools, runs a read-only scan and applies an approved patch in the child process', async () => {
    const { dir, file } = await makeSandbox();
    const client = await connectDevServer({ ...process.env, SCAN_ROOT: dir, PATCH_ROOT: dir }, 'source');
    try {
      const tools = await client.tools();
      expect(Object.keys(tools).sort()).toEqual(['audit_wcag_route', 'propose_a11y_patch', 'scan_env_secrets']);
      const original = await readFile(file, 'utf8');
      const model = scriptedModel([
        { tool: 'scan_env_secrets', input: {} },
        { tool: 'propose_a11y_patch', input: { file: 'index.html' } },
        { text: 'Patched.' },
      ]);
      const result = await runQaSession({ model, tools, prompt: 'scan and fix', approve: () => Promise.resolve(true) });
      expect(result).toMatchObject({ stoppedBy: 'finished', text: 'Patched.' });
      expect(result.approved).toHaveLength(1);
      const patched = await readFile(file, 'utf8');
      expect(patched).not.toBe(original);
      expect(patched).toContain('<html lang="en">');
    } finally {
      await client.close();
    }
  });
});
