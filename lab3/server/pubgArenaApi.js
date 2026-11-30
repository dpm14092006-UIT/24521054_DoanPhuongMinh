function createInitialDrops() {
  const now = Date.now();
  return [
    {
      id: 'vip-finals-001',
      title: 'PVS Grand Finals VIP Pass',
      reward: 'VIP khu vực Finals + quyền vào fan zone',
      kind: 'ticket',
      priceVnd: 1_200_000,
      remainingStock: 12,
      dropEpochMs: now - 2 * 60_000,
      expiresAtEpochMs: now + 18 * 60_000,
    },
    {
      id: 'gcoin-contraband-001',
      title: 'G-Coin Contraband Crate',
      reward: '5.000 G-Coin + 1 Contraband Crate',
      kind: 'crate',
      priceVnd: 249_000,
      remainingStock: 25,
      dropEpochMs: now + 2 * 60_000,
      expiresAtEpochMs: now + 22 * 60_000,
    },
  ];
}

function sendJson(response, status, payload) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.end(JSON.stringify(payload));
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let body = '';

    request.on('data', (chunk) => {
      body += chunk;
      if (body.length > 8_192) reject(new Error('Request body quá lớn.'));
    });
    request.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch {
        reject(new Error('Request body không phải JSON hợp lệ.'));
      }
    });
    request.on('error', reject);
  });
}

/** In-memory API used by Vite dev and preview. It deliberately uses demo stock. */
export function createPubgArenaApiPlugin() {
  const drops = createInitialDrops();
  const receiptsByIdempotencyKey = new Map();

  function registerMiddleware(server) {
    server.middlewares.use(async (request, response, next) => {
      const url = new URL(request.url || '/', 'http://localhost');

      if (url.pathname === '/api/drops' && request.method === 'GET') {
        sendJson(response, 200, { drops, serverNowMs: Date.now() });
        return;
      }

      const claimMatch = url.pathname.match(/^\/api\/drops\/([^/]+)\/claim$/);
      if (!claimMatch || request.method !== 'POST') {
        next();
        return;
      }

      let dropId;
      try {
        dropId = decodeURIComponent(claimMatch[1]);
      } catch {
        sendJson(response, 400, { message: 'Mã airdrop không hợp lệ.' });
        return;
      }

      let body;
      try {
        body = await readJsonBody(request);
      } catch (error) {
        sendJson(response, 400, { message: error.message });
        return;
      }

      const drop = drops.find((item) => item.id === dropId);
      if (!drop) {
        sendJson(response, 404, { message: 'Không tìm thấy airdrop.' });
        return;
      }

      const idempotencyKey = request.headers['idempotency-key'] || body.claimId;
      if (typeof idempotencyKey !== 'string' || idempotencyKey.length < 8) {
        sendJson(response, 400, { message: 'Thiếu Idempotency-Key hợp lệ.' });
        return;
      }

      const receiptKey = `${dropId}:${idempotencyKey}`;
      const previousReceipt = receiptsByIdempotencyKey.get(receiptKey);
      if (previousReceipt) {
        sendJson(response, 200, {
          ...previousReceipt,
          remainingStock: drop.remainingStock,
        });
        return;
      }

      const now = Date.now();
      if (now < drop.dropEpochMs) {
        sendJson(response, 409, {
          message: 'Airdrop chưa mở. Hãy chờ countdown kết thúc.',
          remainingStock: drop.remainingStock,
        });
        return;
      }

      if (now >= drop.expiresAtEpochMs) {
        sendJson(response, 409, {
          message: 'Airdrop đã hết thời gian nhận.',
          remainingStock: drop.remainingStock,
        });
        return;
      }

      if (drop.remainingStock <= 0) {
        sendJson(response, 409, {
          message: 'Looted out — phần thưởng vừa được người khác nhận.',
          remainingStock: 0,
        });
        return;
      }

      // This check-and-update is synchronous in Node's event loop, so concurrent
      // requests cannot both decrement the last available unit.
      drop.remainingStock -= 1;
      const receipt = {
        claimId: idempotencyKey,
        dropId,
        title: drop.title,
        remainingStock: drop.remainingStock,
        claimedAtMs: Date.now(),
      };
      receiptsByIdempotencyKey.set(receiptKey, receipt);
      sendJson(response, 200, receipt);
    });
  }

  return {
    name: 'pvs-arena-mock-api',
    configureServer: registerMiddleware,
    configurePreviewServer: registerMiddleware,
  };
}
