import { ToolLoopAgent, isStepCount, type LanguageModel, type ToolSet } from 'ai';

/** Trần số bước: agent tự dừng dù mô hình còn muốn gọi công cụ (chống vòng lặp tốn tiền). */
export const MAX_STEPS = 15;

export const QA_INSTRUCTIONS = `Bạn là QA agent của S3T Pulse.
1. Gọi check_forbidden_patterns và scan_env_secrets trên toàn repo.
2. Gọi audit_wcag_route cho từng route được giao.
3. Với lỗi a11y sửa được, gọi propose_a11y_patch (sẽ chờ người duyệt).
4. Kết thúc bằng bản tóm tắt tiếng Việt: lỗi nào, file nào, mức độ.`;

/**
 * ToolLoopAgent + stopWhen + toolApproval.
 * propose_a11y_patch luôn ở trạng thái 'user-approval': agent dừng và trả yêu cầu duyệt,
 * công cụ KHÔNG chạy cho tới khi người dùng gửi tool-approval-response approved.
 */
export function createQaAgent(model: LanguageModel, tools: ToolSet) {
  return new ToolLoopAgent({
    model,
    instructions: QA_INSTRUCTIONS,
    tools,
    stopWhen: isStepCount(MAX_STEPS),
    toolApproval: { propose_a11y_patch: { type: 'user-approval', reason: 'Ghi file đề xuất vào .patches/ cần người duyệt' } },
  });
}
