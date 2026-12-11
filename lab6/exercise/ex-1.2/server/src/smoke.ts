// Smoke test không cần MongoDB: node --import tsx src/smoke.ts
import { createApp } from './app.js';
const server = createApp().listen(0);
const port = (server.address() as { port: number }).port;
const base = `http://127.0.0.1:${port}/api/v2`;
const post = (p: string, body: BodyInit, headers?: HeadersInit) => fetch(base + p, { method: 'POST', body, headers });
const json = { 'Content-Type': 'application/json' };

const gif = await post('/media/sign', JSON.stringify({ mimeType: 'image/gif', size: 100 }), json);
const big = await post('/media/sign', JSON.stringify({ mimeType: 'image/png', size: 6_000_000 }), json);
const ok = await post('/media/sign', JSON.stringify({ mimeType: 'image/png', size: 1000 }), json);
const fake = new FormData();
fake.append('file', new Blob([Buffer.from('MZ fake exe')], { type: 'image/jpeg' }), 'evil.jpg');
const exe = await post('/avatar', fake);
const real = new FormData();
real.append('file', new Blob([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])], { type: 'image/jpeg' }), 'a.jpg');
const jpg = await post('/avatar', real);
console.log({ gif: gif.status, big: big.status, ok: ok.status, exeAsJpg: exe.status, realJpg: jpg.status });
server.close();
