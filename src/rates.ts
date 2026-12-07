export interface RateSnapshot {
  base: string;
  quote: string;
  date: string;
  rate: number;
  fetchedAt: number;
}

export interface RateResult {
  snapshot: RateSnapshot;
  freshness: 'live' | 'cached' | 'stale';
}

interface RatePayload {
  base: string;
  quote: string;
  date: string;
  rate: number;
}

interface LoadRateOptions {
  fetcher?: typeof fetch;
  storage?: Storage;
  now?: () => number;
  maxAgeMs?: number;
  forceRefresh?: boolean;
}

const API_ROOT = 'https://api.frankfurter.dev/v2/rate';
const CACHE_MAX_AGE_MS = 15 * 60 * 1000;

export function buildRateUrl(base: string, quote: string): string {
  const normalizedBase = base.trim().toLowerCase();
  const normalizedQuote = quote.trim().toLowerCase();
  if (!/^[a-z]{3}$/.test(normalizedBase) || !/^[a-z]{3}$/.test(normalizedQuote)) {
    throw new RangeError('Use códigos de moeda com três letras.');
  }
  return `${API_ROOT}/${normalizedBase}/${normalizedQuote}`;
}

function parsePayload(value: unknown, expectedBase: string, expectedQuote: string): RatePayload {
  if (typeof value !== 'object' || value === null) {
    throw new Error('Resposta de cotação inválida.');
  }
  const payload = value as Record<string, unknown>;
  const base = typeof payload.base === 'string' ? payload.base.toUpperCase() : '';
  const quote = typeof payload.quote === 'string' ? payload.quote.toUpperCase() : '';
  const date = typeof payload.date === 'string' ? payload.date : '';
  const rate = payload.rate;

  if (
    base !== expectedBase.toUpperCase() ||
    quote !== expectedQuote.toUpperCase() ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    typeof rate !== 'number' ||
    !Number.isFinite(rate) ||
    rate <= 0
  ) {
    throw new Error('Resposta de cotação inválida.');
  }
  return { base, quote, date, rate };
}

function readCache(storage: Storage | undefined, key: string): RateSnapshot | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<RateSnapshot>;
    if (
      typeof value.base !== 'string' ||
      typeof value.quote !== 'string' ||
      typeof value.date !== 'string' ||
      typeof value.rate !== 'number' ||
      typeof value.fetchedAt !== 'number' ||
      !Number.isFinite(value.rate) ||
      value.rate <= 0 ||
      !Number.isFinite(value.fetchedAt)
    ) return null;
    return value as RateSnapshot;
  } catch {
    return null;
  }
}

function browserStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export async function loadRate(
  base: string,
  quote: string,
  options: LoadRateOptions = {},
): Promise<RateResult> {
  const storage = options.storage ?? browserStorage();
  const now = options.now ?? Date.now;
  const fetcher = options.fetcher ?? fetch;
  const maxAgeMs = options.maxAgeMs ?? CACHE_MAX_AGE_MS;
  const key = `margem-de-fora:rate:${base.toUpperCase()}:${quote.toUpperCase()}`;
  const cached = readCache(storage, key);
  const currentTime = now();

  if (cached && !options.forceRefresh && currentTime - cached.fetchedAt <= maxAgeMs) {
    return { snapshot: cached, freshness: 'cached' };
  }

  try {
    const response = await fetcher(buildRateUrl(base, quote), {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = parsePayload(await response.json(), base, quote);
    const snapshot = { ...payload, fetchedAt: now() };
    try {
      storage?.setItem(key, JSON.stringify(snapshot));
    } catch {
      // A blocked browser store must not block a live quote.
    }
    return { snapshot, freshness: 'live' };
  } catch (error) {
    if (cached) return { snapshot: cached, freshness: 'stale' };
    if (error instanceof Error && error.message.startsWith('Resposta de cotação')) throw error;
    throw new Error('Não foi possível carregar a cotação de referência.', { cause: error });
  }
}
