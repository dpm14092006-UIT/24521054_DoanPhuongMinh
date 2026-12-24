import { readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { McpServer } from '@modelcontextprotocol/server';
import { createTwoFilesPatch } from 'diff';
import { z } from 'zod';
import type { DevAgentConfig } from '../config.js';
import { log } from '../lib/log.js';
import { resolveInside, toPosix } from '../lib/paths.js';
import { fail, ok } from '../lib/toolResult.js';
import { applyFixers, FIX_RULES, type Change } from './a11yFixers.js';

export const TOOL_PATCH = 'propose_a11y_patch';

const PATCHABLE = new Set(['.html', '.htm', '.jsx', '.tsx']);
const MAX_BYTES = 512_000;

export const PatchInput = z.object({
  file: z.string().min(1).describe('File to patch, relative to the configured patch root (.html, .htm, .jsx or .tsx).'),
  rules: z
    .array(z.enum(FIX_RULES))
    .min(1)
    .optional()
    .describe(`Built-in fixers to run (default: all). One of: ${FIX_RULES.join(', ')}.`),
  edits: z
    .array(z.object({ find: z.string().min(1), replace: z.string() }))
    .max(20)
    .optional()
    .describe('Extra exact edits. Each "find" must occur exactly once in the file. Applied before the built-in fixers.'),
  dryRun: z.boolean().optional().describe('Only return the diff; do not write the file.'),
});
export type PatchRequest = z.infer<typeof PatchInput>;

export const PatchOutput = z.object({
  file: z.string(),
  applied: z.boolean(),
  dryRun: z.boolean(),
  changes: z.array(z.object({ rule: z.string(), description: z.string() })),
  diff: z.string(),
  bytesBefore: z.number().int(),
  bytesAfter: z.number().int(),
});
export type PatchResult = z.infer<typeof PatchOutput>;

// One write at a time: two concurrent tool calls must not interleave read-modify-write on the same file.
let writeQueue: Promise<unknown> = Promise.resolve();
function serialize<T>(job: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(job, job);
  writeQueue = next.catch(() => undefined);
  return next;
}

export async function proposePatch(config: Pick<DevAgentConfig, 'patchRoot'>, input: PatchRequest): Promise<PatchResult> {
  return serialize(async () => {
    const target = await resolveInside(config.patchRoot, input.file);
    const ext = path.extname(target).toLowerCase();
    if (!PATCHABLE.has(ext)) throw new Error(`Only ${[...PATCHABLE].join(', ')} files can be patched (got "${input.file}")`);
    const info = await stat(target).catch(() => undefined);
    if (!info?.isFile()) throw new Error(`File "${input.file}" does not exist under the patch root`);
    if (info.size > MAX_BYTES) throw new Error(`File "${input.file}" is larger than ${MAX_BYTES} bytes`);

    const before = await readFile(target, 'utf8');
    let text = before;
    const changes: Change[] = [];
    for (const [i, edit] of (input.edits ?? []).entries()) {
      const count = text.split(edit.find).length - 1;
      if (count !== 1) throw new Error(`Edit ${i + 1}: "find" text occurs ${count} times; it must occur exactly once`);
      text = text.replace(edit.find, () => edit.replace);
      changes.push({ rule: 'custom-edit', description: `Replaced ${JSON.stringify(edit.find.slice(0, 60))}` });
    }
    const fixed = applyFixers(text, input.rules ?? FIX_RULES, ext === '.jsx' || ext === '.tsx');
    changes.push(...fixed.changes);
    const after = fixed.text;

    const rel = toPosix(path.relative(config.patchRoot, target));
    const diff = before === after ? '' : createTwoFilesPatch(`a/${rel}`, `b/${rel}`, before, after, undefined, undefined, { context: 2 });
    const dryRun = input.dryRun ?? false;
    const applied = !dryRun && before !== after;
    if (applied) {
      // Atomic replace: write a temp file next to the target, then rename over it.
      const tmp = `${target}.${process.pid}.tmp`;
      await writeFile(tmp, after, 'utf8');
      await rename(tmp, target);
    }
    return { file: rel, applied, dryRun, changes, diff, bytesBefore: Buffer.byteLength(before), bytesAfter: Buffer.byteLength(after) };
  });
}

// MCP registration (Tool 3, MUTATING). readOnlyHint false + destructiveHint true tell every MCP client that this
// tool changes files; our agent also sets toolApproval: { propose_a11y_patch: 'user-approval' } for it.
export function registerProposeA11yPatch(server: McpServer, config: DevAgentConfig): void {
  server.registerTool(
    TOOL_PATCH,
    {
      title: 'Propose and apply an accessibility patch',
      description:
        'MUTATING. Fixes WCAG 2.2 AA flaws in one HTML/JSX file under the patch root (lang, title, alt text, button names, ' +
        'form labels, heading order, text contrast, plus optional exact edits) and returns the unified diff. ' +
        'Requires explicit human approval before every call.',
      inputSchema: PatchInput,
      outputSchema: PatchOutput,
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async (input) => {
      log(`${TOOL_PATCH}: file=${input.file} dryRun=${input.dryRun ?? false}`);
      try {
        const result = await proposePatch(config, input);
        const verb = result.applied ? 'Applied' : result.dryRun ? 'Previewed' : 'No change needed for';
        return ok(`${verb} ${result.changes.length} change(s) to ${result.file}.`, result);
      } catch (err) {
        return fail(err);
      }
    },
  );
}
