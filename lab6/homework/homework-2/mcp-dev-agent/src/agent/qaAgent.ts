import { randomBytes } from 'node:crypto';
import { isStepCount, ToolLoopAgent, type LanguageModel, type StopCondition, type ToolSet } from 'ai';
import { TOOL_AUDIT } from '../tools/auditWcag.js';
import { TOOL_PATCH } from '../tools/proposeA11yPatch.js';
import { TOOL_SCAN } from '../tools/scanEnvSecrets.js';

export const MAX_STEPS = 15;
export const MUTATING_TOOL = TOOL_PATCH;
export const ALLOWED_TOOLS = [TOOL_SCAN, TOOL_AUDIT, TOOL_PATCH] as const;

export const QA_INSTRUCTIONS = [
  'You are a web-dev QA agent with exactly three MCP tools.',
  `1. ${TOOL_SCAN} (read-only): find exposed secrets. Report findings by file and rule; never ask for or repeat secret values.`,
  `2. ${TOOL_AUDIT} (read-only): audit a page for WCAG 2.2 AA violations.`,
  `3. ${TOOL_PATCH} (MUTATING): fix accessibility flaws in one file. A human must approve every call;`,
  '   if a call is denied, do not retry the same patch: explain what is left instead.',
  'Work loop: audit -> patch the reported problems -> audit again to confirm the count went down.',
  'Stop when the audit reports 0 violations or nothing more can be fixed, then give a short summary:',
  'secrets found (counts by severity), violations before and after, and patches applied or denied.',
].join('\n');

// Shared step budget for one QA session. isStepCount(15) bounds each generate() call; this bound also covers
// the calls that resume the loop after a human answers an approval request, so the whole session stays <= 15.
export interface StepBudget {
  used: number;
  max: number;
}

export function sessionBudgetReached(budget: StepBudget): StopCondition<ToolSet> {
  return ({ steps }) => budget.used + steps.length >= budget.max;
}

// Only the three expected tools reach the model, whatever else a connected MCP server exposes.
export function pickAllowedTools(tools: ToolSet): ToolSet {
  const picked: ToolSet = {};
  for (const name of ALLOWED_TOOLS) {
    const t = tools[name];
    if (t) picked[name] = t;
  }
  return picked;
}

export interface QaAgentOptions {
  model: LanguageModel;
  tools: ToolSet;
  budget?: StepBudget;
  approvalSecret?: Uint8Array | string;
}

// Bounded, human-in-the-loop QA agent (slide 20 governance spec, slide 27 contract):
// - stopWhen: isStepCount(15) caps runaway loops;
// - toolApproval marks propose_a11y_patch as 'user-approval': the loop pauses and returns a
//   tool-approval-request instead of executing it, and no file changes until a human says yes;
// - approval requests are HMAC-signed, so a forged "approved" message from a client is rejected.
export function createQaAgent(options: QaAgentOptions): ToolLoopAgent<never, ToolSet> {
  const budget = options.budget ?? { used: 0, max: MAX_STEPS };
  return new ToolLoopAgent({
    model: options.model,
    instructions: QA_INSTRUCTIONS,
    tools: pickAllowedTools(options.tools),
    stopWhen: [isStepCount(MAX_STEPS), sessionBudgetReached(budget)],
    toolApproval: { [MUTATING_TOOL]: 'user-approval' },
    experimental_toolApprovalSecret: options.approvalSecret ?? randomBytes(32),
  });
}
