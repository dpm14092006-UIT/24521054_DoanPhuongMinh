import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// Package root of Homework 2; every relative setting is resolved from here, whatever the cwd is.
// (src/config.ts -> one level up; dist/src/config.js -> two levels up.)
const here = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(here, here.includes(`${path.sep}dist${path.sep}`) ? '../..' : '..');

const originList = z
  .string()
  .transform((raw) => raw.split(',').map((o) => o.trim()).filter(Boolean))
  .pipe(z.array(z.url({ protocol: /^https?$/ })).min(1))
  .transform((list) => [...new Set(list.map((o) => new URL(o).origin))]);

// Env contract (validated once at startup). Unknown keys are ignored; bad values fail fast with a clear message.
const EnvSchema = z.object({
  SCAN_ROOT: z.string().trim().min(1).default('../../homework-1'),
  PATCH_ROOT: z.string().trim().min(1).default('.sandbox/broken-page'),
  AUDIT_ALLOWED_ORIGINS: originList.default(['http://127.0.0.1:5180', 'http://localhost:5173']),
  SECRET_ALLOWLIST: z.string().trim().min(1).default('secret-allowlist.json'),
  CHROME_PATH: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined)),
  MCP_HTTP_PORT: z.coerce.number().int().min(1).max(65_535).default(3333),
  MCP_ALLOWED_ORIGINS: originList.default(['http://127.0.0.1', 'http://localhost']),
});

const AllowlistSchema = z.array(
  z.object({
    fingerprint: z.string().regex(/^[0-9a-f]{12}$/, 'fingerprint must be 12 lowercase hex chars'),
    reason: z.string().trim().min(1),
  }),
);
export type AllowedKey = z.infer<typeof AllowlistSchema>[number];

export interface DevAgentConfig {
  scanRoot: string; // scan_env_secrets may only read inside this folder
  patchRoot: string; // propose_a11y_patch may only write inside this folder
  auditAllowedOrigins: string[]; // audit_wcag_route may only open these origins
  chromePath: string | undefined;
  allowlist: AllowedKey[]; // human-reviewed public keys, reported as info instead of critical
  httpPort: number;
  httpAllowedOrigins: string[]; // Streamable HTTP: browser Origins allowed to call the server
}

function loadAllowlist(file: string): AllowedKey[] {
  if (!existsSync(file)) return [];
  const parsed = AllowlistSchema.safeParse(JSON.parse(readFileSync(file, 'utf8')));
  if (!parsed.success) throw new Error(`${file}: ${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

// Read once at startup. The server never takes scope from a tool call, so a model cannot widen its own reach.
export function loadConfig(env: NodeJS.ProcessEnv = process.env, root: string = PACKAGE_ROOT): DevAgentConfig {
  // Empty strings in .env mean "use the default".
  const cleaned = Object.fromEntries(Object.entries(env).filter(([, v]) => v !== undefined && v.trim() !== ''));
  const parsed = EnvSchema.safeParse(cleaned);
  if (!parsed.success) throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
  const e = parsed.data;
  const fromRoot = (p: string) => path.resolve(root, p);
  return {
    scanRoot: fromRoot(e.SCAN_ROOT),
    patchRoot: fromRoot(e.PATCH_ROOT),
    auditAllowedOrigins: e.AUDIT_ALLOWED_ORIGINS,
    chromePath: e.CHROME_PATH,
    allowlist: loadAllowlist(fromRoot(e.SECRET_ALLOWLIST)),
    httpPort: e.MCP_HTTP_PORT,
    httpAllowedOrigins: e.MCP_ALLOWED_ORIGINS,
  };
}
