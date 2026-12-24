import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import { avatarRouter } from '../src/routes/avatar.js';
import { isOwnMedia, SignSchema } from '../src/validation.js';

test('size âm, bằng 0, lẻ hoặc quá 5MB bị từ chối', () => {
  for (const size of [-5, 0, 1.5, 5 * 1024 * 1024 + 1]) assert.equal(SignSchema.safeParse({ mimeType: 'image/png', size }).success, false);
  assert.equal(SignSchema.safeParse({ mimeType: 'image/png', size: 10 }).success, true);
});

test('chỉ nhận đúng origin và đường dẫn của CDN', () => {
  const cdn = 'https://cdn.example.com/media';
  assert.equal(isOwnMedia('https://cdn.example.com/media/a.png', cdn), true);
  for (const bad of ['https://cdn.example.com.evil.test/media/a.png', 'https://cdn.example.com@evil.test/media/a.png', 'https://cdn.example.com/media-x/a.png'])
    assert.equal(isOwnMedia(bad, cdn), false, bad);
  assert.equal(isOwnMedia('https://evil.test/a.png', ''), false);
});

test('ảnh đại diện quá 5MB trả 413', async () => {
  const server = express().use(avatarRouter).listen(0);
  try {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(5 * 1024 * 1024 + 1)]), 'big.png');
    const port = (server.address() as { port: number }).port;
    assert.equal((await fetch(`http://127.0.0.1:${port}/avatar`, { method: 'POST', body: form })).status, 413);
  } finally {
    server.close();
  }
});
