import type { ModelMessage, ToolApprovalResponse } from 'ai';
import { createQaAgent, MAX_STEPS, type QaAgentOptions, type StepBudget } from './qaAgent.js';

export interface PendingApproval {
  approvalId: string;
  toolName: string;
  input: unknown;
}

export interface QaSessionOptions extends Omit<QaAgentOptions, 'budget'> {
  prompt: string;
  // Asked once per mutating call. Return true only on an explicit human "yes".
  approve: (request: PendingApproval) => Promise<boolean>;
  maxSteps?: number;
  onStep?: (info: { step: number; toolCalls: string[]; text: string }) => void;
}

export interface QaSessionResult {
  text: string;
  stepsUsed: number;
  stoppedBy: 'finished' | 'step-budget';
  toolCalls: string[];
  approved: PendingApproval[];
  denied: PendingApproval[];
}

// Runs the agent until it finishes or the step budget is spent. Each time it pauses on a
// tool-approval-request, the human decides, and the answer goes back as a tool-approval-response.
export async function runQaSession(options: QaSessionOptions): Promise<QaSessionResult> {
  const budget: StepBudget = { used: 0, max: options.maxSteps ?? MAX_STEPS };
  const agent = createQaAgent({ ...options, budget });
  const messages: ModelMessage[] = [{ role: 'user', content: options.prompt }];
  const result: QaSessionResult = { text: '', stepsUsed: 0, stoppedBy: 'finished', toolCalls: [], approved: [], denied: [] };

  for (;;) {
    const out = await agent.generate({ messages });
    for (const step of out.steps) {
      const calls = step.toolCalls.map((c) => c.toolName);
      result.toolCalls.push(...calls);
      budget.used += 1;
      options.onStep?.({ step: budget.used, toolCalls: calls, text: step.text });
    }
    // responseMessages = results of tools approved in the previous round + every step of this call.
    // (response.messages would only hold the final step and drop the approved tool's result.)
    messages.push(...out.responseMessages);
    result.text = out.text;
    result.stepsUsed = budget.used;

    const pending = out.content.filter((part) => part.type === 'tool-approval-request');
    if (pending.length === 0) {
      // Still asking for tools when the budget ran out means the cap stopped it, not the model.
      if (budget.used >= budget.max && out.finishReason === 'tool-calls') result.stoppedBy = 'step-budget';
      return result;
    }
    if (budget.used >= budget.max) {
      result.stoppedBy = 'step-budget';
      return result;
    }
    const answers: ToolApprovalResponse[] = [];
    for (const req of pending) {
      const request: PendingApproval = { approvalId: req.approvalId, toolName: req.toolCall.toolName, input: req.toolCall.input };
      const yes = await options.approve(request);
      (yes ? result.approved : result.denied).push(request);
      answers.push({
        type: 'tool-approval-response',
        approvalId: req.approvalId,
        approved: yes,
        ...(yes ? {} : { reason: 'The developer denied this patch.' }),
      });
    }
    messages.push({ role: 'tool', content: answers });
  }
}
