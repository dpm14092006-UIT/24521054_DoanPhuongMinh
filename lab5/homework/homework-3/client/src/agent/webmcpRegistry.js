import { fetchBanTimeline, fetchTelemetry, stageAppeal } from '../api/agent.js';
import { appealInput, parseOrThrow, reelIdInput, toInputSchema } from './schemas.js';
import { looksLikeInjection, sanitizeText } from './sanitize.js';

// Hỏi người dùng trước khi ghi dữ liệu.
// - Spec WebMCP bản cũ: execute(input, client) và client.requestUserInteraction(callback)
// - Chrome hiện tại: execute(input, { signal }) và không còn requestUserInteraction
//   => trang tự hiện hộp xác nhận của mình.
async function askHuman(context, requestConsent, request) {
  if (typeof context?.requestUserInteraction === 'function') {
    return context.requestUserInteraction(() => requestConsent(request));
  }
  return requestConsent(request);
}

export function createEvidenceTools({ requestConsent, onAppealStaged }) {
  return [
    {
      name: 'queryEvidenceTelemetry',
      description:
        'Returns fps stability, vertical weapon recoil (degrees) and desync offset (ms) ' +
        'for one evidence reel. Values are simulated demo data.',
      inputSchema: toInputSchema(reelIdInput),
      annotations: { readOnlyHint: true },
      async execute(input, context) {
        const { reelId } = parseOrThrow(reelIdInput, input);
        const data = await fetchTelemetry(reelId, context?.signal);
        return JSON.stringify(data);
      },
    },
    {
      name: 'compareBanTimeline',
      description:
        'Compares when an evidence reel was recorded against the official ban timeline ' +
        '(KRAFTON permanent ban announced 2026-09-23).',
      inputSchema: toInputSchema(reelIdInput),
      annotations: { readOnlyHint: true },
      async execute(input, context) {
        const { reelId } = parseOrThrow(reelIdInput, input);
        const data = await fetchBanTimeline(reelId, context?.signal);
        return JSON.stringify(data);
      },
    },
    {
      name: 'draftCommunityAppeal',
      description:
        'Stages a community appeal draft for one reel. Requires explicit user confirmation ' +
        'in the page; nothing is published or sent anywhere.',
      inputSchema: toInputSchema(appealInput),
      annotations: { readOnlyHint: false, consequentialHint: true },
      async execute(input, context) {
        // 1. Kiểm tra kiểu dữ liệu bằng Zod
        const data = parseOrThrow(appealInput, input);

        // 2. Chặn prompt injection trên chữ gốc, rồi làm sạch
        if (looksLikeInjection(data.message)) {
          throw new Error('Rejected: the message looks like a prompt-injection attempt');
        }
        const message = sanitizeText(data.message);

        // 3. Cổng xác nhận: chưa có "Đồng ý" thì KHÔNG gọi API
        const approved = await askHuman(context, requestConsent, {
          title: 'AI agent muốn tạo bản nháp kháng nghị',
          details: [
            ['Clip (reelId)', data.reelId],
            ['Nội dung', message],
            ['fps', data.verifiedData.fps],
            ['verticalRecoilDeg', data.verifiedData.verticalRecoilDeg],
            ['syncOffsetMs', data.verifiedData.syncOffsetMs],
          ],
        });
        if (!approved) {
          throw new Error('User declined: the appeal was not staged');
        }

        // 4. Người dùng đã đồng ý => mới ghi
        const draft = await stageAppeal(
          { ...data, message, source: 'agent' },
          context?.signal
        );
        onAppealStaged(draft);
        return JSON.stringify({ status: 'staged', draftId: draft._id });
      },
    },
  ];
}
