import { createHash } from 'node:crypto';

// Never echo a secret back to the model, a terminal or a log: keep 4 characters and the length.
export function maskSecret(value: string): string {
  const v = value.trim();
  if (v.length <= 8) return `${'*'.repeat(v.length)} (${v.length} chars)`;
  return `${v.slice(0, 4)}${'*'.repeat(6)} (${v.length} chars)`;
}

// Stable 12-hex id for a secret, used by secret-allowlist.json so reviewers never store the key itself.
export function fingerprint(value: string): string {
  return createHash('sha256').update(value.trim()).digest('hex').slice(0, 12);
}
