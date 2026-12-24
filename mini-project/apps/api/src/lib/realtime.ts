/** Phần nhỏ nhất của Pusher server SDK mà app dùng; giúp thay bằng bản giả khi test. */
export interface Broadcaster {
  trigger(channel: string, event: string, data: unknown): Promise<unknown>;
}

export async function pusherBroadcaster(cfg: { appId: string; key: string; secret: string; cluster: string }): Promise<Broadcaster> {
  const { default: Pusher } = await import('pusher');
  return new Pusher({ ...cfg, useTLS: true });
}

/** Khi chưa có tài khoản Pusher: chỉ ghi log ra stderr để thấy sự kiện đã phát. */
export const logBroadcaster: Broadcaster = {
  async trigger(channel, event, data) {
    console.info(`[pusher:log] ${channel}/${event}`, JSON.stringify(data));
    return undefined;
  },
};
