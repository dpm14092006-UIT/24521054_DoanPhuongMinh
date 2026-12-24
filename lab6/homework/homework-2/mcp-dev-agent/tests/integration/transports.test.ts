import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { afterEach, describe, expect, it } from 'vitest';
import { loadConfig, PACKAGE_ROOT } from '../../src/config.js';
import { BIND_HOST, isHostAllowed, isOriginAllowed, startHttpServer } from '../../src/httpServer.js';

describe('stdio transport', () => {
  it('writes only JSON-RPC frames to stdout and diagnostics to stderr', async () => {
    const child = spawn(process.execPath, ['--import', 'tsx', path.join(PACKAGE_ROOT, 'src', 'server.ts')], {
      cwd: PACKAGE_ROOT,
      env: { ...process.env, SCAN_ROOT: '.', NODE_OPTIONS: '' },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d: Buffer) => (stdout += d.toString()));
    child.stderr.on('data', (d: Buffer) => (stderr += d.toString()));
    const send = (msg: object) => child.stdin.write(`${JSON.stringify(msg)}\n`);

    send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'raw', version: '1' } } });
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
    send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'scan_env_secrets', arguments: { paths: ['fixtures'] } } });

    const deadline = Date.now() + 20_000;
    while (!stdout.includes('"id":3') && Date.now() < deadline) await new Promise((r) => setTimeout(r, 50));
    child.kill('SIGTERM');
    await once(child, 'exit');

    const lines = stdout.split('\n').filter((l) => l.trim() !== '');
    expect(lines.length).toBeGreaterThanOrEqual(3);
    for (const line of lines) {
      const msg = JSON.parse(line) as { jsonrpc?: string };
      expect(msg.jsonrpc).toBe('2.0');
    }
    const list = lines.map((l) => JSON.parse(l) as { id?: number; result?: { tools?: { name: string }[] } }).find((m) => m.id === 2);
    expect(list?.result?.tools?.map((t) => t.name).sort()).toEqual(['audit_wcag_route', 'propose_a11y_patch', 'scan_env_secrets']);
    expect(stderr).toContain('stdio ready');
    expect(stderr).toContain('scan_env_secrets: paths=["fixtures"]');
    expect(stdout).not.toContain('stdio ready');
  });
});

describe('Streamable HTTP transport', () => {
  const closers: (() => Promise<void>)[] = [];
  afterEach(async () => {
    // Close clients before servers (last registered first).
    for (const c of closers.splice(0).reverse()) await c();
  });

  const start = async () => {
    const config = { ...loadConfig({}, PACKAGE_ROOT), scanRoot: path.join(PACKAGE_ROOT, 'fixtures') };
    const srv = await startHttpServer(config, 0);
    closers.push(srv.close);
    return srv;
  };

  const initBody = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'raw', version: '1' } } });
  const post = (url: string, headers: Record<string, string>) =>
    fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: initBody });

  it('binds to 127.0.0.1 only', async () => {
    const srv = await start();
    expect(BIND_HOST).toBe('127.0.0.1');
    expect(srv.server.address()).toMatchObject({ address: '127.0.0.1' });
  });

  it('rejects a foreign Origin with 403 Forbidden', async () => {
    const srv = await start();
    const res = await post(srv.url, { origin: 'https://evil.example' });
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: { message: string } };
    expect(body.error.message).toMatch(/Origin not allowed/);
    expect((await post(srv.url, { origin: 'null' })).status).toBe(403);
  });

  it('accepts loopback Origins and clients that send none', async () => {
    const srv = await start();
    expect((await post(srv.url, { origin: 'http://localhost:5173' })).status).toBe(200);
    expect((await post(srv.url, {})).status).toBe(200);
  });

  it('serves the full MCP flow to an SDK client', async () => {
    const srv = await start();
    const client = new Client({ name: 'http-test', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(srv.url)));
    closers.push(() => client.close());
    const { tools } = await client.listTools();
    expect(tools).toHaveLength(3);
    const r = await client.callTool({ name: 'scan_env_secrets', arguments: {} });
    expect(r.isError).toBeFalsy();
  });

  it('answers /healthz and 404s other paths', async () => {
    const srv = await start();
    const base = srv.url.replace(/\/mcp$/, '');
    expect((await fetch(`${base}/healthz`)).status).toBe(200);
    expect((await fetch(`${base}/other`)).status).toBe(404);
    expect((await fetch(srv.url)).status).toBe(405); // GET /mcp: no standalone SSE stream in stateless mode
  });

  it('origin and host helpers follow the rules', () => {
    const allowed = ['http://127.0.0.1', 'http://localhost'];
    expect(isOriginAllowed(undefined, allowed)).toBe(true);
    expect(isOriginAllowed('http://127.0.0.1:9999', allowed)).toBe(true);
    expect(isOriginAllowed('https://127.0.0.1', allowed)).toBe(false);
    expect(isOriginAllowed('http://127.0.0.1.evil.com', allowed)).toBe(false);
    expect(isHostAllowed('127.0.0.1:3333')).toBe(true);
    expect(isHostAllowed('localhost')).toBe(true);
    expect(isHostAllowed('[::1]:3333')).toBe(true);
    expect(isHostAllowed('attacker.example:3333')).toBe(false);
    expect(isHostAllowed(undefined)).toBe(false);
  });
});
