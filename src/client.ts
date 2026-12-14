import type {
    AudioJobRequest,
    JobResponse,
    JobStatusResponse,
    RequestOptions,
    RetryJobResponse,
    VideoJobRequest,
    VyluxClientOptions
} from './types';
import { normalizeBaseUrl } from './url';

export class VyluxAPIError extends Error {
    readonly status: number;
    readonly body: unknown;
    readonly headers: Headers;

    constructor(status: number, message: string, body: unknown, headers: Headers) {
        super(message);
        this.name = 'VyluxAPIError';
        this.status = status;
        this.body = body;
        this.headers = headers;
    }
}

export class VyluxClient {
    private readonly baseUrl: string;
    private readonly apiKey: string;
    private readonly timeoutMs: number;
    private readonly fetcher: typeof fetch;

    constructor(options: VyluxClientOptions) {
        this.baseUrl = normalizeBaseUrl(options.baseUrl);
        if (!options.apiKey) throw new Error('apiKey is required');
        this.apiKey = options.apiKey;
        this.timeoutMs = options.timeoutMs ?? 30_000;
        if (!Number.isSafeInteger(this.timeoutMs) || this.timeoutMs < 1 || this.timeoutMs > 2_147_483_647) {
            throw new Error('timeoutMs must be an integer between 1 and 2147483647');
        }
        this.fetcher = options.fetch ?? fetch;
    }

    readonly audio = {
        create: (request: AudioJobRequest, options?: RequestOptions): Promise<JobResponse> =>
            this.request('POST', '/api/audio/jobs', request, options)
    };

    readonly video = {
        create: (request: VideoJobRequest, options?: RequestOptions): Promise<JobResponse> =>
            this.request('POST', '/api/video/jobs', request, options)
    };

    readonly jobs = {
        get: (id: string, options?: RequestOptions): Promise<JobStatusResponse> =>
            this.request('GET', `/api/jobs/${encodePathParameter(id)}`, undefined, options),
        retry: (id: string, options?: RequestOptions): Promise<RetryJobResponse> =>
            this.request('POST', `/api/jobs/${encodePathParameter(id)}/retry`, undefined, options)
    };

    readonly media = {
        delete: (hash: string, options?: RequestOptions): Promise<void> =>
            this.request('DELETE', `/api/media/${encodePathParameter(hash)}`, undefined, options)
    };

    private async request<T>(method: string, path: string, body?: unknown, options?: RequestOptions): Promise<T> {
        const timeout = AbortSignal.timeout(this.timeoutMs);
        const signal = options?.signal ? AbortSignal.any([timeout, options.signal]) : timeout;
        const response = await this.fetcher(`${this.baseUrl}${path}`, {
            method,
            headers: {
                'X-API-Key': this.apiKey,
                ...(body === undefined ? {} : { 'Content-Type': 'application/json' })
            },
            body: body === undefined ? undefined : JSON.stringify(body),
            signal,
            redirect: 'error'
        });
        if (!response.ok) {
            const text = await response.text();
            let details: unknown = text;
            if (response.headers.get('content-type')?.includes('application/json')) {
                try {
                    details = JSON.parse(text);
                } catch {
                    throw new VyluxAPIError(
                        response.status,
                        `Vylux returned invalid JSON: ${text}`,
                        text,
                        response.headers
                    );
                }
            }
            const message =
                typeof details === 'object' &&
                details !== null &&
                'message' in details &&
                typeof details.message === 'string'
                    ? details.message
                    : text || response.statusText;
            throw new VyluxAPIError(response.status, message, details, response.headers);
        }
        if (response.status === 204) return undefined as T;
        return (await response.json()) as T;
    }
}

function encodePathParameter(value: string): string {
    if (!value || value.includes('/') || value === '.' || value === '..') {
        throw new Error('path parameter must be a non-empty path segment');
    }
    return encodeURIComponent(value);
}
