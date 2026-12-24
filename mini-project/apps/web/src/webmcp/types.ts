/** Kiểu tối thiểu cho WebMCP (navigator.modelContext). Trình duyệt chưa có thì tính năng tự tắt. */
export interface ModelContextClient {
  requestUserInteraction<T>(callback: () => Promise<T>): Promise<T>;
}

export interface WebMcpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean };
  execute: (input: Record<string, unknown>, client: ModelContextClient) => Promise<{ content: Array<{ type: 'text'; text: string }> }>;
}

export interface ModelContext {
  registerTool(tool: WebMcpTool): void;
  unregisterTool?(name: string): void;
}

export function getModelContext(): ModelContext | null {
  const nav: Navigator & { modelContext?: ModelContext } = navigator;
  return nav.modelContext ?? null;
}
