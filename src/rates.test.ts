import { describe, expect, it, vi } from 'vitest';
import { buildRateUrl, loadRate } from './rates';

const payload = {
  base: 'USD',
  quote: 'BRL',
  date: '2026-12-07',
  rate: 5.5,
};

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    clear: () => values.clear(),
    key: (index) => [...values.keys()][index] ?? null,
    get length() { return values.size; },
  };
}

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Frankfurter rate client', () => {
  it('builds a request with only the currency pair', () => {
    expect(buildRateUrl('USD', 'BRL')).toBe(
      'https://api.frankfurter.dev/v2/rate/usd/brl',
    );
  });

  it('loads and caches a valid reference rate', async () => {
    const storage = memoryStorage();
    const fetcher = vi.fn(async () => response(payload));

    const result = await loadRate('USD', 'BRL', {
      fetcher,
      storage,
      now: () => Date.parse('2026-12-07T12:00:00.000Z'),
    });

    expect(result.freshness).toBe('live');
    expect(result.snapshot.rate).toBe(5.5);
    expect(result.snapshot.date).toBe('2026-12-07');
    expect(fetcher).toHaveBeenCalledWith(buildRateUrl('USD', 'BRL'), {
      headers: { Accept: 'application/json' },
    });
    expect(storage.getItem('margem-de-fora:rate:USD:BRL')).toContain('5.5');
  });

  it('uses a fresh cached rate without making a request', async () => {
    const storage = memoryStorage();
    storage.setItem('margem-de-fora:rate:USD:BRL', JSON.stringify({
      ...payload,
      fetchedAt: Date.parse('2026-12-07T11:55:00.000Z'),
    }));
    const fetcher = vi.fn(async () => response(payload));

    const result = await loadRate('USD', 'BRL', {
      fetcher,
      storage,
      now: () => Date.parse('2026-12-07T12:00:00.000Z'),
    });

    expect(result.freshness).toBe('cached');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('refreshes a fresh cached rate when explicitly requested', async () => {
    const storage = memoryStorage();
    storage.setItem('margem-de-fora:rate:USD:BRL', JSON.stringify({
      ...payload,
      fetchedAt: Date.parse('2026-12-07T11:55:00.000Z'),
    }));
    const fetcher = vi.fn(async () => response({ ...payload, rate: 5.7 }));

    const result = await loadRate('USD', 'BRL', {
      fetcher,
      storage,
      forceRefresh: true,
      now: () => Date.parse('2026-12-07T12:00:00.000Z'),
    });

    expect(result.freshness).toBe('live');
    expect(result.snapshot.rate).toBe(5.7);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('falls back to a stale cached rate when the network is unavailable', async () => {
    const storage = memoryStorage();
    storage.setItem('margem-de-fora:rate:USD:BRL', JSON.stringify({
      ...payload,
      fetchedAt: Date.parse('2026-12-06T12:00:00.000Z'),
    }));

    const result = await loadRate('USD', 'BRL', {
      fetcher: vi.fn(async () => { throw new Error('offline'); }),
      storage,
      now: () => Date.parse('2026-12-07T12:00:00.000Z'),
    });

    expect(result.freshness).toBe('stale');
    expect(result.snapshot.rate).toBe(5.5);
  });

  it('does not accept malformed API data', async () => {
    await expect(loadRate('USD', 'BRL', {
      fetcher: vi.fn(async () => response({ ...payload, rate: 0 })),
      storage: memoryStorage(),
      now: () => Date.parse('2026-12-07T12:00:00.000Z'),
    })).rejects.toThrow(/resposta de cotação/i);
  });
});
