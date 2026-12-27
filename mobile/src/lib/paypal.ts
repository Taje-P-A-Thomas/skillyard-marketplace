import { useEffect, useRef } from 'react';
import { AppState, Linking } from 'react-native';
import { API_URL, api, useApi } from './api';

// PayPal test checkout (sandbox, no real money). The phone app has no PayPal code of its own:
// it opens the web app's PayPal page for the order in the browser, and the order screen
// refreshes when you come back. Without PayPal set up on the server, none of this shows.

export type PaypalConfig = { enabled: boolean; rate: number; rateText: string; sandbox: boolean };

/** Whether the server offers the PayPal test checkout. */
export function usePaypal() {
  const { data } = useApi<PaypalConfig>('/api/paypal');
  return data?.enabled ? data : null;
}

/** Only ever open Skillyard's own PayPal page for this order, never another address. */
export function isPayPageUrl(url: unknown, orderId: number) {
  return typeof url === 'string' && url.startsWith(`${API_URL}/pay/${orderId}?`);
}

/** Asks the server for a short pay link for the order and opens it in the browser. */
export async function openPaypalCheckout(orderId: number) {
  const { url } = await api<{ url: string }>(`/api/orders/${orderId}/pay-link`, { body: {} });
  if (!isPayPageUrl(url, orderId)) throw new Error("Couldn't open PayPal. Try again.");
  await Linking.openURL(url);
}

/** Runs `onReturn` each time the app comes back to the front (for example, from PayPal in the browser). */
export function useOnReturnToApp(onReturn: () => void) {
  const cb = useRef(onReturn);
  useEffect(() => {
    cb.current = onReturn;
  });
  useEffect(() => {
    let last = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      if (last !== 'active' && next === 'active') cb.current();
      last = next;
    });
    return () => sub.remove();
  }, []);
}
