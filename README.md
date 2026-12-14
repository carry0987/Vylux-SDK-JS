# Vylux Node.js SDK

[![NPM](https://img.shields.io/npm/v/@carry0987/vylux-sdk.svg)](https://www.npmjs.com/package/@carry0987/vylux-sdk)
![CI](https://github.com/carry0987/Vylux-SDK-JS/actions/workflows/ci.yml/badge.svg)

Server-side TypeScript SDK for a running [Vylux](https://github.com/carry0987/Vylux) service. Node.js 22 or later is required. The SDK does not upload files or deploy Vylux; source objects must already exist in the configured S3-compatible source bucket.

## Install

```sh
pnpm add @carry0987/vylux-sdk
```

## Create a job

```typescript
import { VyluxClient } from '@carry0987/vylux-sdk';

const vylux = new VyluxClient({
    baseUrl: process.env.VYLUX_URL!,
    apiKey: process.env.VYLUX_API_KEY!
});

const job = await vylux.video.create({
    source: { hash: 'your-content-hash', key: 'uploads/video.mp4' },
    pipeline: { cover: { enabled: true, timestamp_sec: 1 } },
    delivery: { callback_url: 'https://example.com/webhooks/vylux' }
});

if (job.job_id !== null) {
    const status = await vylux.jobs.get(job.job_id);
    console.log(status.status, status.progress);
} else {
    // Vylux returned the completed, cached result directly.
    console.log(job.results);
}
```

Also available: `audio.create`, `jobs.retry`, and `media.delete`. Deleting media removes Vylux derivatives and associated job records. Retry is supported for failed jobs and may return multiple jobs. API methods accept an optional final `{ signal }` argument. Requests time out after 30 seconds by default; set `timeoutMs` to change this. HTTP errors are reported as `VyluxAPIError` with `status`, `body`, and `headers`; network and cancellation errors are propagated. The SDK does not automatically retry requests.

## Signed image URLs

```typescript
import { VyluxSigner } from '@carry0987/vylux-sdk';

const signer = new VyluxSigner({
    baseUrl: process.env.VYLUX_URL!,
    hmacSecret: process.env.VYLUX_HMAC_SECRET!,
    // Set only when Vylux has IMAGE_SOURCE_KEY configured:
    imageSourceKey: process.env.VYLUX_IMAGE_SOURCE_KEY || undefined
});

const imageUrl = signer.imageUrl('uploads/photo.jpg', { width: 800, quality: 85, format: 'webp' });
const originalUrl = signer.originalUrl('uploads/photo.jpg');
const thumbnailUrl = signer.thumbnailUrl('covers/video.jpg');
```

When `imageSourceKey` is configured, each call with a source key generates a fresh random encrypted token and therefore a different URL. For stable CDN URLs, generate and persist a token once, then reuse it:

```typescript
const token = signer.createImageSourceToken('uploads/photo.jpg');
// Store token with the object key; reuse it across requests.
const url = signer.imageUrl({ token }, { width: 800, format: 'webp' });
const original = signer.originalUrl({ token });
```

Use exactly the same `HMAC_SECRET` and, when enabled, `IMAGE_SOURCE_KEY` values as the server. The image source key is a 64-character hexadecimal string. Existing encrypted tokens may only be reused with the key that generated them.

## Protected playback

When a job produces encrypted HLS output, an authorized application can issue a short-lived token for the Vylux key endpoint:

```typescript
import { createPlaybackToken } from '@carry0987/vylux-sdk';

const expiresAt = Math.floor(Date.now() / 1000) + 300;
const token = createPlaybackToken(process.env.VYLUX_KEY_TOKEN_SECRET!, 'your-content-hash', expiresAt);
// Configure the player to send Authorization: Bearer <token> to the key endpoint.
```

Use Vylux's `KEY_TOKEN_SECRET` and the source hash associated with the stream. Authenticate and authorize the viewer before issuing a token; the application controls the expiration.

## Verify a webhook

```typescript
import { verifyWebhook, type WebhookPayload } from '@carry0987/vylux-sdk';

// Obtain rawBody before JSON parsing; framework-specific setup is required.
function handleWebhook(rawBody: Buffer, signature: string): WebhookPayload {
    if (!verifyWebhook(process.env.VYLUX_WEBHOOK_SECRET!, signature, rawBody)) {
        throw new Error('Invalid Vylux webhook signature');
    }
    return JSON.parse(rawBody.toString('utf8')) as WebhookPayload;
}
```

Read the `X-Signature` header exactly as sent. Verification uses the original body bytes; parsing and reserializing JSON before verification changes those bytes. Vylux retries failed deliveries, so consumers should handle repeated events idempotently.

## Security and compatibility

This package is intended for trusted Node.js backends only. Never expose API keys, HMAC secrets, webhook secrets, or source encryption keys in browser bundles. Signed URLs can be shared with clients, but are not inherently expiring or revocable. Use HTTPS outside trusted local environments.

The package exports both ESM and CommonJS with TypeScript declarations. It uses built-in Node.js APIs and has no production dependencies. Its API reflects the Vylux server contracts in the source repository; supported pipeline combinations and results are determined by the server version.

## Development

```sh
pnpm install --frozen-lockfile
pnpm lint:fix
pnpm typecheck
pnpm test
pnpm build
pnpm test:package
```

Publishing is manual. Review the package name, version, license, and npm settings before publishing.

## License

MIT; see [LICENSE](./LICENSE).
