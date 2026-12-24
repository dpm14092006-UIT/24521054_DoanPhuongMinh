import { loadConfig } from '../src/config.js';
import { scanSecrets } from '../src/tools/scanEnvSecrets.js';

// Same scan as the MCP tool, without MCP. Usage: npm run scan -- [paths relative to SCAN_ROOT...]
// Exit code 1 when anything critical is found, so CI can use it as a gate.
const config = loadConfig();
const paths = process.argv.slice(2);
const result = await scanSecrets(config, paths.length ? { paths } : {}).catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(2);
});
for (const f of result.findings) {
  console.log(`${f.severity.toUpperCase().padEnd(8)} ${f.file}:${f.line}:${f.column}  ${f.rule}  ${f.message}  [${f.preview}]`);
}
for (const e of result.envFiles) console.log(`ENV      ${e.file}  git: ${e.gitStatus}`);
const s = result.summary;
console.log(`\n${result.filesScanned} files under ${result.root}: ${s.critical} critical, ${s.warning} warning, ${s.info} info`);
process.exit(s.critical > 0 ? 1 : 0);
