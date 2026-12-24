import { execFile } from 'node:child_process';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { startHttpServer } from '../packages/mcp-audit-server/src/http.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const run = promisify(execFile);
const logs = new Map();
const cli = name => path.join(root, 'node_modules', name);
const shots = path.join(root, 'screenshots');
const pkg = path.join(root, 'packages/mcp-audit-server');
const findings = path.join(shots, 'logs/findings.json');
await mkdir(path.dirname(findings), { recursive: true });
const env = { ...process.env, NO_COLOR: '1', FINDINGS_FILE: findings, REVIEW_FILE: path.join(shots, 'logs/review.md') };
delete env.FORCE_COLOR;
delete env.GITHUB_TOKEN;
delete env.PR_NUMBER;
delete env.GEMINI_REQUIRED;

async function command(file, args, cwd = root, expected = 0) {
  try {
    const result = await run(file, args, { cwd, env, maxBuffer: 8 * 1024 * 1024, timeout: 120000 });
    if (expected !== 0) throw new Error('Expected a failing check');
    return result.stdout + result.stderr;
  } catch (error) {
    if (error.code !== expected) throw error;
    return error.stdout + error.stderr;
  }
}
async function captureText(name, text, folder = shots) {
  await mkdir(path.join(folder, 'logs'), { recursive: true });
  await writeFile(path.join(folder, 'logs', `${name}.txt`), text);
  const key = `/${logs.size}.txt`;
  logs.set(key, text);
  await page.goto(`http://127.0.0.1:${port}${key}`);
  await page.screenshot({ path: path.join(folder, `${name}.png`), fullPage: false });
  console.log(path.join(folder, `${name}.png`));
}

// Serve only captured command output; no HTML templates, overlays or composited images.
const viewer = createServer((req, res) => {
  const text = logs.get(req.url);
  res.writeHead(text === undefined ? 404 : 200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text ?? 'Not found');
});
await new Promise(resolve => viewer.listen(0, '127.0.0.1', resolve));
const port = viewer.address().port;
const browser = await chromium.launch({ headless: false });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
try {
  await captureText('01-http-tests', await command(process.execPath, [cli('vitest/vitest.mjs'), 'run', 'packages/mcp-audit-server/test/http.test.ts', '--reporter=verbose', '--no-color']));
  const http = await startHttpServer();
  try {
    await captureText('02-origin-403', await command('curl.exe', ['-s', '-i', '-X', 'POST', 'http://127.0.0.1:8787/mcp', '-H', 'Origin: https://evil.example']));
  } finally { await new Promise(resolve => http.close(resolve)); }
  await captureText('03-live-preview-audit', await command(process.execPath, [cli('tsx/dist/cli.mjs'), 'src/runAudit.ts', 'http://127.0.0.1:4473'], pkg));
  await captureText('04-review-clean', await command(process.execPath, [cli('tsx/dist/cli.mjs'), 'src/prReview.ts'], pkg));
  const bad = path.join(root, 'apps/web/src/temporary-evidence.ts');
  let created = false;
  try {
    await writeFile(bad, `export const fakeKey = '${'AIza' + 'X'.repeat(35)}';\n`, { flag: 'wx' });
    created = true;
    await captureText('05-review-rejects-fake-key', await command(process.execPath, [cli('tsx/dist/cli.mjs'), 'src/prReview.ts'], pkg, 1));
  } finally { if (created) await unlink(bad); }
  await command(process.execPath, [cli('tsx/dist/cli.mjs'), 'src/prReview.ts'], pkg);
  await captureText('06-accessibility-snapshot', await readFile(path.join(root, 'audit-artifacts/accessibility.yml'), 'utf8'));
  await captureText('07-web-vitals', await readFile(path.join(root, 'audit-artifacts/vitals.json'), 'utf8'));
  await page.goto('http://127.0.0.1:4473');
  await page.getByRole('heading', { name: 'Gửi minh chứng' }).waitFor();
  await page.screenshot({ path: path.join(shots, '08-container-preview.png') });

  const bonus2 = path.resolve(root, '../bonus2');
  const shots2 = path.join(bonus2, 'screenshots');
  await captureText('01-real-services-tests', await command(process.execPath, [path.join(bonus2, 'node_modules/vitest/vitest.mjs'), 'run', '--config', 'vitest.integration.config.ts', '--reporter=verbose', '--no-color'], bonus2), shots2);
  await captureText('02-postgres-relational-roles', await command('docker', ['compose', 'exec', '-T', 'postgres', 'psql', '-U', 'postgres', '-d', 'lab6_bonus2_test', '-c', 'SELECT u.display_name, r.name AS role FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id LIMIT 6;'], bonus2), shots2);
  await captureText('03-postgres-moderation-log', await command('docker', ['compose', 'exec', '-T', 'postgres', 'psql', '-U', 'postgres', '-d', 'lab6_bonus2_test', '-c', 'SELECT id,target_id,action,action_timestamp FROM moderation_logs ORDER BY id DESC LIMIT 5;'], bonus2), shots2);
  await captureText('04-postgres-immutable', await command('docker', ['compose', 'exec', '-T', 'postgres', 'psql', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'lab6_bonus2_test', '-c', "UPDATE moderation_logs SET reason='should fail';"], bonus2, 1), shots2);
  await captureText('05-mongo8-no-duplicates', await command('docker', ['compose', 'exec', '-T', 'mongo', 'mongosh', '--port', '57017', '--quiet', '--eval', 'const d=db.getSiblingDB("lab6_bonus2_test"); print("MongoDB "+db.version()); printjson(d.posts.aggregate([{$match:{caption:/Real database proof/}},{$sort:{createdAt:-1}},{$limit:3},{$group:{_id:{authorUid:"$authorUid",clientRequestId:"$clientRequestId"},count:{$sum:1}}}]).toArray());'], bonus2), shots2);
  await captureText('06-redis7-quota', await command('docker', ['compose', 'exec', '-T', 'redis', 'redis-cli', 'EVAL', "local out={}; for _,k in ipairs(redis.call('KEYS','rl:*')) do table.insert(out,{k,redis.call('GET',k),redis.call('TTL',k)}); end; return out", '0'], bonus2), shots2);
  await captureText('07-docker-services', await command('docker', ['ps', '--format', 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}']), shots2);

  const bonus1 = path.resolve(root, '../bonus1');
  await captureText('04-mongo8-idempotency-local', await command(process.execPath, [path.join(bonus1, 'node_modules/vitest/vitest.mjs'), 'run', '--config', 'vitest.integration.config.ts', '--reporter=verbose', '--no-color'], bonus1), path.join(bonus1, 'screenshots'));
} finally {
  await browser.close();
  await new Promise(resolve => viewer.close(resolve));
}
