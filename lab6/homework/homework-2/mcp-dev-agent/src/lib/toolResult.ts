// MCP tool results: a short text summary for the model plus the same data as structuredContent,
// which the SDK validates against the tool's outputSchema (slide 28, challenge C).
export function ok<T extends Record<string, unknown>>(summary: string, data: T) {
  return {
    content: [{ type: 'text' as const, text: `${summary}\n${JSON.stringify(data, null, 2)}` }],
    structuredContent: data,
  };
}

// Expected failures (refused path, origin not allowed, browser missing) go back as recoverable tool errors
// with isError: true, so the agent can read the reason and self-correct instead of the server crashing.
export function fail(err: unknown) {
  return {
    content: [{ type: 'text' as const, text: err instanceof Error ? err.message : String(err) }],
    isError: true as const,
  };
}
