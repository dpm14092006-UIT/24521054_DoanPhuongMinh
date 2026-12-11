// Smoke test không cần Mongo/Firebase: npx tsx src/smoke.ts
import { createApp } from './app.js';
const server = createApp().listen(0);
const port = (server.address() as { port: number }).port;
const base = `http://127.0.0.1:${port}/api/v2`;
const json = { 'Content-Type': 'application/json' };
const body = JSON.stringify({ mimeType: 'image/png', size: 1000 });
const noToken = await fetch(base + '/media/sign', { method: 'POST', headers: json, body });
const badToken = await fetch(base + '/media/sign', { method: 'POST', headers: { ...json, Authorization: 'Bearer abc' }, body });
const postNoToken = await fetch(base + '/posts', { method: 'POST', headers: json, body: '{}' });
console.log({ signNoToken: noToken.status, signBadToken: badToken.status, postNoToken: postNoToken.status });
server.close();
setTimeout(() => process.exit(0), 100);
