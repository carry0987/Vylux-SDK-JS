import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { VyluxClient, VyluxSigner } from '@carry0987/vylux-sdk';

const require = createRequire(import.meta.url);
const cjs = require('@carry0987/vylux-sdk');
assert.equal(typeof VyluxClient, 'function');
assert.equal(typeof VyluxSigner, 'function');
assert.equal(typeof cjs.VyluxClient, 'function');
assert.equal(typeof cjs.VyluxSigner, 'function');
