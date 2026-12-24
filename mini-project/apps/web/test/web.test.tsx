import type { Post } from '@s3t/contracts';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sniffImageMime } from '../src/lib/mime';
import { UploadRejected, precheck } from '../src/lib/upload';
import { feedReducer } from '../src/state/feed';
import { SampleNotice } from '../src/components/SampleNotice';
import { buildWebMcpTools, registerWebMcp } from '../src/webmcp/registerTools';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
const EXE = new Uint8Array([0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0, 4, 0, 0, 0]);

describe('kiểm tra ảnh trước khi xin chữ ký', () => {
  it('nhận đúng JPEG, PNG, WebP theo magic bytes', () => {
    expect(sniffImageMime(JPEG)).toBe('image/jpeg');
    expect(sniffImageMime(PNG)).toBe('image/png');
    expect(sniffImageMime(WEBP)).toBe('image/webp');
  });
  it('file .exe đổi tên thành .jpg bị từ chối', async () => {
    expect(sniffImageMime(EXE)).toBeNull();
    await expect(precheck(new File([EXE], 'meo.jpg', { type: 'image/jpeg' }))).rejects.toBeInstanceOf(UploadRejected);
  });
  it('ảnh lớn hơn 5 MB bị từ chối', async () => {
    const big = new File([JPEG, new Uint8Array(5 * 1024 * 1024)], 'to.jpg', { type: 'image/jpeg' });
    await expect(precheck(big)).rejects.toThrow(/5 MB/);
  });
});

const post = (over: Partial<Post>): Post => ({
  _id: '65f000000000000000000001',
  authorUid: 'u1',
  username: 'A',
  caption: 'xin chào',
  mediaUrl: 'https://res.cloudinary.com/demo/image/upload/a.jpg',
  track: 'B',
  clientRequestId: '11111111-1111-4111-8111-111111111111',
  createdAt: '2026-12-24T10:00:00.000Z',
  ...over,
});

describe('feedReducer (Split Context + useReducer)', () => {
  it('bài tới 2 lần (POST và Pusher) chỉ hiện 1 lần', () => {
    let s = feedReducer({ status: 'ready', posts: [] }, { type: 'upsert', post: post({}) });
    s = feedReducer(s, { type: 'upsert', post: post({}) });
    expect(s.posts).toHaveLength(1);
  });
  it('trùng clientRequestId dù khác _id vẫn gộp', () => {
    let s = feedReducer({ status: 'ready', posts: [post({})] }, { type: 'upsert', post: post({ _id: '65f000000000000000000002' }) });
    s = feedReducer(s, { type: 'loaded', posts: s.posts });
    expect(s.posts).toHaveLength(1);
  });
  it('bài realtime tới trước khi tải xong không bị mất khi GET trả về', () => {
    const live = post({ _id: '65f000000000000000000009', clientRequestId: '99999999-9999-4999-8999-999999999999', createdAt: '2026-12-24T12:00:00.000Z' });
    let s = feedReducer({ status: 'loading', posts: [] }, { type: 'upsert', post: live });
    s = feedReducer(s, { type: 'loaded', posts: [post({})] });
    expect(s.posts.map((p) => p._id)).toEqual([live._id, post({})._id]);
  });
  it('bài mới nhất đứng đầu', () => {
    const s = feedReducer(
      { status: 'ready', posts: [post({})] },
      { type: 'upsert', post: post({ _id: '65f000000000000000000003', clientRequestId: '22222222-2222-4222-8222-222222222222', createdAt: '2026-12-24T11:00:00.000Z' }) },
    );
    expect(s.posts[0]?._id).toBe('65f000000000000000000003');
  });
});

describe('WebMCP', () => {
  afterEach(() => vi.unstubAllGlobals());
  const client = { requestUserInteraction: <T,>(cb: () => Promise<T>) => cb() };

  it('trình duyệt chưa hỗ trợ thì không đăng ký, không lỗi', () => {
    const r = registerWebMcp({ getToken: async () => 't', askConsent: async () => true });
    expect(r.supported).toBe(false);
  });
  it('có navigator.modelContext thì đăng ký đủ 4 công cụ', () => {
    const registerTool = vi.fn();
    Object.defineProperty(navigator, 'modelContext', { value: { registerTool }, configurable: true });
    const r = registerWebMcp({ getToken: async () => 't', askConsent: async () => true });
    expect(r.supported).toBe(true);
    expect(registerTool).toHaveBeenCalledTimes(4);
    Reflect.deleteProperty(navigator, 'modelContext');
  });
  it('sign_petition: người dùng từ chối thì KHÔNG gọi API', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const askConsent = vi.fn(async () => false);
    const tool = buildWebMcpTools({ getToken: async () => 't', askConsent }).find((t) => t.name === 'sign_petition');
    const res = await tool?.execute({ petitionId: 'kien-nghi-mau' }, client);
    expect(askConsent).toHaveBeenCalledOnce();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(res?.content[0]?.text).toContain('denied');
  });
  it('sign_petition: đồng ý thì gọi API kèm Bearer token', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ _id: 'kien-nghi-mau', title: 'K', count: 5, goal: 10, signedByMe: true, alreadySigned: false }, { status: 201 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const tool = buildWebMcpTools({ getToken: async () => 'tok', askConsent: async () => true }).find((t) => t.name === 'sign_petition');
    const res = await tool?.execute({ petitionId: 'kien-nghi-mau' }, client);
    expect(res?.content[0]?.text).toContain('"count":5');
    const init = fetchMock.mock.calls[0]?.at(1);
    expect(JSON.stringify(init)).toContain('Bearer tok');
  });
  it('đầu vào sai schema (petitionId lạ) bị Zod chặn trước khi hỏi người dùng', async () => {
    const askConsent = vi.fn(async () => true);
    const tool = buildWebMcpTools({ getToken: async () => 't', askConsent }).find((t) => t.name === 'sign_petition');
    await expect(tool?.execute({ petitionId: '../admin' }, client)).rejects.toThrow();
    expect(askConsent).not.toHaveBeenCalled();
  });
});

it('nhãn Nội dung mẫu luôn hiện', () => {
  render(<SampleNotice />);
  expect(screen.getByRole('note')).toHaveTextContent('Nội dung mẫu');
});

describe('Sentry ErrorBoundary', () => {
  it('component lỗi thì hiện màn hình thay thế có nút Thử lại', async () => {
    const { AppErrorBoundary } = await import('../src/components/AppErrorBoundary');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const Boom = (): never => {
      throw new Error('lỗi thử');
    };
    render(
      <AppErrorBoundary>
        <Boom />
      </AppErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Có lỗi xảy ra');
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
    spy.mockRestore();
  });
});
