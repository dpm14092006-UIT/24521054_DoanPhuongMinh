import { readFileSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { afterEach, describe, expect, it } from 'vitest';
import { createDevServer } from '../../src/mcpServer.js';
import { jsdomEngine } from '../helpers/jsdomAudit.js';
import { makeSandbox } from '../helpers/sandbox.js';
import { FAKE } from '../helpers/fakeSecrets.js';

const open: { close: () => Promise<void> }[] = [];
afterEach(async () => {
  for (const c of open.splice(0)) await c.close();
});

async function connect() {
  const sandbox = await makeSandbox();
  // The fake browser re-reads the sandbox file on every audit, so it sees the patch tool's writes.
  const server = createDevServer(sandbox.config, { auditEngine: jsdomEngine(() => readFileSync(sandbox.file, 'utf8')) });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: 'hw2-test', version: '1.0.0' });
  await client.connect(clientSide);
  open.push(client, server);
  return { client, ...sandbox };
}

type Structured = Record<string, unknown>;

describe('MCP v2 server contract', () => {
  it('exposes exactly the 3 typed tools with the permission annotations from slide 31', async () => {
    const { client } = await connect();
    const { tools } = await client.listTools();
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
    expect(Object.keys(byName).sort()).toEqual(['audit_wcag_route', 'propose_a11y_patch', 'scan_env_secrets']);
    expect(byName['scan_env_secrets']?.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(byName['audit_wcag_route']?.annotations).toMatchObject({ readOnlyHint: true });
    expect(byName['propose_a11y_patch']?.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: true });
    for (const t of tools) {
      expect(t.inputSchema.type).toBe('object');
      expect(t.outputSchema?.type).toBe('object'); // formal outputSchema (slide 28, challenge C)
    }
    expect(byName['audit_wcag_route']?.inputSchema.required).toEqual(['url']);
  });

  it('scan_env_secrets returns structuredContent that matches its schema', async () => {
    const { client, dir } = await connect();
    await writeFile(path.join(dir, 'leak.js'), `const k = "${FAKE.aws}";`);
    const r = await client.callTool({ name: 'scan_env_secrets', arguments: {} });
    expect(r.isError).toBeFalsy();
    const s = r.structuredContent as Structured;
    expect(s['summary']).toMatchObject({ critical: 1 });
    expect(JSON.stringify(r)).not.toContain(FAKE.aws);
  });

  it('audit -> patch -> audit brings violations to zero', async () => {
    const { client, file } = await connect();
    const before = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'http://127.0.0.1:5180/' } });
    const b = before.structuredContent as { violationCount: number; standard: string };
    expect(b.standard).toBe('WCAG 2.2 AA');
    expect(b.violationCount).toBeGreaterThanOrEqual(6);

    const patch = await client.callTool({ name: 'propose_a11y_patch', arguments: { file: 'index.html' } });
    expect(patch.isError).toBeFalsy();
    expect((patch.structuredContent as { applied: boolean }).applied).toBe(true);
    expect(await readFile(file, 'utf8')).toContain('lang="en"');

    const after = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'http://127.0.0.1:5180/' } });
    expect((after.structuredContent as { violationCount: number }).violationCount).toBe(0);
  });

  it('returns recoverable isError results instead of crashing', async () => {
    const { client } = await connect();
    const badOrigin = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'http://10.0.0.1/admin' } });
    expect(badOrigin.isError).toBe(true);
    expect(JSON.stringify(badOrigin.content)).toContain('not allowed');
    const escape = await client.callTool({ name: 'propose_a11y_patch', arguments: { file: '../../etc/passwd.html' } });
    expect(escape.isError).toBe(true);
    // The server is still healthy afterwards.
    const ok = await client.callTool({ name: 'scan_env_secrets', arguments: {} });
    expect(ok.isError).toBeFalsy();
  });

  it('rejects input that does not match the input schema', async () => {
    const { client } = await connect();
    const r = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'not-a-url' } }).catch((e: unknown) => e);
    // The SDK reports schema failures either as a protocol error or as an isError result; both refuse the call.
    if (r instanceof Error) expect(r.message).toMatch(/url|invalid/i);
    else expect((r as { isError?: boolean }).isError).toBe(true);
  });
});
