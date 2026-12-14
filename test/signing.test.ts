import { createDecipheriv } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createPlaybackToken, VyluxSigner, verifyWebhook } from '../src/index';

const secret = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const sourceKey = '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff';
const token = 'AQABAgMEBQYHCAkKC2Vs1EIpKuLQpkkakR6nAUwBWMoblWBW_FZUJL4KkkRQvPT1Ob-M_IsC7s3mG3OUcg';

describe('VyluxSigner', () => {
    it('matches Vylux encrypted source signature interoperability vectors', () => {
        const signer = new VyluxSigner({
            baseUrl: 'https://media.example',
            hmacSecret: secret,
            imageSourceKey: sourceKey
        });
        expect(signer.imageUrl({ token }, { width: 671, height: 278, quality: 90, format: 'avif' })).toBe(
            `https://media.example/img/a01588e17e4abaeb812697d3b41006dd90d60f44c287c918731ac9e27ffbcb55/w671_h278_q90/${token}.avif`
        );
        expect(signer.originalUrl({ token })).toBe(
            `https://media.example/original/ea4f2676019686704ca7bd20e5b3a801f6f218e4f4c4d2b7bde7978c482c0021/${token}`
        );
    });

    it('encrypts sources with a fresh nonce and Vylux AES-GCM parameters', () => {
        const signer = new VyluxSigner({
            baseUrl: 'https://media.example',
            hmacSecret: secret,
            imageSourceKey: sourceKey
        });
        const first = signer.createImageSourceToken('uploads/圖.png');
        expect(signer.createImageSourceToken('uploads/圖.png')).not.toBe(first);
        const bytes = Buffer.from(first, 'base64url');
        expect(bytes[0]).toBe(1);
        const decipher = createDecipheriv('aes-256-gcm', Buffer.from(sourceKey, 'hex'), bytes.subarray(1, 13));
        decipher.setAAD(Buffer.from('vylux/image-source/v1'));
        decipher.setAuthTag(bytes.subarray(-16));
        expect(Buffer.concat([decipher.update(bytes.subarray(13, -16)), decipher.final()]).toString()).toBe(
            'uploads/圖.png'
        );
        expect(() => signer.createImageSourceToken('a'.repeat(1025))).toThrow();
    });

    it('uses canonical options and encodes literal percent and slashes in plaintext keys', () => {
        const signer = new VyluxSigner({ baseUrl: 'https://media.example', hmacSecret: 'test-secret' });
        const url = signer.imageUrl('folder/100% done.jpg', { height: 200, width: 300, format: 'jpeg' });
        expect(url).toBe(
            'https://media.example/img/a4282c6dafa88a7954b01fbafe27fcb994a0c9289d898e245bf45c2e6855c056/w300_h200/folder%252F100%2525%2520done%252Ejpg.jpg'
        );
        expect(signer.originalUrl('folder/100% done.jpg')).toBe(
            'https://media.example/original/6e01bdcdfe4bfe3199b50abd95af5e84e7340ca4c4fd684214eae7d66cdf2de6/folder%252F100%2525%2520done%252Ejpg'
        );
        expect(signer.thumbnailUrl('folder/100% done.jpg')).toBe(
            'https://media.example/thumb/e8c9550b8082ae7bacce8d886e033470576beddf8ce2aad11923ec0b8d949079/folder%252F100%2525%2520done%252Ejpg'
        );
        expect(signer.imageUrl('x', { format: 'webp' })).toContain('/w0/');
        expect(() => signer.imageUrl('x', { quality: 101, format: 'webp' })).toThrow();
        expect(() => signer.originalUrl({ token })).toThrow('imageSourceKey');
    });

    describe('createPlaybackToken', () => {
        it('creates the payload and signature expected by Vylux key delivery', () => {
            const token = createPlaybackToken('secret', 'source-hash', 2_000_000_000);
            const [payload, signature] = token.split('.');
            expect(JSON.parse(Buffer.from(payload, 'base64url').toString())).toEqual({
                hash: 'source-hash',
                exp: 2_000_000_000
            });
            expect(signature).toBe('CMEWp7baPOvRyK4I9OjmvX5VkA1o1nF2E1oT_3H8tJ8');
            expect(() => createPlaybackToken('secret', 'hash', 0)).toThrow();
        });
    });
});

describe('verifyWebhook', () => {
    it('verifies the exact body and rejects modifications and malformed signatures', () => {
        const signature = 'sha256=9fc11a71cba64655d563fd869a8775ec68eadc35b07cb138d260cec037ad3c75';
        const body = Buffer.from('{"job_id":"1"}');
        expect(verifyWebhook('secret', signature, body)).toBe(true);
        expect(verifyWebhook('secret', signature, Buffer.from('{"job_id": "1"}'))).toBe(false);
        expect(verifyWebhook('secret', 'sha256=bad', body)).toBe(false);
    });
});
