import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { fingerprint } from '../../src/lib/mask.js';
import { scanSecrets, type Finding } from '../../src/tools/scanEnvSecrets.js';
import { FAKE } from '../helpers/fakeSecrets.js';

async function project(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), 'hw2-scan-'));
  for (const [rel, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, rel)), { recursive: true });
    await writeFile(path.join(root, rel), content);
  }
  return root;
}

const git = (root: string, ...args: string[]) =>
  execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd: root, stdio: 'ignore' });

const rules = (findings: Finding[]) => findings.map((f) => f.rule).sort();

describe('scan_env_secrets: regex pass', () => {
  it('finds vendor-shaped credentials and masks every value', async () => {
    const root = await project({
      'src/keys.js': [
        `const a = "${FAKE.aws}";`,
        `const b = "${FAKE.github}";`,
        `fetch("${FAKE.heroku}/users");`,
        `const c = "${FAKE.stripe}";`,
      ].join('\n'),
      'server/db.ts': `export const uri = "${FAKE.mongo}";`,
      'certs/key.txt': `${FAKE.privateKey}\nMIIE...`,
      'README.md': `token: ${FAKE.jwt}`,
    });
    const r = await scanSecrets({ scanRoot: root, allowlist: [] });
    expect(rules(r.findings)).toEqual(
      expect.arrayContaining(['aws-access-key', 'github-token', 'heroku-endpoint', 'stripe-secret', 'mongodb-uri-credentials', 'private-key', 'jwt']),
    );
    const json = JSON.stringify(r);
    for (const raw of [FAKE.aws, FAKE.github, FAKE.stripe, FAKE.mongo, FAKE.jwt]) expect(json).not.toContain(raw);
    const aws = r.findings.find((f) => f.rule === 'aws-access-key');
    expect(aws).toMatchObject({ file: 'src/keys.js', line: 1, column: 12, severity: 'critical', detector: 'regex' });
    expect(r.summary.critical).toBeGreaterThanOrEqual(5);
    // Critical findings come first.
    expect(r.findings[0]?.severity).toBe('critical');
  });

  it('ignores documented placeholder URIs and reserved example hosts', async () => {
    const root = await project({
      '.env.example': 'MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/lab06_hw1',
      'tests/db.test.ts': "const uri = 'mongodb+srv://u:p@c.example.net/app';\nconst local = 'mongodb://dev:dev@localhost:27017/app';",
      'src/db.ts': 'const uri = `mongodb+srv://${user}:${pass}@cluster0.abc.mongodb.net/app`;',
    });
    const r = await scanSecrets({ scanRoot: root, allowlist: [] });
    expect(r.findings.filter((f) => f.rule === 'mongodb-uri-credentials')).toEqual([]);
  });

  it('reports a clean project as clean', async () => {
    const root = await project({
      'src/app.ts': 'export const apiKey = process.env.API_KEY;\nconst password = "";\nconst token = "<your-token>";',
      '.env.example': 'API_KEY=\nMONGODB_URI=your-mongodb-uri\nJWT_SECRET=changeme',
      '.gitignore': '.env\n',
    });
    const r = await scanSecrets({ scanRoot: root, allowlist: [] });
    expect(r.findings).toEqual([]);
    expect(r.summary).toEqual({ critical: 0, warning: 0, info: 0 });
    expect(r.filesScanned).toBe(2); // .gitignore is not a scanned file type
  });

  it('downgrades an allow-listed key to info with the reviewer reason', async () => {
    const root = await project({ 'client/firebase.ts': `export const firebaseConfig = { apiKey: "${FAKE.google}" };` });
    const r = await scanSecrets({ scanRoot: root, allowlist: [{ fingerprint: fingerprint(FAKE.google), reason: 'Firebase web keys are public' }] });
    const google = r.findings.find((f) => f.rule === 'google-api-key');
    expect(google?.severity).toBe('info');
    expect(google?.message).toContain('Firebase web keys are public');
  });
});

describe('scan_env_secrets: AST pass', () => {
  it('flags credential-named identifiers bound to string literals', async () => {
    const root = await project({
      'src/config.tsx': [
        `const dbPassword = "${FAKE.password}";`,
        `const settings = { clientSecret: \`${FAKE.password}\`, title: "${FAKE.password}" };`,
        `process.env.API_TOKEN = "${FAKE.password}";`,
        'export const Comp = () => <div title="x" />;',
      ].join('\n'),
    });
    const r = await scanSecrets({ scanRoot: root, allowlist: [] });
    const ast = r.findings.filter((f) => f.detector === 'ast');
    expect(ast.map((f) => f.line)).toEqual([1, 2, 3]);
    expect(ast.every((f) => f.rule === 'hardcoded-credential' && f.severity === 'warning')).toBe(true);
    expect(ast[0]?.message).toContain('dbPassword');
  });

  it('ignores names that only describe a secret and values that are file paths', async () => {
    const root = await project({
      'src/settings.ts': [
        'const SECRET_ALLOWLIST = "secret-allowlist.json";',
        'const tokenUrl = "https://auth.example.test/oauth/token";',
        'const serviceAccountKey = "./firebase-service-account.json";',
        `const apiKeyHeader = "x-api-key-header-name";`,
      ].join('\n'),
      '.env': 'GOOGLE_APPLICATION_CREDENTIALS_PATH=./service-account.json\nJWT_EXPIRES_IN=7d-and-more',
      '.gitignore': '.env\n',
    });
    const r = await scanSecrets({ scanRoot: root, allowlist: [] });
    expect(r.findings).toEqual([]);
  });

  it('reports hard-coded strings in test files as info, not warning', async () => {
    const root = await project({ 'tests/auth.test.ts': `const password = "${FAKE.password}";`, 'src/auth.spec.tsx': `const token = "${FAKE.password}";` });
    const r = await scanSecrets({ scanRoot: root, allowlist: [] });
    expect(r.findings).toHaveLength(2);
    expect(r.findings.every((f) => f.severity === 'info' && f.message.includes('test file'))).toBe(true);
  });

  it('flags secrets in public build-time env variables', async () => {
    const root = await project({
      'client/src/api.ts': 'const s = import.meta.env.VITE_STRIPE_SECRET_KEY;\nconst ok = import.meta.env.VITE_API_URL;\nconst fb = import.meta.env.VITE_FIREBASE_API_KEY;',
    });
    const r = await scanSecrets({ scanRoot: root, allowlist: [] });
    expect(rules(r.findings)).toEqual(['client-exposed-secret-env', 'client-exposed-secret-env']);
    expect(r.findings[0]).toMatchObject({ severity: 'warning', line: 1 });
    expect(r.findings[0]?.message).toContain('VITE_STRIPE_SECRET_KEY');
    expect(r.findings[1]).toMatchObject({ severity: 'info', line: 3 });
    expect(r.findings[1]?.message).toContain('public by design');
  });

  it('survives files Babel cannot parse', async () => {
    const root = await project({ 'src/broken.js': `const x = {{{ "${FAKE.aws}"` });
    const r = await scanSecrets({ scanRoot: root, allowlist: [] });
    expect(rules(r.findings)).toContain('aws-access-key');
  });
});

describe('scan_env_secrets: .env files and git', () => {
  it('marks a committed .env as critical', async () => {
    const root = await project({ '.env': `JWT_SECRET=${FAKE.password}\nPORT=3000` });
    git(root, 'init', '-q');
    git(root, 'add', '.env');
    const r = await scanSecrets({ scanRoot: root, allowlist: [] });
    expect(r.envFiles).toEqual([{ file: '.env', gitStatus: 'tracked' }]);
    expect(r.findings).toHaveLength(1);
    expect(r.findings[0]).toMatchObject({ rule: 'env-file-committed', severity: 'critical', line: 1 });
  });

  it('warns about a .env that git would pick up and accepts an ignored one', async () => {
    const root = await project({ 'server/.env': `API_KEY=${FAKE.password}`, 'client/.env.local': `SECRET_TOKEN=${FAKE.password}`, 'client/.gitignore': '.env*\n' });
    git(root, 'init', '-q');
    const r = await scanSecrets({ scanRoot: root, allowlist: [] });
    const byFile = Object.fromEntries(r.envFiles.map((e) => [e.file, e.gitStatus]));
    expect(byFile).toEqual({ 'server/.env': 'not-ignored', 'client/.env.local': 'ignored' });
    expect(r.findings.find((f) => f.file === 'server/.env')?.rule).toBe('env-file-not-ignored');
    expect(r.findings.find((f) => f.file === 'client/.env.local')).toMatchObject({ rule: 'env-file-local', severity: 'info' });
  });

  it('falls back to .gitignore files when the folder is not a git repo', async () => {
    const root = await project({ 'a/.env': `API_KEY=${FAKE.password}`, '.gitignore': 'node_modules\n.env\n', 'b/.env': `API_KEY=${FAKE.password}` });
    const r = await scanSecrets({ scanRoot: root, allowlist: [] });
    // A temp folder may sit inside some outer repo; only assert the no-git fallback when git says "not a repo".
    let inRepo = true;
    try {
      execFileSync('git', ['rev-parse', '--is-inside-work-tree'], { cwd: root, stdio: 'ignore' });
    } catch {
      inRepo = false;
    }
    if (!inRepo) expect(r.envFiles.every((e) => e.gitStatus === 'ignored')).toBe(true);
    expect(r.envFiles).toHaveLength(2);
  });

  it('treats a real-looking value in .env.example as critical', async () => {
    const root = await project({ '.env.example': `MONGODB_PASSWORD=${FAKE.password}\nPORT=3000` });
    const r = await scanSecrets({ scanRoot: root, allowlist: [] });
    expect(r.findings).toHaveLength(1);
    expect(r.findings[0]).toMatchObject({ rule: 'env-template-real-value', severity: 'critical' });
    expect(r.envFiles).toEqual([]);
  });
});

describe('scan_env_secrets: scope and limits', () => {
  it('refuses paths outside the scan root and missing roots', async () => {
    const root = await project({ 'a.js': '' });
    await expect(scanSecrets({ scanRoot: root, allowlist: [] }, { paths: ['../'] })).rejects.toThrow(/outside the allowed folder/);
    await expect(scanSecrets({ scanRoot: root, allowlist: [] }, { paths: ['nope'] })).rejects.toThrow(/does not exist/);
    await expect(scanSecrets({ scanRoot: path.join(root, 'missing'), allowlist: [] })).rejects.toThrow(/Scan root does not exist/);
  });

  it('scans only the requested sub-paths and truncates long result lists', async () => {
    const many = Array.from({ length: 12 }, () => `const k = "${FAKE.aws}";`).join('\n');
    const root = await project({ 'src/many.js': many, 'other/x.js': `const k = "${FAKE.github}";` });
    const r = await scanSecrets({ scanRoot: root, allowlist: [] }, { paths: ['src'], maxFindings: 5 });
    expect(r.findings).toHaveLength(5);
    expect(r.truncated).toBe(true);
    expect(r.summary.critical).toBe(12);
    expect(r.findings.every((f) => f.file === 'src/many.js')).toBe(true);
  });

  it('skips node_modules and lockfiles', async () => {
    const root = await project({ 'node_modules/pkg/index.js': `"${FAKE.aws}"`, 'package-lock.json': `{"k":"${FAKE.aws}"}` });
    const r = await scanSecrets({ scanRoot: root, allowlist: [] });
    expect(r.findings).toEqual([]);
  });
});
