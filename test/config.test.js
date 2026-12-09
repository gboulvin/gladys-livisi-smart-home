import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, isConfigured, normalizeConfig } from '../src/config.js';

test('normalizeConfig falls back to the defaults', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
  assert.equal(isConfigured(normalizeConfig()), false);
});

test('normalizeConfig keeps only the host of a pasted URL', () => {
  const config = normalizeConfig({ host: ' http://192.168.1.50:8080/ ', password: 'pw' });
  assert.equal(config.host, '192.168.1.50');
  assert.equal(isConfigured(config), true);
});
