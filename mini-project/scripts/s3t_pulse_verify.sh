#!/usr/bin/env bash
# Kiểm tra toàn bộ cổng chất lượng của S3T Pulse (giống slide 35). Chạy: npm run verify
set -uo pipefail
cd "$(dirname "$0")/.."
pass=0; fail=0
gate() {
  local name="$1"; shift
  printf '[%s] %s → ' "$((pass + fail + 1))" "$name"
  if "$@" >"/tmp/s3t-gate.log" 2>&1; then echo "[ĐẠT]"; pass=$((pass + 1)); else echo "[CHƯA ĐẠT]"; tail -20 /tmp/s3t-gate.log; fail=$((fail + 1)); fi
}
gate "TypeScript strict (mọi workspace + e2e)" npm run typecheck
gate "ESLint: không any, jsx-a11y strict, cấm gridfs-stream" npm run lint
gate "Vitest: contracts + api + web + mcp-audit" npm test
gate "Tương phản màu WCAG 2.2 AA" npm run contrast
gate "Không có secret, Heroku, gridfs-stream trong repo" bash -c '! grep -rnIE "AIza[0-9A-Za-z_-]{35}|mongodb(\+srv)?://[^:/ ]+:[^@ ]+@|herokuapp\.com|\"gridfs-stream\"" --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=.git --exclude-dir=bang-chung --exclude=s3t_pulse_verify.sh --exclude=eslint.config.js --exclude-dir=tools --exclude=package-lock.json .'
gate "npm audit (mức high trở lên)" npm audit --audit-level=high
if [ "${SKIP_E2E:-0}" != "1" ]; then
  gate "Playwright: a11y axe + luồng chính" npx playwright test
fi
echo
echo "Kết quả: $pass cổng đạt, $fail cổng chưa đạt"
[ "$fail" -eq 0 ]
