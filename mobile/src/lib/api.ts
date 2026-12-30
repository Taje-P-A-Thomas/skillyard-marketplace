import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

const TOKEN_KEY = 'skillyard_token';
const DEFAULT_API =
  (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ??
  'https://skillyard-marketplace.vercel.app';

/** On web you can point the app at another server with ?api=https://... (kept for the session). */
function resolveApi() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const p = new URLSearchParams(window.location.search).get('api');
    if (p) window.sessionStorage.setItem('sy_api', p);
    return window.sessionStorage.getItem('sy_api') || DEFAULT_API;
  }
  return DEFAULT_API;
}
export const API_URL = resolveApi().replace(/\/$/, '');

let token: string | null = null;

export async function loadToken() {
  try {
    token = Platform.OS === 'web' ? window.localStorage.getItem(TOKEN_KEY) : await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    token = null;
  }
  return token;
}

export async function saveToken(t: string | null) {
  token = t;
  try {
    if (Platform.OS === 'web') {
      if (t) window.localStorage.setItem(TOKEN_KEY, t);
      else window.localStorage.removeItem(TOKEN_KEY);
    } else if (t) await SecureStore.setItemAsync(TOKEN_KEY, t);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {}
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** How long a request may take before the app gives up and says the server can't be reached. */
export const TIMEOUT_MS = 20_000;

async function send(path: string, opts: { method?: string; body?: unknown }): Promise<Response> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    return await fetch(API_URL + path, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'),
      headers: {
        ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: abort.signal,
    });
  } catch {
    throw new ApiError(0, "Can't reach Skillyard. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
  }
}

async function fail(res: Response): Promise<never> {
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (res.status === 429) throw new ApiError(429, data.error || 'Too many tries. Wait a few minutes, then try again.');
  throw new ApiError(res.status, data.error || 'Something went wrong. Try again.');
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await send(path, opts);
  if (!res.ok) return fail(res);
  return (await res.json().catch(() => ({}))) as T;
}

/** A GET whose answer is plain text, such as the "download my data" file. */
export async function apiText(path: string): Promise<string> {
  const res = await send(path, {});
  if (!res.ok) return fail(res);
  return res.text();
}

/** Fetch a path, optionally polling, with a reload function. */
export function useApi<T = any>(path: string | null, pollMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const alive = useRef(true);

  const load = useCallback(
    async (quiet = false) => {
      if (!path) return;
      if (!quiet) setLoading(true);
      try {
        const d = await api<T>(path);
        if (alive.current) {
          setData(d);
          setError(null);
        }
      } catch (e) {
        if (alive.current && !quiet) setError((e as Error).message);
      } finally {
        if (alive.current) setLoading(false);
      }
    },
    [path],
  );

  useEffect(() => {
    alive.current = true;
    load();
    if (!pollMs)
      return () => {
        alive.current = false;
      };
    const t = setInterval(() => load(true), pollMs);
    return () => {
      alive.current = false;
      clearInterval(t);
    };
  }, [load, pollMs]);

  return { data, error, loading, reload: load, setData };
}
