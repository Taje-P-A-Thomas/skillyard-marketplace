import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import { ApiError, api, apiText } from '../src/lib/api.ts';

describe('API client extras', () => {
  afterEach(() => mock.restoreAll());

  it('reads plain-text answers such as the data download', async () => {
    mock.method(globalThis, 'fetch', async () => ({ ok: true, status: 200, text: async () => '{"profile":{}}' }));
    assert.equal(await apiText('/api/export'), '{"profile":{}}');
  });

  it('gives a clear message when sign-in is paused', async () => {
    mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 429, json: async () => ({}) }));
    await assert.rejects(
      api('/api/auth/login', { body: {} }),
      (e) => e instanceof ApiError && e.status === 429 && /Too many tries/.test(e.message),
    );
  });

  it('sends every request with an abort signal, so a stuck server times out', async () => {
    const f = mock.method(globalThis, 'fetch', async () => ({ ok: true, status: 200, json: async () => ({}) }));
    await api('/api/me');
    assert.ok(f.mock.calls[0].arguments[1].signal);
  });
});
