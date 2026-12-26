import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import * as SecureStore from './support/mocks/expo-secure-store.mjs'; // the same stand-in the app gets
import { API_URL, ApiError, api, loadToken, saveToken } from '../src/lib/api.ts';

const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

describe('API client', () => {
  afterEach(async () => {
    mock.restoreAll();
    await saveToken(null);
  });

  it('talks to the live web app by default', () => {
    assert.equal(API_URL, 'https://skillyard-marketplace.vercel.app');
  });

  it('sends GETs without a body and POSTs JSON with the saved token', async () => {
    const fetchMock = mock.method(globalThis, 'fetch', async () => reply(200, { ok: true }));
    assert.deepEqual(await api('/api/me'), { ok: true });
    let [url, init] = fetchMock.mock.calls[0].arguments;
    assert.equal(url, 'https://skillyard-marketplace.vercel.app/api/me');
    assert.equal(init.method, 'GET');
    assert.equal(init.body, undefined);
    assert.deepEqual(init.headers, {});

    await saveToken('abc.def');
    await api('/api/orders', { body: { listingId: 4 } });
    [url, init] = fetchMock.mock.calls[1].arguments;
    assert.equal(init.method, 'POST');
    assert.equal(init.body, JSON.stringify({ listingId: 4 }));
    assert.deepEqual(init.headers, { 'Content-Type': 'application/json', Authorization: 'Bearer abc.def' });

    await api('/api/orders/3', { method: 'DELETE' });
    assert.equal(fetchMock.mock.calls[2].arguments[1].method, 'DELETE');
  });

  it("passes the server's error message through", async () => {
    mock.method(globalThis, 'fetch', async () => reply(403, { error: 'Only the buyer can pay.' }));
    await assert.rejects(
      api('/api/orders/1'),
      (e) => e instanceof ApiError && e.status === 403 && e.message === 'Only the buyer can pay.',
    );
  });

  it('falls back to a friendly message for empty errors and lost connections', async () => {
    mock.method(globalThis, 'fetch', async () => ({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error('bad json');
      },
    }));
    await assert.rejects(api('/api/me'), { status: 500, message: 'Something went wrong. Try again.' });
    mock.method(globalThis, 'fetch', async () => {
      throw new TypeError('Network request failed');
    });
    await assert.rejects(api('/api/me'), {
      status: 0,
      message: "Can't reach Skillyard. Check your connection and try again.",
    });
  });

  it('keeps the session token in SecureStore on phones', async () => {
    await saveToken('tok-1');
    assert.equal(SecureStore.__peek('skillyard_token'), 'tok-1');
    assert.equal(await loadToken(), 'tok-1');
    await saveToken(null);
    assert.equal(SecureStore.__peek('skillyard_token'), null);
    assert.equal(await loadToken(), null);
  });
});
