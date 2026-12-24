#!/usr/bin/env bash
# Tên script theo slide 45. Logic nằm trong verify.mjs để Windows cũng chạy được.
cd "$(dirname "$0")/.." && exec node scripts/verify.mjs
