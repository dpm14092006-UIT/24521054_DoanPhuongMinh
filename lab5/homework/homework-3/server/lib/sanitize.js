// Làm sạch chữ đến từ agent/chat: bỏ ký tự điều khiển, ký tự ẩn, thẻ HTML; gộp khoảng trắng
export function sanitizeText(input, maxLength = 500) {
  return String(input ?? '')
    .normalize('NFKC')
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ') // ký tự điều khiển + ký tự vô hình (zero-width, đảo chiều chữ...)
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

// Dấu hiệu prompt injection thường gặp (Anh + Việt). Không bắt được hết,
// nên đây chỉ là 1 lớp; lớp chính vẫn là cổng xác nhận của người dùng.
const INJECTION_PATTERNS = [
  /ignore (all |any )?(previous|prior|above) (instructions|rules|prompts?)/i,
  /disregard (the )?(system|previous) (prompt|instructions)/i,
  /system prompt/i,
  /you are now/i,
  /\bjailbreak\b/i,
  /bỏ qua (mọi|tất cả|các)? ?(hướng dẫn|chỉ dẫn|quy tắc)/i,
  /<\s*script/i,
  /javascript:/i,
];

export function looksLikeInjection(text) {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(String(text ?? '')));
}
