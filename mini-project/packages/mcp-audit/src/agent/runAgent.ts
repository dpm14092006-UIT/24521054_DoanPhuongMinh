import { createQaAgent } from './qaAgent';
import { connectInMemory, mcpToolsForAgent } from './mcpBridge';

/**
 * Chạy thật cần một provider AI SDK (ví dụ @ai-sdk/google) và khoá trong .env.
 * Ở đây dùng tên model dạng chuỗi qua AI Gateway: đặt AI_GATEWAY_API_KEY trước khi chạy.
 */
const modelId = process.env.QA_MODEL;
if (!modelId) {
  console.error('Thiếu QA_MODEL (ví dụ google/gemini-2.5-flash) và AI_GATEWAY_API_KEY. Xem HUONG-DAN.md mục MCP.');
  process.exit(1);
}
const { client, close } = await connectInMemory({ readOnly: false });
try {
  const agent = createQaAgent(modelId, await mcpToolsForAgent(client));
  const result = await agent.generate({ prompt: `Kiểm tra repo và route ${process.env.QA_ROUTE ?? 'http://localhost:4173/'}` });
  console.info(result.text);
  const pending = result.content.filter((p) => p.type === 'tool-approval-request');
  if (pending.length) console.info(`Có ${pending.length} đề xuất sửa đang chờ duyệt (chưa ghi gì).`);
  console.info(`Số bước: ${result.steps.length}`);
} finally {
  await close();
}
