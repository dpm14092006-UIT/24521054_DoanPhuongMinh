import { cp, rm } from 'node:fs/promises';
import path from 'node:path';
import { PACKAGE_ROOT } from '../src/config.js';

// Re-creates the disposable working copy the agent may patch: .sandbox/broken-page <- fixtures/broken-page.
const from = path.join(PACKAGE_ROOT, 'fixtures', 'broken-page');
const to = path.join(PACKAGE_ROOT, '.sandbox', 'broken-page');
await rm(to, { recursive: true, force: true });
await cp(from, to, { recursive: true });
console.error(`sandbox ready: ${to}`);
