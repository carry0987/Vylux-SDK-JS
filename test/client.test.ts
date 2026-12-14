import { describe, expect, it, vi } from 'vitest';
import { type VyluxAPIError, VyluxClient } from '../src/index';

describe('VyluxClient', () => {
    it('sends the structured request and preserves completed cached responses', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValue(
                Response.json({ job_id: null, hash: 'abc', status: 'completed', results: { cover: 'cover.jpg' } })
            );
        const client = new VyluxClient({ baseUrl: 'https://example.com/vylux/', apiKey: 'secret', fetch: fetcher });
        const input = { source: { hash: 'abc', key: 'uploads/video.mp4' }, pipeline: { cover: { enabled: true } } };
        const result = await client.video.create(input);
        expect(result.job_id).toBeNull();
        expect(result.results).toEqual({ cover: 'cover.jpg' });
        expect(fetcher).toHaveBeenCalledWith(
            'https://example.com/vylux/api/video/jobs',
            expect.objectContaining({
                method: 'POST',
                headers: { 'X-API-Key': 'secret', 'Content-Type': 'application/json' },
                body: JSON.stringify(input),
                redirect: 'error'
            })
        );
    });

    it('uses the audio, status, retry and cleanup endpoints', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(Response.json({ job_id: 'id', status: 'queued', hash: 'hash' }, { status: 202 }))
            .mockResolvedValueOnce(Response.json({ job_id: 'id', status: 'processing' }))
            .mockResolvedValueOnce(Response.json({ source_job_id: 'id', strategy: 'full', jobs: [] }, { status: 202 }))
            .mockResolvedValueOnce(new Response(null, { status: 204 }));
        const client = new VyluxClient({ baseUrl: 'http://localhost:8080', apiKey: 'secret', fetch: fetcher });
        await client.audio.create({ source: { hash: 'hash', key: 'audio.flac' } });
        await client.jobs.get('id');
        await client.jobs.retry('id');
        await expect(client.media.delete('hash')).resolves.toBeUndefined();
        expect(fetcher.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([
            ['http://localhost:8080/api/audio/jobs', 'POST'],
            ['http://localhost:8080/api/jobs/id', 'GET'],
            ['http://localhost:8080/api/jobs/id/retry', 'POST'],
            ['http://localhost:8080/api/media/hash', 'DELETE']
        ]);
        expect(() => client.jobs.get('../bad')).toThrow('path segment');
    });

    it('surfaces HTTP errors and cleanup details', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValue(
                Response.json(
                    { message: 'cleanup incomplete', retryable: true, failed_stages: ['media_objects'] },
                    { status: 503 }
                )
            );
        const client = new VyluxClient({ baseUrl: 'https://example.com', apiKey: 'secret', fetch: fetcher });
        await expect(client.media.delete('hash')).rejects.toMatchObject({
            name: 'VyluxAPIError',
            status: 503,
            message: 'cleanup incomplete',
            body: { retryable: true, failed_stages: ['media_objects'] }
        } satisfies Partial<VyluxAPIError>);
    });

    it('propagates cancellation to fetch', async () => {
        const fetcher = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
            init?.signal?.throwIfAborted();
            throw new Error('expected aborted signal');
        });
        const client = new VyluxClient({ baseUrl: 'https://example.com', apiKey: 'secret', fetch: fetcher });
        const controller = new AbortController();
        controller.abort();
        await expect(client.jobs.get('id', { signal: controller.signal })).rejects.toMatchObject({
            name: 'AbortError'
        });
    });
});
