import { createHmac, timingSafeEqual } from 'node:crypto';

const API = 'https://payments.yoco.com/api';

// status 0 means we never got an answer, so the request may or may not have gone through.
export class YocoError extends Error {
  constructor(status, message) {
    super(message);
    this.status = 502;
    this.yocoStatus = status;
  }
}

export function createYoco(secretKey) {
  const call = async (method, path, { body, idempotencyKey } = {}) => {
    let res;
    let data;
    try {
      res = await fetch(`${API}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${secretKey}`,
          ...(body && { 'Content-Type': 'application/json' }),
          ...(idempotencyKey && { 'Idempotency-Key': idempotencyKey }),
        },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
      data = await res.json().catch(() => null);
    } catch (e) {
      throw new YocoError(0, `Yoco ${method} ${path} failed: ${e.message}`);
    }
    if (!res.ok) throw new YocoError(res.status, `Yoco ${method} ${path}: ${res.status} ${data?.description ?? ''}`);
    return data;
  };
  const checkout = (id) => `/checkouts/${encodeURIComponent(id)}`;

  return {
    createCheckout: (body, idempotencyKey) => call('POST', '/checkouts', { body, idempotencyKey }),
    getCheckout: (id) => call('GET', checkout(id)),
    expireCheckout: (id) => call('POST', `${checkout(id)}/expire`),
    refund: (id, idempotencyKey) => call('POST', `${checkout(id)}/refund`, { body: {}, idempotencyKey }),
    registerWebhook: (body) => call('POST', '/webhooks', { body }),
  };
}

const TOLERANCE_SECONDS = 180;

export function isValidWebhook(headers, rawBody, secret) {
  const id = headers['webhook-id'];
  const timestamp = headers['webhook-timestamp'];
  const signatures = headers['webhook-signature'];
  if (!secret || !id || !timestamp || !signatures) return false;
  if (!(Math.abs(Date.now() / 1000 - Number(timestamp)) <= TOLERANCE_SECONDS)) return false;

  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const expected = createHmac('sha256', key).update(`${id}.${timestamp}.`).update(rawBody).digest();
  return signatures.split(' ').some((entry) => {
    const [version, value = ''] = entry.split(',');
    const given = Buffer.from(value, 'base64');
    return version === 'v1' && given.length === expected.length && timingSafeEqual(given, expected);
  });
}
