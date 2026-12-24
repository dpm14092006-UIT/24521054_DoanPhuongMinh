// Đọc phản hồi dạng stream thành từng mẩu chữ. TextDecoder({stream:true}) giữ lại byte lẻ
// để chữ tiếng Việt (2 đến 3 byte UTF-8) bị cắt giữa hai gói mạng không biến thành ký tự lỗi.
export async function* readText(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  const reader = body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const piece = decoder.decode(value, { stream: true });
      if (piece) yield piece;
    }
    const tail = decoder.decode();
    if (tail) yield tail;
  } finally {
    reader.releaseLock();
  }
}
