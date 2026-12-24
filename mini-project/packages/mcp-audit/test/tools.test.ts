import { Client } from '@modelcontextprotocol/client';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { connectInMemory } from '../src/agent/mcpBridge';
import { checkForbidden } from '../src/tools/checkForbiddenPatterns';
import { PatchInput, writePatchProposal } from '../src/tools/proposeA11yPatch';
import { scanSecrets } from '../src/tools/scanEnvSecrets';
import { PROJECT_ROOT, resolveInside } from '../src/shared';

// Dự án "xấu" dựng lúc chạy test để repo không chứa chuỗi giống khoá thật.
let bad: string;
beforeAll(async () => {
  bad = await mkdtemp(path.join(tmpdir(), 's3t-bad-'));
  await mkdir(path.join(bad, 'src'));
  const fakeKey = 'AI' + 'za' + 'X'.repeat(35);
  await writeFile(path.join(bad, 'src', 'firebase.ts'), `export const key = '${fakeKey}';\n`);
  await writeFile(path.join(bad, '.env'), 'MONGODB_URI=mongodb+srv://' + 'user:pass' + '@cluster0.example.net/db\n');
  await writeFile(
    path.join(bad, 'src', 'old.tsx'),
    ["import Grid from 'gridfs-" + "stream';", 'ReactDOM.' + 'render(<App />, root);', "const API = 'https://s3t.herokuapp" + ".com';", 'let x: an' + 'y = 1;'].join('\n'),
  );
});

describe('công cụ đọc', () => {
  it('scan_env_secrets tìm được khoá giả, không trả về giá trị khoá', async () => {
    const r = await scanSecrets(bad);
    expect(r.findings.map((f) => f.kind).sort()).toEqual(['env-file-not-ignored', 'google-api-key', 'mongodb-uri-with-password']);
    expect(JSON.stringify(r)).not.toContain('XXXXXXXX');
  });
  it('.env đã nằm trong .gitignore thì bỏ qua, .env.local chưa chặn thì báo', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 's3t-git-'));
    execFileSync('git', ['init', '-q'], { cwd: dir });
    await writeFile(path.join(dir, '.gitignore'), '.env\n');
    await writeFile(path.join(dir, '.env'), 'MONGODB_URI=mongodb+srv://' + 'user:pass' + '@cluster0.example.net/db\n');
    await writeFile(path.join(dir, '.env.local'), 'A=1\n');
    const r = await scanSecrets(dir);
    expect(r.findings).toEqual([{ file: '.env.local', line: 1, kind: 'env-file-not-ignored' }]);
  });
  it('repo S3T Pulse không có khoá bị lộ', async () => {
    expect((await scanSecrets(PROJECT_ROOT)).findings).toEqual([]);
  });
  it('check_forbidden_patterns bắt đủ 4 lỗi trừ điểm', async () => {
    const r = await checkForbidden(bad);
    expect(r.violations).toHaveLength(4);
  });
  it('repo S3T Pulse không vi phạm mẫu cấm', async () => {
    expect((await checkForbidden(PROJECT_ROOT)).violations).toEqual([]);
  });
  it('chặn path traversal', () => {
    expect(() => resolveInside(PROJECT_ROOT, '../../etc/passwd')).toThrow(/ngoài thư mục/);
  });
});

describe('propose_a11y_patch', () => {
  const ok = { file: 'apps/web/src/App.tsx', ruleId: 'image-alt', find: '<img src={x}>', replace: '<img src={x} alt="">', reason: 'Ảnh trang trí cần alt rỗng' };
  it('Zod từ chối file ngoài apps/web/src và path traversal', () => {
    expect(PatchInput.safeParse({ ...ok, file: 'apps/api/src/app.ts' }).success).toBe(false);
    expect(PatchInput.safeParse({ ...ok, file: 'apps/web/src/../../../.env' }).success).toBe(false);
    expect(PatchInput.safeParse({ ...ok, reason: 'ngắn' }).success).toBe(false);
  });
  it('chỉ ghi đề xuất vào .patches/, không sửa mã nguồn', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 's3t-patch-'));
    await mkdir(path.join(root, 'apps/web/src'), { recursive: true });
    await writeFile(path.join(root, ok.file), 'export const App = ({ x }) => <img src={x}>;\n');
    const r = await writePatchProposal(root, ok);
    expect(r.applied).toBe(false);
    expect(r.patchFile).toMatch(/^\.patches\/image-alt-/);
    expect(await readdir(path.join(root, '.patches'))).toHaveLength(1);
    expect(r.diff).toContain('@@ -1,1 +1,1 @@');
    expect(r.diff).toContain('+export const App = ({ x }) => <img src={x} alt="">;');
    expect(await readFile(path.join(root, ok.file), 'utf8')).not.toContain('alt=""');
  });
  it('đoạn cần sửa không có trong file thì báo lỗi, không ghi gì', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 's3t-patch-'));
    await mkdir(path.join(root, 'apps/web/src'), { recursive: true });
    await writeFile(path.join(root, ok.file), 'export const App = () => null;\n');
    await expect(writePatchProposal(root, ok)).rejects.toThrow(/đúng 1 lần/);
    await expect(readdir(path.join(root, '.patches'))).rejects.toThrow();
  });
});

describe('MCP Server v2 qua InMemoryTransport', () => {
  it('stdio/in-memory có 5 công cụ, chỉ propose_a11y_patch là ghi', async () => {
    const { client, close } = await connectInMemory({ readOnly: false });
    const { tools } = await (client as Client).listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(['audit_wcag_route', 'check_forbidden_patterns', 'measure_web_vitals', 'propose_a11y_patch', 'scan_env_secrets']);
    expect(tools.filter((t) => t.annotations?.readOnlyHint === false).map((t) => t.name)).toEqual(['propose_a11y_patch']);
    await close();
  });
  it('audit_wcag_route từ chối URL ngoài localhost (chống SSRF)', async () => {
    const { client, close } = await connectInMemory({ readOnly: false });
    const r = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'https://example.com' } });
    expect(r.isError).toBe(true);
    await close();
  });
});
