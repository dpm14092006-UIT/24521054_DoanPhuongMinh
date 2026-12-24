import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

// Giả lập navigator.modelContext (trình duyệt thật chưa bật WebMCP mặc định).
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    type Tool = { name: string; execute: (i: unknown, c: unknown) => Promise<unknown> };
    const tools = new Map<string, Tool>();
    Object.defineProperty(navigator, 'modelContext', {
      value: { registerTool: (t: Tool) => tools.set(t.name, t), unregisterTool: (n: string) => tools.delete(n) },
    });
    Object.assign(window, {
      __callTool: (name: string, input: unknown) => {
        const tool = tools.get(name);
        if (!tool) throw new Error(`không có công cụ ${name}`);
        return tool.execute(input, { requestUserInteraction: (cb: () => Promise<unknown>) => cb() });
      },
    });
  });
});

test('trang AI agent báo đã đăng ký 4 công cụ WebMCP', async ({ page }) => {
  await page.goto('/agent');
  await expect(page.getByRole('status')).toContainText('hỗ trợ WebMCP');
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(4);
});

test('sign_petition: hiện hộp thoại đồng ý; Từ chối thì không ký', async ({ page }) => {
  await page.goto('/');
  await signIn(page);
  const call = page.evaluate(() => (window as unknown as { __callTool: (n: string, i: unknown) => Promise<{ content: { text: string }[] }> }).__callTool('sign_petition', { petitionId: 'kien-nghi-mau' }));
  const dialog = page.getByRole('dialog', { name: 'AI agent muốn ký kiến nghị' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Từ chối' }).click();
  expect((await call).content[0]?.text).toContain('denied');
});

test('sign_petition: Đồng ý thì ký thật qua API có Bearer token', async ({ page }) => {
  await page.goto('/');
  await signIn(page);
  const call = page.evaluate(() => (window as unknown as { __callTool: (n: string, i: unknown) => Promise<{ content: { text: string }[] }> }).__callTool('sign_petition', { petitionId: 'kien-nghi-mau' }));
  const dialog = page.getByRole('dialog', { name: 'AI agent muốn ký kiến nghị' });
  await dialog.getByRole('button', { name: 'Đồng ý' }).click();
  expect((await call).content[0]?.text).toContain('signed');
});

test('đầu vào sai schema bị chặn, không hiện hộp thoại', async ({ page }) => {
  await page.goto('/');
  const err = await page.evaluate(() =>
    (window as unknown as { __callTool: (n: string, i: unknown) => Promise<unknown> }).__callTool('sign_petition', { petitionId: '../admin' }).then(() => 'ok', () => 'blocked'),
  );
  expect(err).toBe('blocked');
  await expect(page.getByRole('dialog')).toBeHidden();
});
