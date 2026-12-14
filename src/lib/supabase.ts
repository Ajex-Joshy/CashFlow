import { createClient } from '@supabase/supabase-js';

const DEFAULT_SUPABASE_URL = 'https://juoxbbjeurfkvikgxmnw.supabase.co';

const supabaseUrl = (
  import.meta.env.VITE_SUPABASE_URL ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL ||
  DEFAULT_SUPABASE_URL
).replace(/\/+$/, '');

const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_A19FxUzoUVLNcDWnH3ZNjQ_bX582hxK';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('https://') &&
    !supabaseUrl.includes('placeholder')
);

let proxyUnavailable = false;

function shouldUseSameOriginProxy(): boolean {
  if (proxyUnavailable) return false;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  if (!host || host === 'localhost' || host === '127.0.0.1') return false;
  return supabaseUrl === DEFAULT_SUPABASE_URL;
}

function toProxyUrl(rawUrl: string): string {
  if (!rawUrl.startsWith(supabaseUrl)) return rawUrl;
  return `${window.location.origin}/sb${rawUrl.slice(supabaseUrl.length)}`;
}

/**
 * Fetch wrapper that routes Supabase traffic through the same-origin `/sb` proxy
 * in production (avoiding ISP/DNS/Cloudflare 526 issues on `*.supabase.co`)
 * with automatic fallback to the direct Supabase URL if needed.
 */
async function resilientSupabaseFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const rawUrl =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;

  const isRequestObj = typeof Request !== 'undefined' && input instanceof Request;

  if (shouldUseSameOriginProxy() && rawUrl.startsWith(supabaseUrl)) {
    const proxyUrl = toProxyUrl(rawUrl);
    try {
      const proxyInput = isRequestObj ? new Request(proxyUrl, input.clone()) : proxyUrl;
      const proxyResponse = await fetch(proxyInput, init);

      const contentType = proxyResponse.headers.get('content-type') || '';
      const isMissingRoute =
        proxyResponse.status === 404 && !contentType.includes('application/json');
      const isGatewayError = proxyResponse.status >= 500;

      if (!isMissingRoute && !isGatewayError) {
        return proxyResponse;
      }

      if (isMissingRoute) {
        proxyUnavailable = true;
      }
    } catch {
      // Fall through to direct Supabase URL
    }
  }

  return fetch(input, init);
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: {
    fetch: resilientSupabaseFetch,
  },
});

