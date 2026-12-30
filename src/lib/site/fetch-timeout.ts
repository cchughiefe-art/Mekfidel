/**
 * fetch() with a hard timeout so a paused/slow backend surfaces the
 * storefront's fallback UI instead of hanging in a loading state.
 * A caller-supplied AbortSignal is honoured alongside the timeout.
 */
export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 8000,
): Promise<Response> {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signal = init.signal
    ? AbortSignal.any([init.signal, timeoutSignal])
    : timeoutSignal;
  return fetch(input, { ...init, signal });
}

/** Wrap a fetch implementation (e.g. Supabase's) with a default timeout. */
export function withFetchTimeout(
  baseFetch: typeof fetch,
  timeoutMs = 10000,
): typeof fetch {
  return (input, init = {}) => {
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const signal = init.signal
      ? AbortSignal.any([init.signal, timeoutSignal])
      : timeoutSignal;
    return baseFetch(input, { ...init, signal });
  };
}
