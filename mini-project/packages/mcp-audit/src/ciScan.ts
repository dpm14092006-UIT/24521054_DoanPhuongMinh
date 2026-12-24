// Dùng lại 2 công cụ read-only của MCP audit server làm cổng CI: có secret hoặc mẫu cấm là dừng.
import { PROJECT_ROOT } from './shared';
import { checkForbidden } from './tools/checkForbiddenPatterns';
import { scanSecrets } from './tools/scanEnvSecrets';

const secrets = await scanSecrets(PROJECT_ROOT);
const forbidden = await checkForbidden(PROJECT_ROOT);
console.info(`scan_env_secrets: quét ${secrets.scanned} file, ${secrets.findings.length} phát hiện`);
for (const f of secrets.findings) console.info(`  ❌ ${f.file}:${f.line} (${f.kind})`);
console.info(`check_forbidden_patterns: quét ${forbidden.scanned} file, ${forbidden.violations.length} vi phạm`);
for (const v of forbidden.violations) console.info(`  ❌ ${v.file}:${v.line} (${v.rule})`);
const total = secrets.findings.length + forbidden.violations.length;
console.info(total ? `\nCHƯA ĐẠT: ${total} vấn đề` : '\nĐẠT: không có secret, gridfs-stream, Heroku, ReactDOM.render, firebase/compat hay any');
process.exit(total ? 1 : 0);
