import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyWebhook(secret: string, signature: string, body: string | Uint8Array): boolean {
    if (!secret) throw new Error('webhook secret is required');
    if (!/^sha256=[0-9a-f]{64}$/.test(signature)) return false;
    const actual = Buffer.from(signature.slice(7), 'hex');
    const expected = createHmac('sha256', secret).update(body).digest();
    return timingSafeEqual(actual, expected);
}
