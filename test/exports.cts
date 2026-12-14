import { type VideoJobRequest, VyluxClient } from '@carry0987/vylux-sdk';

const request: VideoJobRequest = { source: { hash: 'hash', key: 'video.mp4' } };
const client = new VyluxClient({ baseUrl: 'https://example.com', apiKey: 'key' });
void client.video.create(request);
