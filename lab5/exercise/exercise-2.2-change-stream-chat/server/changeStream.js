import { Message } from "./models/Message.js";

const MAX_RETRY_MS = 30_000;

export function startChangeStream(pusherClient) {
  let stream;
  let resumeToken;
  let reconnectTimer;
  let stopped = false;
  let retryCount = 0;

  function scheduleReconnect(error) {
    if (stopped || reconnectTimer) return;
    if (error) console.error("Message Change Stream disconnected:", error.message);
    stream?.removeAllListeners();
    stream?.close().catch(() => {});
    stream = undefined;

    const base = Math.min(MAX_RETRY_MS, 500 * (2 ** retryCount));
    const delay = base + Math.round(Math.random() * 250);
    retryCount += 1;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = undefined;
      openStream();
    }, delay);
  }

  function openStream() {
    if (stopped) return;
    try {
      stream = Message.watch(
        [{ $match: { operationType: "insert" } }],
        resumeToken ? { resumeAfter: resumeToken } : {},
      );
      stream.on("change", async (change) => {
        resumeToken = change._id;
        retryCount = 0;
        const doc = change.fullDocument;
        if (!doc || !pusherClient) return;

        try {
          await pusherClient.trigger(`room-${doc.roomId}`, "chat-message", {
            _id: doc._id.toString(),
            roomId: doc.roomId,
            text: doc.text,
            senderName: doc.senderName,
            role: doc.role,
            createdAt: doc.createdAt,
          });
        } catch (error) {
          console.error("Pusher broadcast failed:", error.message);
        }
      });
      stream.on("error", scheduleReconnect);
      stream.on("close", () => scheduleReconnect());
    } catch (error) {
      scheduleReconnect(error);
    }
  }

  openStream();
  return () => {
    stopped = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    stream?.removeAllListeners();
    stream?.close().catch(() => {});
  };
}
