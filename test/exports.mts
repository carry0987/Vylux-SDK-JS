import { type AudioJobRequest, VyluxClient } from '@carry0987/vylux-sdk';

const request: AudioJobRequest = { source: { hash: 'hash', key: 'audio.flac' } };
const client = new VyluxClient({ baseUrl: 'https://example.com', apiKey: 'key' });
void client.audio.create(request);
