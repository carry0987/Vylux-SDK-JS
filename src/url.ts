export function normalizeBaseUrl(raw: string): string {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
        throw new Error('baseUrl must be an HTTP(S) URL without credentials, query, or fragment');
    }
    return url.href.replace(/\/+$/, '');
}
