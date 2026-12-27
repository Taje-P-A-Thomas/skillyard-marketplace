import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import { Linking } from './support/mocks/react-native.mjs'; // the same stand-in the app gets
import { saveToken } from '../src/lib/api.ts';
import { isPayPageUrl, openPaypalCheckout } from '../src/lib/paypal.ts';

const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const SITE = 'https://skillyard-marketplace.vercel.app';

describe('PayPal test checkout from the phone', () => {
  afterEach(async () => {
    mock.restoreAll();
    await saveToken(null);
  });

  it("only opens Skillyard's own pay page for that order", () => {
    assert.equal(isPayPageUrl(`${SITE}/pay/12?t=abc`, 12), true);
    assert.equal(isPayPageUrl(`${SITE}/pay/13?t=abc`, 12), false);
    assert.equal(isPayPageUrl(`${SITE}/pay/123?t=abc`, 12), false);
    assert.equal(isPayPageUrl('https://evil.example/pay/12?t=abc', 12), false);
    assert.equal(isPayPageUrl(`${SITE}.evil.example/pay/12?t=abc`, 12), false);
    assert.equal(isPayPageUrl(undefined, 12), false);
  });

  it('asks the server for a pay link with the saved token and opens it in the browser', async () => {
    await saveToken('abc.def');
    const fetchMock = mock.method(globalThis, 'fetch', async () => reply(200, { url: `${SITE}/pay/12?t=link` }));
    const open = mock.method(Linking, 'openURL', async () => true);
    await openPaypalCheckout(12);
    const [url, init] = fetchMock.mock.calls[0].arguments;
    assert.equal(url, `${SITE}/api/orders/12/pay-link`);
    assert.equal(init.method, 'POST');
    assert.equal(init.headers.Authorization, 'Bearer abc.def');
    assert.deepEqual(
      open.mock.calls.map((c) => c.arguments[0]),
      [`${SITE}/pay/12?t=link`],
    );
  });

  it('opens nothing when the server refuses or answers with another address', async () => {
    const open = mock.method(Linking, 'openURL', async () => true);
    mock.method(globalThis, 'fetch', async () => reply(409, { error: 'This order is already paid.' }));
    await assert.rejects(openPaypalCheckout(12), /already paid/);
    mock.restoreAll();
    mock.method(globalThis, 'fetch', async () => reply(200, { url: 'https://elsewhere.example/pay/12?t=x' }));
    const open2 = mock.method(Linking, 'openURL', async () => true);
    await assert.rejects(openPaypalCheckout(12), /Couldn't open PayPal/);
    assert.equal(open.mock.callCount() + open2.mock.callCount(), 0);
  });
});
