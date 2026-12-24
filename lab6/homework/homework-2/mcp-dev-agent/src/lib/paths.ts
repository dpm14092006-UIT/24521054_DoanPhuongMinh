import { readdir, realpath } from 'node:fs/promises';
import path from 'node:path';

// Resolves `relative` against `root` and refuses anything that escapes it (../, absolute paths, symlinks out).
export async function resolveInside(root: string, relative: string): Promise<string> {
  if (relative.includes('\0')) throw new Error('Path contains a NUL byte');
  const target = path.resolve(root, relative);
  assertInside(root, target, relative);
  // Follow symlinks for paths that exist, so a link inside the root cannot point outside it.
  const realRoot = await realpath(root);
  const realTarget = await realpath(target).catch(() => target);
  assertInside(realRoot, realTarget, relative);
  return target;
}

function assertInside(root: string, target: string, shown: string): void {
  const rel = path.relative(root, target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Path "${shown}" is outside the allowed folder`);
  }
}

const SKIP_DIRS = new Set(['node_modules', '.git', 'coverage', '.vite', '.sandbox', 'test-results', 'playwright-report', '.next', '.turbo']);

// Read-only recursive walk; yields files whose name matches `accept`. Never follows directory symlinks.
export async function* walkFiles(dir: string, accept: (name: string) => boolean): AsyncGenerator<string> {
  const entries = await readdir(dir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walkFiles(full, accept);
    } else if (entry.isFile() && accept(entry.name)) {
      yield full;
    }
  }
}

// Forward slashes in tool output, so results read the same on Windows and in CI.
export const toPosix = (p: string): string => p.split(path.sep).join('/');
