export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'canceled';
export type JobType =
    'audio:transcode' | 'video:cover' | 'video:preview' | 'video:transcode' | 'video:full' | 'image:thumbnail';
export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export interface Source {
    hash: string;
    key: string;
}

export interface Delivery {
    callback_url: string;
}

export interface Enabled {
    enabled: boolean;
}

export interface AudioJobRequest {
    source: Source;
    pipeline?: {
        package?: { hls?: Enabled & { profile?: 'stream_aac_standard'; encryption?: Enabled } };
        downloads?: Array<
            | { profile: 'download_mp3_high'; format?: 'mp3' }
            | { profile: 'download_flac_standard'; format?: 'flac' }
            | { format: 'mp3'; bitrate?: string }
            | { format: 'flac' }
        >;
        waveform?: Enabled & { profile?: 'waveform_standard'; bins?: number };
    };
    delivery?: Delivery;
}

export interface VideoJobRequest {
    source: Source;
    pipeline?: {
        cover?: Enabled & { timestamp_sec?: number };
        preview?: Enabled & { start_sec?: number; duration?: number; width?: number; fps?: number; format?: string };
        package?: { hls?: Enabled & { profile?: 'stream_video_standard'; encryption?: Enabled } };
    };
    delivery?: Delivery;
}

export interface JobResponse {
    job_id: string | null;
    hash: string;
    status: JobStatus;
    results?: JsonValue;
}

export interface JobStatusResponse {
    job_id: string;
    type: JobType;
    hash: string;
    status: JobStatus;
    callback_status: string;
    progress: number;
    retry_of_job_id?: string;
    error?: string;
    results?: JsonValue;
    created_at: string;
    updated_at: string;
}

export interface RetryJobResponse {
    source_job_id: string;
    strategy: string;
    jobs: Array<{ job_id: string; type: JobType; status: JobStatus; retry_of_job_id?: string }>;
}

export interface WebhookPayload {
    job_id: string;
    type: JobType;
    hash: string;
    status: JobStatus;
    error?: string;
    results?: JsonValue;
}

export interface RequestOptions {
    signal?: AbortSignal;
}

export interface VyluxClientOptions {
    baseUrl: string;
    apiKey: string;
    timeoutMs?: number;
    fetch?: typeof fetch;
}

export interface VyluxSignerOptions {
    baseUrl: string;
    hmacSecret: string;
    imageSourceKey?: string;
}

export type ImageFormat = 'webp' | 'avif' | 'jpg' | 'jpeg' | 'png' | 'gif';
export interface ImageOptions {
    width?: number;
    height?: number;
    quality?: number;
    format: ImageFormat;
}

export type ImageSource = string | { token: string };
