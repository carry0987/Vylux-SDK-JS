import { createHmac } from 'node:crypto';

export function createPlaybackToken(secret: string, hash: string, expiresAt: number): string {
    if (!secret || !hash) throw new Error('playback token secret and hash are required');
    if (!Number.isSafeInteger(expiresAt) || expiresAt <= 0) {
        throw new Error('expiresAt must be a Unix timestamp in seconds');
    }
    const payload = Buffer.from(JSON.stringify({ hash, exp: expiresAt })).toString('base64url');
    const signature = createHmac('sha256', secret).update(payload).digest('base64url');
    return `${payload}.${signature}`;
}
