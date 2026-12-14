import { createCipheriv, createHmac, randomBytes } from 'node:crypto';
import type { ImageOptions, ImageSource, VyluxSignerOptions } from './types';
import { normalizeBaseUrl } from './url';

const IMAGE_SOURCE_AAD = Buffer.from('vylux/image-source/v1');

export class VyluxSigner {
    private readonly baseUrl: string;
    private readonly secret: string;
    private readonly sourceKey?: Buffer;

    constructor(options: VyluxSignerOptions) {
        this.baseUrl = normalizeBaseUrl(options.baseUrl);
        if (!options.hmacSecret) throw new Error('hmacSecret is required');
        this.secret = options.hmacSecret;
        if (options.imageSourceKey !== undefined) {
            if (!/^[0-9a-fA-F]{64}$/.test(options.imageSourceKey)) {
                throw new Error('imageSourceKey must be a 32-byte hex-encoded key');
            }
            this.sourceKey = Buffer.from(options.imageSourceKey, 'hex');
        }
    }

    createImageSourceToken(source: string): string {
        if (!this.sourceKey) throw new Error('imageSourceKey is required to encrypt image sources');
        const bytes = Buffer.from(source, 'utf8');
        if (bytes.length === 0 || bytes.length > 1024) throw new Error('source key must contain 1 to 1024 UTF-8 bytes');
        const nonce = randomBytes(12);
        const cipher = createCipheriv('aes-256-gcm', this.sourceKey, nonce);
        cipher.setAAD(IMAGE_SOURCE_AAD);
        const ciphertext = Buffer.concat([cipher.update(bytes), cipher.final()]);
        return Buffer.concat([Buffer.from([1]), nonce, ciphertext, cipher.getAuthTag()]).toString('base64url');
    }

    imageUrl(source: ImageSource, options: ImageOptions): string {
        const opts = imageOptions(options);
        const format = options.format === 'jpeg' ? 'jpg' : options.format;
        if (!['webp', 'avif', 'jpg', 'png', 'gif'].includes(format)) throw new Error('unsupported image format');
        if (this.sourceKey) {
            const token = this.token(source);
            const sig = this.signDomain('vylux/image-url/v1', opts, token, format);
            return `${this.baseUrl}/img/${sig}/${opts}/${token}.${format}`;
        }
        const key = plainKey(source);
        const sig = this.sign(`${opts}/${key}.${format}`);
        return `${this.baseUrl}/img/${sig}/${opts}/${encodeKey(key)}.${format}`;
    }

    originalUrl(source: ImageSource): string {
        if (this.sourceKey) {
            const token = this.token(source);
            return `${this.baseUrl}/original/${this.signDomain('vylux/original-url/v1', token)}/${token}`;
        }
        const key = plainKey(source);
        return `${this.baseUrl}/original/${this.sign(`/${key}`)}/${encodeKey(key)}`;
    }

    thumbnailUrl(key: string): string {
        validatePlainKey(key);
        return `${this.baseUrl}/thumb/${this.sign(`thumb/${key}`)}/${encodeKey(key)}`;
    }

    private token(source: ImageSource): string {
        const token = typeof source === 'string' ? this.createImageSourceToken(source) : source.token;
        if (!/^[A-Za-z0-9_-]+$/.test(token)) throw new Error('invalid image source token');
        return token;
    }

    private sign(value: string): string {
        return createHmac('sha256', this.secret).update(value).digest('hex');
    }

    private signDomain(domain: string, ...parts: string[]): string {
        return this.sign([domain, ...parts].join('\0'));
    }
}

function plainKey(source: ImageSource): string {
    if (typeof source !== 'string') throw new Error('imageSourceKey is required when using a source token');
    validatePlainKey(source);
    return source;
}

function validatePlainKey(key: string): void {
    if (!key || key.startsWith('/')) throw new Error('object key must be non-empty and must not start with /');
}

function encodeKey(key: string): string {
    // Echo decodes the URL path, then Vylux applies PathUnescape to the key.
    return encodeURIComponent(encodeURIComponent(key).replace(/\./g, '%2E'));
}

function imageOptions(options: ImageOptions): string {
    const values: string[] = [];
    for (const [prefix, value, min, max] of [
        ['w', options.width, 0, Number.MAX_SAFE_INTEGER],
        ['h', options.height, 0, Number.MAX_SAFE_INTEGER],
        ['q', options.quality, 1, 100]
    ] as const) {
        if (value === undefined) continue;
        if (!Number.isSafeInteger(value) || value < min || value > max)
            throw new Error(`invalid image ${prefix} value`);
        values.push(`${prefix}${value}`);
    }
    return values.join('_') || 'w0';
}
