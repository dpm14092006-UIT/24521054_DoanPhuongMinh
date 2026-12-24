import { execFile } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { parse, type ParserPlugin } from '@babel/parser';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { AllowedKey, DevAgentConfig } from '../config.js';
import { log } from '../lib/log.js';
import { fingerprint, maskSecret } from '../lib/mask.js';
import { resolveInside, toPosix, walkFiles } from '../lib/paths.js';
import { fail, ok } from '../lib/toolResult.js';
import { isPathLike, isPlaceholder, isSecretName, isTestFile, SECRET_NAME, SECRET_RULES, type Severity } from './secretRules.js';

const run = promisify(execFile);

export const TOOL_SCAN = 'scan_env_secrets';

const SOURCE_EXT = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mts', '.cts']);
const TEXT_EXT = new Set([...SOURCE_EXT, '.json', '.html', '.yml', '.yaml', '.toml', '.md', '.txt', '.vue', '.svelte', '.css', '.ini', '.cfg', '.conf']);
const SKIP_FILES = new Set(['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'secret-allowlist.json']);
const MAX_FILE_BYTES = 1_000_000;

const isEnvFile = (name: string) => name === '.env' || (name.startsWith('.env.') && !isEnvTemplate(name));
const isEnvTemplate = (name: string) => /^\.env\.(?:example|sample|template|dist)$/.test(name);
const accept = (name: string) =>
  !SKIP_FILES.has(name) && (isEnvFile(name) || isEnvTemplate(name) || TEXT_EXT.has(path.extname(name).toLowerCase()));

export const FindingSchema = z.object({
  file: z.string(),
  line: z.number().int(),
  column: z.number().int(),
  rule: z.string(),
  severity: z.enum(['critical', 'warning', 'info']),
  detector: z.enum(['regex', 'ast', 'env']),
  message: z.string(),
  preview: z.string(), // masked, never the raw value
});
export type Finding = z.infer<typeof FindingSchema>;

export const EnvFileSchema = z.object({
  file: z.string(),
  gitStatus: z.enum(['tracked', 'ignored', 'not-ignored', 'unknown']),
});

export const ScanInput = z.object({
  paths: z
    .array(z.string().min(1))
    .max(20)
    .optional()
    .describe('Folders or files relative to the configured scan root. Default: the whole scan root.'),
  maxFindings: z.number().int().min(1).max(1000).optional().describe('Cap on returned findings (default 200).'),
});

export const ScanOutput = z.object({
  root: z.string(),
  filesScanned: z.number().int(),
  findings: z.array(FindingSchema),
  truncated: z.boolean(),
  envFiles: z.array(EnvFileSchema),
  summary: z.object({ critical: z.number().int(), warning: z.number().int(), info: z.number().int() }),
});
export type ScanResult = z.infer<typeof ScanOutput>;

interface Ctx {
  root: string;
  allowlist: AllowedKey[];
  findings: Finding[];
  seen: Set<string>;
}

function add(ctx: Ctx, f: Omit<Finding, 'preview'> & { value: string }): void {
  const key = `${f.file}:${f.line}:${f.column}:${f.rule}`;
  if (ctx.seen.has(key)) return;
  ctx.seen.add(key);
  const allowed = ctx.allowlist.find((a) => a.fingerprint === fingerprint(f.value));
  const { value, ...rest } = f;
  ctx.findings.push({
    ...rest,
    severity: allowed ? 'info' : f.severity,
    message: allowed ? `${f.message} (allow-listed: ${allowed.reason})` : f.message,
    preview: maskSecret(value),
  });
}

// 1) Regex pass: vendor-shaped credentials anywhere in a text file.
function regexPass(ctx: Ctx, rel: string, text: string): void {
  const lines = text.split(/\r?\n/);
  lines.forEach((lineText, i) => {
    for (const rule of SECRET_RULES) {
      for (const m of lineText.matchAll(rule.pattern)) {
        if (rule.ignore?.(m[0])) continue;
        add(ctx, {
          file: rel,
          line: i + 1,
          column: (m.index) + 1,
          rule: rule.id,
          severity: rule.severity,
          detector: 'regex',
          message: rule.title,
          value: m[0],
        });
      }
    }
  });
}

interface AstNode {
  type: string;
  loc?: { start: { line: number; column: number } } | null;
  [key: string]: unknown;
}

const isNode = (v: unknown): v is AstNode => typeof v === 'object' && v !== null && typeof (v as { type?: unknown }).type === 'string';

function keyName(node: unknown): string | undefined {
  if (!isNode(node)) return undefined;
  if (node.type === 'Identifier' && typeof node['name'] === 'string') return node['name'];
  if (node.type === 'StringLiteral' && typeof node['value'] === 'string') return node['value'];
  if (node.type === 'MemberExpression' || node.type === 'OptionalMemberExpression') return keyName(node['property']);
  return undefined;
}

function literalValue(node: unknown): string | undefined {
  if (!isNode(node)) return undefined;
  if (node.type === 'StringLiteral' && typeof node['value'] === 'string') return node['value'];
  if (node.type === 'TemplateLiteral') {
    const exprs = node['expressions'];
    const quasis = node['quasis'];
    if (Array.isArray(exprs) && exprs.length === 0 && Array.isArray(quasis) && quasis.length === 1) {
      const cooked = (quasis[0] as { value?: { cooked?: unknown } }).value?.cooked;
      return typeof cooked === 'string' ? cooked : undefined;
    }
  }
  return undefined;
}

// 2) AST pass (Babel): credential-named identifiers bound to string literals, and client-exposed secret env vars.
function astPass(ctx: Ctx, rel: string, text: string): void {
  const ext = path.extname(rel).toLowerCase();
  const plugins: ParserPlugin[] = ext === '.ts' || ext === '.mts' || ext === '.cts' ? ['typescript'] : ['typescript', 'jsx'];
  let program: unknown;
  try {
    program = parse(text, { sourceType: 'unambiguous', errorRecovery: true, plugins });
  } catch {
    return; // unparsable file: the regex pass still covered it
  }
  const report = (name: string, valueNode: unknown, at: AstNode) => {
    const value = literalValue(valueNode);
    if (value === undefined || !isSecretName(name) || isPlaceholder(value) || isPathLike(value)) return;
    const pos = at.loc?.start ?? { line: 1, column: 0 };
    const inTest = isTestFile(rel);
    add(ctx, {
      file: rel,
      line: pos.line,
      column: pos.column + 1,
      rule: 'hardcoded-credential',
      severity: inTest ? 'info' : 'warning',
      detector: 'ast',
      message: inTest
        ? `"${name}" holds a hard-coded string in a test file (expected for fakes; make sure it is not a real key)`
        : `"${name}" is assigned a hard-coded string; load it from the environment instead`,
      value,
    });
  };
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!isNode(node)) return;
    switch (node.type) {
      case 'VariableDeclarator': {
        const name = keyName(node['id']);
        if (name) report(name, node['init'], node);
        break;
      }
      case 'ObjectProperty':
      case 'ClassProperty': {
        const name = keyName(node['key']);
        if (name) report(name, node['value'], node);
        break;
      }
      case 'AssignmentExpression': {
        const name = keyName(node['left']);
        if (name) report(name, node['right'], node);
        break;
      }
      case 'MemberExpression': {
        // import.meta.env.VITE_*SECRET* is inlined into the browser bundle by Vite.
        const prop = keyName(node['property']);
        const object = node['object'];
        if (prop && /^(?:VITE_|NEXT_PUBLIC_|REACT_APP_)/.test(prop) && SECRET_NAME.test(prop) && isNode(object) && keyName(object) === 'env') {
          const pos = node.loc?.start ?? { line: 1, column: 0 };
          // Firebase web config keys identify the project and are public by design (security comes from rules).
          const firebaseWebKey = /FIREBASE_(?:WEB_)?API_?KEY$/.test(prop);
          add(ctx, {
            file: rel,
            line: pos.line,
            column: pos.column + 1,
            rule: 'client-exposed-secret-env',
            severity: firebaseWebKey ? 'info' : 'warning',
            detector: 'ast',
            message: firebaseWebKey
              ? `${prop} ships to the browser; Firebase web keys are public by design, so protect data with Security Rules and App Check`
              : `${prop} is a public build-time variable: anything in it ships to every browser`,
            value: prop,
          });
        }
        break;
      }
      default:
        break;
    }
    for (const [k, child] of Object.entries(node)) {
      if (k !== 'loc' && k !== 'start' && k !== 'end' && typeof child === 'object' && child !== null) visit(child);
    }
  };
  visit(program);
}

async function gitStatusOf(root: string, file: string): Promise<z.infer<typeof EnvFileSchema>['gitStatus']> {
  const opts = { cwd: root, timeout: 5000, windowsHide: true };
  try {
    await run('git', ['rev-parse', '--is-inside-work-tree'], opts);
  } catch {
    return gitignoreFallback(root, file);
  }
  try {
    await run('git', ['ls-files', '--error-unmatch', '--', file], opts);
    return 'tracked';
  } catch {
    /* not tracked */
  }
  try {
    await run('git', ['check-ignore', '-q', '--', file], opts);
    return 'ignored';
  } catch {
    return 'not-ignored';
  }
}

// Without git: look for a .gitignore line that covers .env files, from the file's folder up to the scan root.
async function gitignoreFallback(root: string, file: string): Promise<'ignored' | 'not-ignored' | 'unknown'> {
  const name = path.basename(file);
  let dir = path.dirname(path.resolve(root, file));
  let sawGitignore = false;
  for (;;) {
    const content = await readFile(path.join(dir, '.gitignore'), 'utf8').catch(() => undefined);
    if (content !== undefined) {
      sawGitignore = true;
      const patterns = content.split(/\r?\n/).map((l) => l.trim().replace(/^\//, '')).filter((l) => l && !l.startsWith('#'));
      if (patterns.some((p) => p === name || p === '.env*' || p === '*.env' || (p === '.env.*' && name !== '.env') || p === '**/.env')) {
        return 'ignored';
      }
    }
    if (path.relative(root, dir) === '' || dir === path.dirname(dir)) break;
    dir = path.dirname(dir);
  }
  return sawGitignore ? 'not-ignored' : 'unknown';
}

// 3) .env pass: real values in env files and templates, plus whether git would commit the file.
async function envPass(ctx: Ctx, rel: string, text: string, envFiles: z.infer<typeof EnvFileSchema>[]): Promise<void> {
  const name = path.basename(rel);
  const template = isEnvTemplate(name);
  const gitStatus = template ? 'tracked' : await gitStatusOf(ctx.root, rel);
  if (!template) envFiles.push({ file: rel, gitStatus });
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, i) => {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(raw);
    if (!m) return;
    const key = m[1] ?? '';
    const value = (m[2] ?? '').replace(/\s+#.*$/, '').replace(/^(['"])(.*)\1$/, '$2').trim();
    if (!isSecretName(key) || isPlaceholder(value) || isPathLike(value)) return;
    const base = { file: rel, line: i + 1, column: 1, detector: 'env' as const, value };
    if (template) {
      add(ctx, { ...base, rule: 'env-template-real-value', severity: 'critical', message: `${key} in a committed template file holds what looks like a real value` });
    } else if (gitStatus === 'tracked') {
      add(ctx, { ...base, rule: 'env-file-committed', severity: 'critical', message: `${key} is in ${name}, which git is tracking: rotate the secret and remove the file from the repo` });
    } else if (gitStatus === 'not-ignored' || gitStatus === 'unknown') {
      add(ctx, { ...base, rule: 'env-file-not-ignored', severity: 'warning', message: `${key} is in ${name}, which no .gitignore rule covers: the next "git add ." would commit it` });
    } else {
      add(ctx, { ...base, rule: 'env-file-local', severity: 'info', message: `${key} is set in ${name}, which git ignores (expected for local config)` });
    }
  });
}

const SEVERITY_ORDER: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };

// Core scan, shared by the MCP tool and the CLI script. Read-only: it never writes, moves or deletes.
export async function scanSecrets(
  config: Pick<DevAgentConfig, 'scanRoot' | 'allowlist'>,
  input: z.infer<typeof ScanInput> = {},
): Promise<ScanResult> {
  const root = config.scanRoot;
  const rootInfo = await stat(root).catch(() => undefined);
  if (!rootInfo?.isDirectory()) throw new Error(`Scan root does not exist: ${toPosix(root)} (set SCAN_ROOT)`);
  const ctx: Ctx = { root, allowlist: config.allowlist, findings: [], seen: new Set() };
  const envFiles: z.infer<typeof EnvFileSchema>[] = [];
  const files = new Set<string>();
  for (const p of input.paths ?? ['.']) {
    const target = await resolveInside(root, p);
    const info = await stat(target).catch(() => undefined);
    if (!info) throw new Error(`Path "${p}" does not exist under the scan root`);
    if (info.isFile()) files.add(target);
    else for await (const f of walkFiles(target, accept)) files.add(f);
  }
  let filesScanned = 0;
  for (const file of [...files].sort()) {
    const info = await stat(file);
    if (info.size > MAX_FILE_BYTES) continue;
    const text = await readFile(file, 'utf8');
    if (text.includes('\0')) continue; // binary
    filesScanned += 1;
    const rel = toPosix(path.relative(root, file));
    const name = path.basename(file);
    regexPass(ctx, rel, text);
    if (SOURCE_EXT.has(path.extname(name).toLowerCase())) astPass(ctx, rel, text);
    if (isEnvFile(name) || isEnvTemplate(name)) await envPass(ctx, rel, text, envFiles);
  }
  const sorted = ctx.findings.sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || a.file.localeCompare(b.file) || a.line - b.line,
  );
  const max = input.maxFindings ?? 200;
  const summary = { critical: 0, warning: 0, info: 0 };
  for (const f of sorted) summary[f.severity] += 1;
  return { root: toPosix(root), filesScanned, findings: sorted.slice(0, max), truncated: sorted.length > max, envFiles, summary };
}

// MCP registration (Tool 1). readOnlyHint: the agent may call it on its own without asking the human.
export function registerScanEnvSecrets(server: McpServer, config: DevAgentConfig): void {
  server.registerTool(
    TOOL_SCAN,
    {
      title: 'Scan for exposed secrets',
      description:
        'Read-only AST + regex scanner. Looks for exposed API keys, unmasked tokens and .env files that git tracks or does not ignore, ' +
        'inside the configured scan root only. Values are always masked in the result.',
      inputSchema: ScanInput,
      outputSchema: ScanOutput,
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (input) => {
      log(`${TOOL_SCAN}: paths=${JSON.stringify(input.paths ?? ['.'])}`);
      try {
        const result = await scanSecrets(config, input);
        const s = result.summary;
        return ok(`Scanned ${result.filesScanned} files: ${s.critical} critical, ${s.warning} warning, ${s.info} info.`, result);
      } catch (err) {
        return fail(err);
      }
    },
  );
}
