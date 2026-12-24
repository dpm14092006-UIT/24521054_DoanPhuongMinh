// Regex rules for well-known credential formats. Each rule is anchored on a vendor prefix or a fixed shape,
// so ordinary code rarely matches. Values are never returned raw: callers mask them first.
export type Severity = 'critical' | 'warning' | 'info';

export interface SecretRule {
  id: string;
  title: string;
  severity: Severity;
  pattern: RegExp; // must be global (g) so every occurrence on a line is found
  ignore?: (match: string) => boolean; // documented placeholders and reserved example hosts
}

// <user>:<password>@<cluster>, ${VAR}, or hosts reserved for documentation (RFC 2606) and loopback.
const placeholderUri = (m: string) =>
  /[<>]|\$\{|\{\{/.test(m) || /@(?:[\w-]+\.)*(?:example\.(?:com|net|org)|localhost|127\.0\.0\.1)(?=[:/]|$)/i.test(m);

export const SECRET_RULES: readonly SecretRule[] = [
  { id: 'private-key', title: 'Private key block', severity: 'critical', pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/g },
  { id: 'aws-access-key', title: 'AWS access key id', severity: 'critical', pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { id: 'github-token', title: 'GitHub token', severity: 'critical', pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/g },
  { id: 'google-api-key', title: 'Google / Firebase API key', severity: 'critical', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { id: 'stripe-secret', title: 'Stripe secret or restricted key', severity: 'critical', pattern: /\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{16,}\b/g },
  { id: 'slack-token', title: 'Slack token', severity: 'critical', pattern: /\bxox[abprs]-[0-9A-Za-z-]{10,}\b/g },
  { id: 'llm-api-key', title: 'OpenAI / Anthropic style API key', severity: 'critical', pattern: /\bsk-(?:proj-|ant-[a-z0-9]+-)?[A-Za-z0-9_-]{32,}\b/g },
  { id: 'mongodb-uri-credentials', title: 'MongoDB URI with username and password', severity: 'critical', pattern: /mongodb(?:\+srv)?:\/\/[^\s:@/'"`]+:[^\s@/'"`]+@[^\s'"`]+/g, ignore: placeholderUri },
  { id: 'cloudinary-url', title: 'Cloudinary URL with API secret', severity: 'critical', pattern: /cloudinary:\/\/\d+:[A-Za-z0-9_-]+@[a-z0-9-]+/g, ignore: placeholderUri },
  { id: 'jwt', title: 'JSON Web Token', severity: 'warning', pattern: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  { id: 'heroku-endpoint', title: 'Legacy *.herokuapp.com endpoint', severity: 'warning', pattern: /https?:\/\/[a-z0-9-]+\.herokuapp\.com\S*/g },
];

// Identifier names that suggest the value is a credential.
export const SECRET_NAME = /(?:secret|token|passw(?:or)?d|pwd|api[_-]?key|apikey|private[_-]?key|client[_-]?secret|access[_-]?key|auth[_-]?key|credential)/i;

// Names that mention a secret but hold configuration about it (a file path, a list, a URL, a TTL...).
const NOT_A_SECRET_NAME = /(?:allow[_-]?list|deny[_-]?list|list|file|path|dir|url|endpoint|name|id|type|header|length|ttl|expires?(?:[_-]?in)?|algorithm|alg|version|count|enabled|required|placeholder|label|field|prefix|key[_-]?id)$/i;

export function isSecretName(name: string): boolean {
  return SECRET_NAME.test(name) && !NOT_A_SECRET_NAME.test(name);
}

// File names and paths are references to secrets, not secrets (e.g. "service-account.json").
export const isPathLike = (value: string): boolean => /^(?:\.{0,2}\/)?[\w.@/-]+\.(?:json|pem|key|crt|cer|p12|txt|ya?ml|env)$/i.test(value.trim());

// Test files hold fake credentials on purpose; their AST findings are reported as info.
export const isTestFile = (rel: string): boolean => /(?:^|\/)(?:tests?|__tests__|__mocks__|spec|e2e)\/|\.(?:test|spec)\.[cm]?[jt]sx?$/.test(rel);

// Obvious placeholders that are not real secrets (empty, <...>, your-..., xxx, changeme, example...).
export function isPlaceholder(value: string): boolean {
  const v = value.trim();
  if (v.length < 8) return true;
  return /^(?:<.*>|\$\{.*\}|your[-_].*|x{4,}|\*{4,}|changeme|change[-_]me|placeholder|example.*|dummy.*|test|todo|replace[-_]?me.*|\.\.\.)$/i.test(v);
}
