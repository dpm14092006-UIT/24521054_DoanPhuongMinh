// Lấy đối tượng WebMCP của trình duyệt.
// Chrome mới dùng document.modelContext; bản cũ (và slide) dùng navigator.modelContext.
export function getModelContext() {
  if (typeof document !== 'undefined' && document.modelContext) return document.modelContext;
  if (typeof navigator !== 'undefined' && 'modelContext' in navigator) return navigator.modelContext;
  return null;
}

// Đăng ký danh sách tool. Huỷ (abort) signal => gỡ toàn bộ tool.
export async function registerTools(tools, signal) {
  const modelContext = getModelContext();
  if (!modelContext) return false; // trình duyệt chưa hỗ trợ: app vẫn chạy bình thường cho người

  // Chrome cũ chưa hiểu { signal } nên phải gọi unregisterTool() khi dọn dẹp
  signal.addEventListener(
    'abort',
    () => {
      for (const tool of tools) {
        try {
          modelContext.unregisterTool?.(tool.name);
        } catch {
          // tool chưa kịp đăng ký: bỏ qua
        }
      }
    },
    { once: true }
  );

  for (const tool of tools) {
    if (signal.aborted) break;
    try {
      await modelContext.registerTool(tool, { signal });
    } catch (err) {
      // Bị huỷ giữa chừng (StrictMode mount thử, hoặc unmount sớm) là bình thường: không cảnh báo
      if (!signal.aborted) console.warn(`WebMCP: không đăng ký được tool ${tool.name}`, err);
    }
  }
  return true;
}
