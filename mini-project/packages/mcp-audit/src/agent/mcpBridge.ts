import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { dynamicTool, jsonSchema, tool, type ToolSet } from 'ai';
import { z } from 'zod';
import { createAuditServer } from '../server';
import { PatchInput } from '../tools/proposeA11yPatch';

/** Nối agent với MCP server trong cùng tiến trình (không cần mạng). */
export async function connectInMemory({ readOnly }: { readOnly: boolean }) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const server = createAuditServer({ readOnly });
  await server.connect(serverSide);
  const client = new Client({ name: 's3t-qa-agent', version: '2.0.0' });
  await client.connect(clientSide);
  return { client, close: async () => { await client.close(); await server.close(); } };
}

const JsonSchemaObject = z.record(z.string(), z.unknown());

/**
 * Biến công cụ MCP thành công cụ AI SDK. Công cụ ghi dùng lại schema Zod PatchInput
 * để AI SDK kiểm tra đầu vào TRƯỚC khi gửi sang server (server kiểm tra lần nữa).
 */
export async function mcpToolsForAgent(client: Client): Promise<ToolSet> {
  const { tools } = await client.listTools();
  const set: ToolSet = {};
  for (const t of tools) {
    const call = async (input: unknown) => {
      const res = await client.callTool({ name: t.name, arguments: z.record(z.string(), z.unknown()).parse(input) });
      if (res.isError) throw new Error(JSON.stringify(res.content));
      return res.structuredContent ?? res.content;
    };
    set[t.name] =
      t.name === 'propose_a11y_patch'
        ? tool({ description: t.description ?? '', inputSchema: PatchInput, execute: call })
        : dynamicTool({ description: t.description ?? '', inputSchema: jsonSchema(JsonSchemaObject.parse(t.inputSchema)), execute: call });
  }
  return set;
}
