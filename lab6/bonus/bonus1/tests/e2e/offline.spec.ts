import AxeBuilder from '@axe-core/playwright';
import { type BrowserContext, type Page, expect, test } from '@playwright/test';

// API, Cloudinary và Firebase đều được giả lập. IndexedDB, sự kiện online/offline và giao diện là thật.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const CORS = { 'access-control-allow-origin': '*' };

type Saved = Record<string, unknown> & { clientRequestId: string };
interface Fake {
  posts: Saved[];
  postRequests: string[];
  mode: 'ok' | 'offline' | 'server-down' | 'lose-response' | 'reject';
}

async function fakeBackend(page: Page): Promise<Fake> {
  const fake: Fake = { posts: [], postRequests: [], mode: 'ok' };
  const down = () => fake.mode === 'offline';

  await page.route('**/api/v2/media/sign', (route) => {
    if (down()) return route.abort('internetdisconnected');
    if (fake.mode === 'server-down') return route.fulfill({ status: 503, json: {} });
    return route.fulfill({ json: { uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload', fields: {}, ttl: 3600 } });
  });
  await page.route('https://api.cloudinary.com/**', (route) =>
    down() ? route.abort('internetdisconnected') : route.fulfill({ headers: CORS, json: { secure_url: 'https://res.cloudinary.com/demo/image/upload/a.png' } }));
  await page.route('https://res.cloudinary.com/**', (route) => route.fulfill({ contentType: 'image/png', body: PNG }));
  await page.route('**/api/v2/posts', (route) => {
    if (down()) return route.abort('internetdisconnected');
    if (route.request().method() === 'GET') return route.fulfill({ json: fake.posts });
    const body = route.request().postDataJSON() as Saved;
    fake.postRequests.push(body.clientRequestId);
    if (fake.mode === 'reject') return route.fulfill({ status: 400, json: {} });
    // Giống server thật: trùng clientRequestId thì trả lại bài cũ với mã 200.
    const old = fake.posts.find((p) => p.clientRequestId === body.clientRequestId);
    const saved = old ?? { ...body, _id: `server-${fake.posts.length + 1}`, authorUid: 'u1', username: 'Minh (demo)', createdAt: new Date().toISOString() };
    if (!old) fake.posts.unshift(saved);
    if (fake.mode === 'lose-response') return route.abort('connectionreset');
    return route.fulfill({ status: old ? 200 : 201, json: saved });
  });
  return fake;
}

async function goOffline(context: BrowserContext, fake: Fake) {
  fake.mode = 'offline';
  await context.setOffline(true);
}
async function goOnline(context: BrowserContext, fake: Fake) {
  fake.mode = 'ok';
  await context.setOffline(false);
}

// Đợi tải xong rồi mới ngắt mạng, nếu không chính lần tải đầu sẽ bị lỗi.
async function open(page: Page) {
  await page.goto('/');
  await expect(page.getByText('Chưa có bài nào.')).toBeVisible();
  await expect(page.getByTestId('streak')).toBeVisible();
}

async function send(page: Page, caption: string) {
  await page.getByLabel('Mô tả').fill(caption);
  await page.getByLabel(/^Ảnh/).setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG });
  await page.getByRole('button', { name: 'Đăng bài' }).click();
}

const drafts = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ clientRequestId: string; uid: string; caption: string; createdAt: string; file: string }[]>((resolve, reject) => {
        const open = indexedDB.open('lab6-offline', 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction('drafts').objectStore('drafts').getAll();
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result.map((d) => ({ ...d, file: `${d.file.name} (${d.file.type}, ${d.file.size} byte)` })));
          };
        };
      }),
  );

const feed = (page: Page) => page.getByRole('region', { name: 'Bảng tin' }).getByRole('article');

// SHOTS=1 thì chụp đúng màn hình app đang hiển thị, không chèn thêm chữ.
async function shot(page: Page, name: string) {
  if (!process.env.SHOTS) return;
  await page.getByRole('region', { name: 'Bảng tin' }).evaluate((el) => el.scrollIntoView());
  await page.screenshot({ path: `screenshots/mock-${name}.png` });
}

let problems: string[];
test.beforeEach(({ page }) => {
  problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  // Trình duyệt tự ghi lỗi "Failed to load resource" khi mất mạng; đó không phải lỗi của app.
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !m.text().startsWith('Failed to load resource')) problems.push(m.text());
  });
});
test.afterEach(() => expect(problems).toEqual([]));

test('mất mạng: bài vào hàng đợi với nhãn Pending Sync; có mạng thì tự gửi đúng 1 lần', async ({ page, context }) => {
  const fake = await fakeBackend(page);
  await open(page);

  await goOffline(context, fake);
  await send(page, 'Bài gửi lúc mất mạng');
  await expect(page.getByText('Pending Sync')).toBeVisible();
  await expect(page.getByText('Đang gửi…')).toHaveCount(0);
  await expect(feed(page)).toHaveCount(1);
  await expect(page.getByLabel('Mô tả')).toHaveValue('');
  expect(fake.postRequests).toHaveLength(0);
  const stored = await drafts(page);
  expect(stored).toHaveLength(1);
  const id = stored[0]!.clientRequestId;
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations).toEqual([]);
  await shot(page, '01-pending-sync');

  await goOnline(context, fake);
  await expect(page.getByText('Pending Sync')).toHaveCount(0);
  await expect(feed(page)).toHaveCount(1);
  expect(fake.postRequests).toEqual([id]);
  expect(fake.posts).toHaveLength(1);
  await expect.poll(async () => (await drafts(page)).length).toBe(0);
  await shot(page, '03-da-gui-lai');
});

test('server đã lưu nhưng mất phản hồi: gửi lại không tạo bài trùng', async ({ page, context }) => {
  const fake = await fakeBackend(page);
  await open(page);
  fake.mode = 'lose-response';
  await send(page, 'Mất phản hồi');
  await expect(page.getByText('Pending Sync')).toBeVisible();
  expect(fake.posts).toHaveLength(1);

  await goOffline(context, fake);
  await goOnline(context, fake);
  await expect(page.getByText('Pending Sync')).toHaveCount(0);
  await expect(feed(page)).toHaveCount(1);
  expect(fake.postRequests).toHaveLength(2);
  expect(new Set(fake.postRequests).size).toBe(1);
  expect(fake.posts).toHaveLength(1);
});

test('server 503: hàng đợi còn sau khi tải lại trang, nút Gửi lại gửi được', async ({ page }) => {
  const fake = await fakeBackend(page);
  await open(page);
  fake.mode = 'server-down';
  await send(page, 'Server đang bảo trì');
  await expect(page.getByText('Pending Sync')).toBeVisible();

  await page.reload();
  await expect(page.getByText('Pending Sync')).toBeVisible();
  await expect(page.getByText('Server đang bảo trì')).toBeVisible();

  fake.mode = 'ok';
  await page.getByRole('button', { name: 'Gửi lại' }).click();
  await expect(page.getByText('Pending Sync')).toHaveCount(0);
  await expect(feed(page)).toHaveCount(1);
  expect(fake.posts).toHaveLength(1);
});

test('bị từ chối khi gửi lại thì hiện lý do và bỏ được bài', async ({ page, context }) => {
  const fake = await fakeBackend(page);
  await open(page);
  await goOffline(context, fake);
  await send(page, 'Bài sẽ bị từ chối');
  await expect(page.getByText('Pending Sync')).toBeVisible();

  fake.mode = 'reject';
  await context.setOffline(false);
  await expect(page.getByRole('alert')).toContainText('400');
  await page.getByRole('button', { name: 'Bỏ bài' }).click();
  await expect(feed(page)).toHaveCount(0);
  expect(await drafts(page)).toHaveLength(0);
});

test('đổi tài khoản giữa lúc flush không gửi bản nháp của người cũ bằng token người mới', async ({ page, context }) => {
  const fake = await fakeBackend(page);
  await open(page);
  await goOffline(context, fake);
  await send(page, 'Bản nháp chỉ thuộc u1');
  await expect(page.getByText('Pending Sync')).toBeVisible();

  let release!: () => void;
  let started!: () => void;
  const hold = new Promise<void>(resolve => { release = resolve; });
  const signing = new Promise<void>(resolve => { started = resolve; });
  await page.route('**/api/v2/media/sign', async (route) => {
    started();
    await hold;
    await route.fulfill({ json: { uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload', fields: {}, ttl: 3600 } });
  });
  await goOnline(context, fake);
  await signing;
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('lab6-test-auth', { detail: { uid: 'u2' } })));
  await expect(page.getByRole('button', { name: 'Đăng xuất (u2 (demo))' })).toBeVisible();
  release();
  await expect(page.getByText('Pending Sync')).toHaveCount(0);
  expect(fake.postRequests).toHaveLength(0);
  expect((await drafts(page)).map(d => d.uid)).toEqual(['u1']);

  await page.evaluate(() => window.dispatchEvent(new CustomEvent('lab6-test-auth', { detail: { uid: 'u1' } })));
  await expect.poll(async () => (await drafts(page)).length).toBe(0);
  expect(fake.posts).toHaveLength(1);
  expect(fake.posts[0]?.authorUid).toBe('u1');
});
